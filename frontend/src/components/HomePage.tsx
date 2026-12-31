import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { MODULES, ModuleId } from "../modules";
import { fetchPerfStats, SystemStatus } from "../api/client";

interface HomePageProps {
  onNavigate: (tab: ModuleId) => void;
  /** undefined while the first check is running, null when the backend is unreachable */
  status: SystemStatus | null | undefined;
}

// Decorative: a small query → passages → answer graph
const NODES: [number, number, number, string][] = [
  [40, 110, 11, "#7C3AED"], [130, 40, 8, "#2563EB"], [135, 105, 8, "#2563EB"], [125, 175, 8, "#0EA5E9"],
  [225, 70, 9, "#0EA5E9"], [230, 145, 9, "#EC4899"], [310, 108, 13, "#7C3AED"],
];
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [2, 5], [3, 5], [4, 6], [5, 6]];

function NodeGraph() {
  return (
    <svg viewBox="0 0 350 215" className="hidden lg:block w-[340px] shrink-0" aria-hidden="true">
      {EDGES.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} stroke="#7C3AED" strokeOpacity=".28" strokeWidth="1.5" />
      ))}
      {NODES.map(([x, y, r, c]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r={r + 8} fill="#fff" fillOpacity=".75" />
          <circle cx={x} cy={y} r={r} fill={c} />
        </g>
      ))}
    </svg>
  );
}

export function HomePage({ onNavigate, status }: HomePageProps) {
  const [queries, setQueries] = useState<number | null>(null);

  useEffect(() => {
    if (!status) return;
    fetchPerfStats()
      .then((rows: { queries: number }[]) => setQueries(rows.reduce((n, r) => n + r.queries, 0)))
      .catch(() => setQueries(null));
  }, [status]);

  const stats = [
    { label: "Collections", value: status?.collections },
    { label: "Indexed chunks", value: status?.total_chunks },
    { label: "Chat queries logged", value: queries },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8"
      >
        <section className="bg-grad-hero rounded-2xl px-6 sm:px-10 py-9 flex items-center justify-between gap-8">
          <div>
            <h1 className="text-[32px] sm:text-[40px] font-semibold tracking-tight leading-[1.1]">Build something intelligent.</h1>
            <p className="mt-3 text-base text-ink-2 max-w-md">Explore, experiment and understand AI systems.</p>
            <div className="flex flex-wrap gap-3 mt-6">
              <button onClick={() => onNavigate("chat")} className="btn-primary px-4 py-2.5">
                Chat with your documents <ArrowRight size={15} />
              </button>
              <button onClick={() => onNavigate("workflow")} className="btn-quiet px-4 py-2.5">Build a workflow</button>
            </div>
          </div>
          <NodeGraph />
        </section>

        {status === null ? (
          <section className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-amber-900">Can't reach the backend</p>
              <p className="text-sm text-amber-900 mt-0.5">The tools need it to run. This page reconnects by itself once it's up.</p>
            </div>
            <button onClick={() => onNavigate("blueprint")} className="btn-quiet">Setup guide</button>
          </section>
        ) : (
          <dl className="grid grid-cols-3 divide-x divide-line border-y border-line py-4">
            {stats.map((s) => (
              <div key={s.label} className="px-3 sm:px-6 first:pl-0">
                <dt className="label">{s.label}</dt>
                <dd className="mt-1 text-xl font-semibold tabular-nums">{s.value?.toLocaleString() ?? "–"}</dd>
              </div>
            ))}
          </dl>
        )}

        <section>
          <h2 className="text-lg font-semibold mb-4">Choose a tool</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {MODULES.map((m) => (
              <button
                key={m.id}
                onClick={() => onNavigate(m.id)}
                className="group flex flex-col text-left bg-surface border border-line rounded-xl p-5 transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md"
              >
                <span className={`w-10 h-10 rounded-lg flex items-center justify-center ${m.tile} ${m.text}`}>
                  <m.icon size={19} />
                </span>
                <span className="mt-4 text-base font-semibold">{m.title}</span>
                <span className="mt-1 text-sm text-ink-2 leading-relaxed flex-1">{m.description}</span>
                <span className={`mt-4 inline-flex items-center gap-1.5 text-sm font-medium ${m.text}`}>
                  {m.action} <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </motion.div>
    </div>
  );
}
