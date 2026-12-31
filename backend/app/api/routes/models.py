from fastapi import APIRouter, HTTPException
import ollama

from app.config import settings
from app.services.llm import FREE_ROUTER, LLMError, cloud_client

router = APIRouter(prefix="/models", tags=["models"])

GROQ_MODELS = [
    {"name": "llama-3.1-8b-instant",     "size_gb": 0},
    {"name": "llama-3.3-70b-versatile",  "size_gb": 0},
    {"name": "mixtral-8x7b-32768",       "size_gb": 0},
    {"name": "gemma2-9b-it",             "size_gb": 0},
]


@router.get("")
async def list_models():
    if settings.llm_provider == "groq":
        return GROQ_MODELS

    if settings.llm_provider == "openrouter":
        # Free models come and go, so ask OpenRouter instead of keeping a list here
        try:
            found = [
                m.id for m in (await cloud_client().models.list()).data
                if m.id.endswith(":free") and "text" in (getattr(m, "architecture", None) or {}).get("output_modalities", [])
            ]
        except LLMError as e:
            raise HTTPException(status_code=503, detail=str(e))
        except Exception:
            found = []
        # The configured model comes first because the UI selects the first entry
        return [{"name": m, "size_gb": 0} for m in dict.fromkeys([settings.openrouter_model, FREE_ROUTER, *found])]

    try:
        client = ollama.AsyncClient(host=settings.ollama_base_url)
        response = await client.list()
        return [
            {"name": m.model, "size_gb": round(m.size / 1e9, 1)}
            for m in response.models
        ]
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Ollama unreachable: {e}")
