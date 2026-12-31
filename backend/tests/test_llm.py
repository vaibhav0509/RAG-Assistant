"""Provider selection, visible model errors, agent context and the calculator."""
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import openai
import pytest

from app.config import settings
from app.services import agent, llm


def _auth_error():
    response = httpx.Response(401, request=httpx.Request("POST", "https://example.test"))
    return openai.AuthenticationError("bad key", response=response, body=None)


def _failing_client():
    client = MagicMock()
    client.chat.completions.create = AsyncMock(side_effect=_auth_error())
    return client


def test_openrouter_never_uses_a_paid_model(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "openrouter")
    assert llm.active_model("some/paid-model") == settings.openrouter_model
    assert llm.active_model("some/model:free") == "some/model:free"
    assert llm.is_free(settings.openrouter_model)


def test_openrouter_request_has_a_free_fallback(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "openrouter")
    assert llm._cloud_args([], "a:free")["extra_body"] == {"models": ["a:free", llm.FREE_ROUTER]}


def test_missing_key_is_reported(monkeypatch):
    monkeypatch.setattr(settings, "llm_provider", "openrouter")
    monkeypatch.setattr(settings, "openrouter_api_key", "")
    with pytest.raises(llm.LLMError, match="No openrouter API key"):
        asyncio.run(llm.llm_complete([]))


def test_agent_stream_shows_model_errors(client, auth_headers):
    with patch("app.services.llm.cloud_client", return_value=_failing_client()):
        body = client.post("/api/v1/agent", headers=auth_headers, json={"question": "hi", "collection": "default"}).text
    assert '"type": "error"' in body and "rejected the server's API key" in body


def test_chat_stream_shows_model_errors(client, auth_headers):
    with patch("app.services.llm.cloud_client", return_value=_failing_client()), \
         patch("app.api.routes.chat.retrieve", new_callable=AsyncMock, return_value=([{"source": "a", "content": "b", "score": 1}], {})):
        body = client.post("/api/v1/chat", headers=auth_headers, json={"question": "hi", "stream": True}).text
    assert '"error"' in body and '"done"' not in body


def test_agent_keeps_the_question_after_a_tool_call():
    replies = ["Thought: maths\nAction: calculate\nAction Input: 12*7", "Thought: done\nFinal Answer: 84"]

    async def run():
        return [e async for e in agent.run_agent("What is 12*7?", "default")]

    with patch("app.services.agent.llm_complete", new_callable=AsyncMock, side_effect=replies) as mock:
        events = asyncio.run(run())
    second_call = mock.call_args_list[1].args[0]
    assert {"role": "user", "content": "Question: What is 12*7?"} in second_call
    assert events[-1] == {"type": "answer", "content": "84"}


def test_calculator_does_maths_and_nothing_else():
    assert agent._calculate("2 + 2 * -10") == -18
    for bad in ("().__class__.__bases__", "__import__('os')", "9**9**9", "'a'*9"):
        with pytest.raises(ValueError):
            agent._calculate(bad)


@pytest.mark.parametrize("arguments", ['{"input": "12*7"}', {"input": "12*7"}])
def test_native_tool_calls_reach_the_agent(arguments):
    call = MagicMock()
    call.function.name = "calculate"
    call.function.arguments = arguments
    parsed = agent._parse(llm._text(MagicMock(content="", tool_calls=[call])))
    assert (parsed["action"], parsed["action_input"]) == ("calculate", "12*7")
