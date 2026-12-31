export interface RetrievalConfig {
  strategy: string;
  topK: number;
  rerank: boolean;
}

export const STRATEGIES = [
  { id: "naive", label: "Dense", desc: "Vector similarity search" },
  { id: "hybrid", label: "Hybrid", desc: "BM25 keywords plus dense vectors" },
  { id: "hyde", label: "HyDE", desc: "Drafts a sample answer, then searches with it" },
  { id: "multi_query", label: "Multi-query", desc: "Rewrites the question, then merges results" },
];

const TOP_K_OPTIONS = [3, 5, 8, 10];

interface Props {
  value: RetrievalConfig;
  onChange: (cfg: RetrievalConfig) => void;
}

export function RetrievalSelector({ value, onChange }: Props) {
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="label mb-2">Retrieval strategy</legend>
        <div className="space-y-1">
          {STRATEGIES.map((s) => (
            <label
              key={s.id}
              className={`flex items-start gap-2.5 rounded-lg px-2.5 py-2 cursor-pointer transition-colors ${
                value.strategy === s.id ? "bg-blue-50" : "hover:bg-surface-2"
              }`}
            >
              <input
                type="radio"
                name="retrieval-strategy"
                checked={value.strategy === s.id}
                onChange={() => onChange({ ...value, strategy: s.id })}
                className="mt-1 accent-blue-600"
              />
              <span>
                <span className="block text-sm font-medium">{s.label}</span>
                <span className="block text-xs text-ink-2 mt-0.5">{s.desc}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label mb-2">Passages to use</legend>
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-surface-2 p-1">
          {TOP_K_OPTIONS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={value.topK === k}
              onClick={() => onChange({ ...value, topK: k })}
              className={`rounded-md py-1 text-sm tabular-nums transition ${
                value.topK === k ? "bg-surface font-medium shadow-sm" : "text-ink-2 hover:text-ink"
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex items-start gap-2.5 px-2.5 cursor-pointer">
        <input
          type="checkbox"
          checked={value.rerank}
          onChange={(e) => onChange({ ...value, rerank: e.target.checked })}
          className="mt-1 accent-blue-600"
        />
        <span>
          <span className="block text-sm font-medium">Re-rank results</span>
          <span className="block text-xs text-ink-2 mt-0.5">A cross-encoder re-scores each passage. Slower, often more precise.</span>
        </span>
      </label>
    </div>
  );
}
