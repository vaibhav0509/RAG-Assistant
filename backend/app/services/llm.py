import json
import logging
from typing import AsyncGenerator, Optional
import ollama
import openai
from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

# OpenRouter picks any free model that is up when the chosen one fails
FREE_ROUTER = "openrouter/free"


SYSTEM_PROMPT = """You are an enterprise knowledge assistant. Answer questions strictly based on the provided context documents.

Rules:
- Only use information from the provided context.
- If the answer is not in the context, say "I don't have enough information in the provided documents to answer this."
- Always cite your sources by mentioning the document name.
- Be concise and precise.
- Format responses with markdown when helpful."""


def _build_messages(question: str, context_chunks: list[dict], history: list[dict]) -> list[dict]:
    context_text = "\n\n---\n\n".join(
        f"[Source: {c['source']}]\n{c['content']}" for c in context_chunks
    )
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages.extend(history)
    messages.append({
        "role": "user",
        "content": f"Context:\n{context_text}\n\nQuestion: {question}",
    })
    return messages


class LLMError(Exception):
    """A model call failed. The message is safe to show to users."""


def _friendly(exc: Exception) -> LLMError:
    logger.error("LLM call failed (%s): %r", settings.llm_provider, exc)
    if isinstance(exc, (openai.AuthenticationError, openai.PermissionDeniedError)):
        return LLMError("The AI provider rejected the server's API key.")
    if isinstance(exc, openai.RateLimitError):
        return LLMError("The AI provider's rate limit was reached. Try again later or pick another model.")
    if isinstance(exc, (openai.NotFoundError, openai.BadRequestError, ollama.ResponseError)):
        return LLMError("The AI provider couldn't run this model. Pick another one.")
    return LLMError("The AI model isn't responding. Try again in a moment.")


def is_free(model: str) -> bool:
    return model.endswith(":free") or model == FREE_ROUTER


def active_model(model: Optional[str] = None) -> str:
    if settings.llm_provider == "openrouter":
        # The API key ships in the public frontend, so never let a request pick a paid model
        return model if model and is_free(model) else settings.openrouter_model
    if settings.llm_provider == "groq":
        return model or settings.groq_model
    return model or settings.ollama_model


def cloud_client() -> AsyncOpenAI:
    if settings.llm_provider == "openrouter":
        base_url, api_key = "https://openrouter.ai/api/v1", settings.openrouter_api_key
    else:
        base_url, api_key = "https://api.groq.com/openai/v1", settings.groq_api_key
    if not api_key:
        raise LLMError(f"No {settings.llm_provider} API key is set on the server.")
    return AsyncOpenAI(base_url=base_url, api_key=api_key, timeout=60)


def _cloud_args(messages: list[dict], model: str) -> dict:
    args: dict = {"model": model, "messages": messages}
    if settings.llm_provider == "openrouter":
        args["extra_body"] = {"models": [model, FREE_ROUTER]}
    return args


def _text(message) -> str:
    """Reply text. Tool-trained models may send a native tool call instead, so write it in the agent's text format."""
    if message.content or not message.tool_calls:
        return message.content or ""
    call = message.tool_calls[0].function
    args = json.loads(call.arguments) if isinstance(call.arguments, str) else call.arguments
    return f"Action: {call.name}\nAction Input: {next(iter(args.values()), '')}"


# ─── shared non-streaming completion ─────────────────────────────────────
# Used by retrieval/engine.py (HyDE, multi-query) and question_generator.py

async def llm_complete(messages: list[dict], model: Optional[str] = None) -> str:
    resolved = active_model(model)
    try:
        if settings.llm_provider == "ollama":
            client = ollama.AsyncClient(host=settings.ollama_base_url)
            text = _text((await client.chat(model=resolved, messages=messages, stream=False)).message)
        else:
            resp = await cloud_client().chat.completions.create(**_cloud_args(messages, resolved))
            text = _text(resp.choices[0].message) if resp.choices else ""
    except LLMError:
        raise
    except Exception as exc:
        raise _friendly(exc) from exc
    if not text:
        raise LLMError("The AI model returned an empty reply. Try again or pick another model.")
    return text


# ─── public API ──────────────────────────────────────────────────────────

async def generate_answer(
    question: str,
    context_chunks: list[dict],
    history: list[dict],
    model: Optional[str] = None,
) -> str:
    messages = _build_messages(question, context_chunks, history)
    return await llm_complete(messages, model)


async def stream_messages(
    messages: list[dict],
    model: Optional[str] = None,
) -> AsyncGenerator[str, None]:
    """Stream tokens from an arbitrary messages list (no RAG context building)."""
    resolved = active_model(model)
    empty = True
    try:
        if settings.llm_provider == "ollama":
            client = ollama.AsyncClient(host=settings.ollama_base_url)
            async for chunk in await client.chat(model=resolved, messages=messages, stream=True):
                if chunk.message.content:
                    empty = False
                    yield chunk.message.content
        else:
            stream = await cloud_client().chat.completions.create(**_cloud_args(messages, resolved), stream=True)
            async for chunk in stream:
                token = chunk.choices[0].delta.content if chunk.choices else ""
                if token:
                    empty = False
                    yield token
    except LLMError:
        raise
    except Exception as exc:
        raise _friendly(exc) from exc
    if empty:
        raise LLMError("The AI model returned an empty reply. Try again or pick another model.")


async def stream_answer(
    question: str,
    context_chunks: list[dict],
    history: list[dict],
    model: Optional[str] = None,
) -> AsyncGenerator[str, None]:
    async for token in stream_messages(_build_messages(question, context_chunks, history), model):
        yield token
