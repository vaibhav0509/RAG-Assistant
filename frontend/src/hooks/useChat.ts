import { useState, useCallback, useRef } from "react";
import { ChatPerf, Message, Source } from "../types";
import { streamChat } from "../api/client";
import { useProcess } from "../context/ProcessContext";
import { RetrievalConfig } from "../components/RetrievalSelector";

export function useChat(collection: string, model?: string, retrieval?: RetrievalConfig) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { log } = useProcess();
  const abortRef = useRef<AbortController | null>(null);

  const strategy = retrieval?.strategy ?? "naive";
  const topK     = retrieval?.topK ?? 5;
  const rerank   = retrieval?.rerank ?? false;

  const STRATEGY_LABEL: Record<string, string> = {
    naive:       "Naive Dense",
    hybrid:      "Hybrid BM25 + Dense",
    hyde:        "HyDE",
    multi_query: "Multi-Query",
  };

  const sendMessage = useCallback(
    async (question: string) => {
      setError(null);
      const userMsg: Message       = { id: crypto.randomUUID(), role: "user", content: question };
      const assistantId            = crypto.randomUUID();
      const assistantMsg: Message  = { id: assistantId, role: "assistant", content: "", loading: true };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setLoading(true);

      const history = messages.filter((m) => m.content && !m.error).map((m) => ({ role: m.role, content: m.content }));
      const t0 = Date.now();

      log("QUERY",     `"${question.slice(0, 60)}${question.length > 60 ? "…" : ""}"`, "info");
      log("RETRIEVAL", `Request sent · ${STRATEGY_LABEL[strategy]} · Top-${topK}${rerank ? " · re-rank" : ""}`, "running");

      const controller = new AbortController();
      abortRef.current = controller;
      let fullContent = "";

      try {
        let perf: ChatPerf | undefined;
        let sources: Source[] = [];
        let firstToken = false;

        for await (const event of streamChat(question, collection, history, model, strategy, topK, rerank, controller.signal)) {
          if (event.error) throw new Error(event.error);
          if (event.token) {
            if (!firstToken) {
              log("STREAM", `Receiving tokens from ${model || "default model"}`, "running");
              firstToken = true;
            }
            fullContent += event.token;
            setMessages((prev) =>
              prev.map((m) => m.id === assistantId ? { ...m, content: fullContent, loading: true } : m)
            );
          }
          if (event.done) {
            sources = event.sources ?? [];
            perf = event.perf;
            const p = event.perf ?? {} as any;
            const srcCount = sources.length;
            const avgScore = sources.length
              ? (sources.reduce((a: number, s: any) => a + (s.rerank_score ?? s.score), 0) / sources.length).toFixed(3)
              : "n/a";

            log("RETRIEVAL", `Retrieved ${srcCount} chunks · avg score ${avgScore}${p.reranked ? " (re-ranked)" : ""}`, "success");
            log("RAG",       `Context injected (${srcCount} source${srcCount !== 1 ? "s" : ""})`, "success");
            if (p.rerank_ms) log("RAG", `Re-rank: ${p.rerank_ms}ms`, "info");
            if (p.retrieval_ms) log("CONTEXT", `Retrieve ${p.retrieval_ms}ms · LLM ${p.llm_ms}ms · Total ${p.total_ms}ms`, "info");
          }
        }

        const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
        log("DONE", `Complete in ${elapsed}s · ${fullContent.split(" ").length} words`, "success");

        setMessages((prev) =>
          prev.map((m) => m.id === assistantId ? { ...m, content: fullContent, sources, perf, loading: false } : m)
        );
      } catch (err) {
        if (controller.signal.aborted) {
          log("DONE", "Stopped by user", "warn");
          setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, loading: false, stopped: true } : m));
          return;
        }
        const msg = err instanceof Error ? err.message : "Unknown error";
        log("DONE", `Error: ${msg}`, "error");
        setError(msg);
        setMessages((prev) =>
          prev.map((m) => m.id === assistantId ? { ...m, content: `Couldn't get an answer: ${msg}`, error: true, loading: false } : m)
        );
      } finally {
        setLoading(false);
      }
    },
    [messages, collection, model, strategy, topK, rerank, log]
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);
  const clearMessages = useCallback(() => { stop(); setMessages([]); }, [stop]);
  return { messages, loading, error, sendMessage, stop, clearMessages };
}
