import { Message } from "../types";
import { STRATEGIES } from "./RetrievalSelector";

export const formatMs = (ms: number) => (ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

/** Timings and passages for the latest answer. The backend reports them once, when the run ends. */
export function RunInspector({ message }: { message?: Message }) {
  const perf = message?.perf;
  const stages = perf && [
    { label: "Retrieval", ms: perf.retrieval_ms, bar: "bg-blue-600" },
    ...(perf.reranked ? [{ label: "Re-ranking", ms: perf.rerank_ms, bar: "bg-amber-500" }] : []),
    { label: "Generation", ms: perf.llm_ms, bar: "bg-violet-600" },
  ];

  return (
    <aside className="hidden xl:flex w-[300px] shrink-0 flex-col border-l border-line overflow-y-auto p-4" aria-label="Run details">
      <h2 className="text-sm font-semibold">Run details</h2>

      {!message && <p className="mt-2 text-sm text-ink-2">Ask a question to see its timings and the passages it used.</p>}
      {message?.loading && (
        <p className="mt-2 text-sm text-ink-2">{message.content ? "Receiving the answer…" : "Waiting for the first token…"}</p>
      )}
      {message && !message.loading && !perf && (
        <p className="mt-2 text-sm text-ink-2">This run didn't finish, so there are no timings.</p>
      )}

      {perf && stages && (
        <>
          <dl className="mt-4 space-y-3">
            {stages.map((s) => (
              <div key={s.label} className="flex flex-wrap justify-between text-sm">
                <dt>{s.label}</dt>
                <dd className="font-mono text-ink-2">{formatMs(s.ms)}</dd>
                <dd aria-hidden="true" className="mt-1.5 h-1.5 w-full rounded-full bg-surface-2">
                  <div className={`h-full min-w-[4px] rounded-full ${s.bar}`} style={{ width: `${Math.min(100, (s.ms / Math.max(perf.total_ms, 1)) * 100)}%` }} />
                </dd>
              </div>
            ))}
            <div className="flex justify-between border-t border-line pt-3 text-sm font-medium">
              <dt>Total</dt>
              <dd className="font-mono">{formatMs(perf.total_ms)}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-ink-2">
            Strategy: {STRATEGIES.find((s) => s.id === perf.strategy)?.label ?? perf.strategy}
          </p>

          <h3 className="mt-6 text-sm font-semibold">Passages used ({message?.sources?.length ?? 0})</h3>
          <ol className="mt-2 divide-y divide-line">
            {message?.sources?.map((s, i) => (
              <li key={i} className="py-2.5">
                <div className="flex justify-between gap-2 text-xs">
                  <span className="font-medium truncate" title={s.source}>{i + 1}. {s.source}</span>
                  <span className="font-mono text-ink-2 shrink-0">{(s.rerank_score ?? s.score).toFixed(3)}</span>
                </div>
                <p className="mt-1 text-xs text-ink-2 leading-relaxed line-clamp-3">{s.content}</p>
              </li>
            ))}
          </ol>
        </>
      )}
    </aside>
  );
}
