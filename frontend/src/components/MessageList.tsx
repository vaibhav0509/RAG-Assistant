import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChevronDown, FileText, MessageSquare, Upload } from "lucide-react";
import { Message } from "../types";
import { formatMs } from "./RunInspector";

interface Props {
  messages: Message[];
  onUpload: () => void;
}

function SourcesPanel({ sources }: { sources: NonNullable<Message["sources"]> }) {
  const [open, setOpen] = useState(false);
  if (sources.length === 0) return null;

  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 transition-colors hover:bg-blue-100"
      >
        <FileText size={12} />
        {sources.length} source{sources.length > 1 ? "s" : ""}
        <ChevronDown size={12} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ol className="mt-2 divide-y divide-line rounded-lg border border-line">
          {sources.map((s, i) => (
            <li key={i} className="p-3 text-xs">
              <div className="flex justify-between gap-2">
                <span className="font-medium truncate">{i + 1}. {s.source}</span>
                <span className="font-mono text-ink-2 shrink-0">
                  {s.rerank_score !== undefined && `re-rank ${s.rerank_score.toFixed(3)} · `}score {s.score}
                </span>
              </div>
              <p className="mt-1 text-ink-2 leading-relaxed line-clamp-3">{s.content}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function MessageList({ messages, onUpload }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  // A new message always scrolls into view. Streaming only follows if the reader is at the bottom.
  useEffect(() => { pinned.current = true; }, [messages.length]);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-center p-8">
        <div className="max-w-sm">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100 to-cyan-100 text-blue-700">
            <MessageSquare size={22} />
          </span>
          <h2 className="mt-4 text-xl font-semibold">Ask your documents</h2>
          <p className="mt-1.5 text-sm text-ink-2">Answers come with the passages they were based on, so you can check them.</p>
          <button onClick={onUpload} className="btn-quiet mt-5"><Upload size={14} /> Upload a document</button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      onScroll={(e) => {
        const el = e.currentTarget;
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
      className="flex-1 overflow-y-auto px-4 py-6"
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {messages.map((msg) =>
          msg.role === "user" ? (
            <div key={msg.id} className="flex justify-end">
              <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-surface-accent px-4 py-2.5 text-[15px]">{msg.content}</p>
            </div>
          ) : (
            <div key={msg.id} className="space-y-3 text-[15px]">
              {msg.loading && msg.content === "" && (
                <div role="status" className="space-y-2">
                  <span className="sr-only">Waiting for the answer</span>
                  <div className="h-3.5 w-3/4 rounded bg-gradient-to-r from-violet-100 to-blue-100 animate-pulse" />
                  <div className="h-3.5 w-1/2 rounded bg-gradient-to-r from-violet-100 to-blue-100 animate-pulse" />
                </div>
              )}
              {msg.error
                ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{msg.content}</p>
                : <ReactMarkdown remarkPlugins={[remarkGfm]} className="prose max-w-none break-words">{msg.content}</ReactMarkdown>}
              {msg.stopped && <p className="text-sm text-ink-2">You stopped this answer.</p>}
              {!msg.loading && msg.sources && (
                <div className="flex flex-wrap items-start gap-3">
                  <SourcesPanel sources={msg.sources} />
                  {msg.perf && <span className="py-1 text-xs text-ink-3 xl:hidden">{formatMs(msg.perf.total_ms)}</span>}
                </div>
              )}
            </div>
          )
        )}
      </div>
    </div>
  );
}
