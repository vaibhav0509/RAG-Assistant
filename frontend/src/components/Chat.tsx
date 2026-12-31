import { useState, useRef, KeyboardEvent } from "react";
import { ArrowUp, Square, SlidersHorizontal, SquarePen, Upload, X } from "lucide-react";
import { MessageList } from "./MessageList";
import { DocumentUpload } from "./DocumentUpload";
import { RetrievalSelector, RetrievalConfig } from "./RetrievalSelector";
import { RunInspector } from "./RunInspector";
import { Sidebar } from "./Sidebar";
import { useChat } from "../hooks/useChat";

interface Props {
  collection: string;
  onSelectCollection: (name: string) => void;
  model: string;
}

export function Chat({ collection, onSelectCollection, model }: Props) {
  const [retrieval, setRetrieval] = useState<RetrievalConfig>({ strategy: "naive", topK: 5, rerank: false });
  const { messages, loading, sendMessage, stop, clearMessages } = useChat(collection, model, retrieval);
  const [input, setInput] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = async () => {
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    textareaRef.current?.focus();
    await sendMessage(q);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="relative flex-1 flex h-full min-w-0">
      {/* Settings: a fixed column on large screens, an overlay below that */}
      <aside
        aria-label="Chat settings"
        className={`${showSettings ? "flex absolute inset-0 z-20 bg-canvas" : "hidden"} lg:static lg:flex lg:w-[264px] shrink-0 flex-col gap-6 overflow-y-auto border-r border-line p-4`}
      >
        <div className="flex items-center justify-between lg:hidden">
          <h2 className="font-semibold">Chat settings</h2>
          <button onClick={() => setShowSettings(false)} className="icon-btn" aria-label="Close settings"><X size={16} /></button>
        </div>
        <Sidebar activeCollection={collection} onSelectCollection={onSelectCollection} refreshKey={refreshKey} />
        <RetrievalSelector value={retrieval} onChange={setRetrieval} />
      </aside>

      <div className="flex-1 flex flex-col min-w-0 bg-surface">
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-line">
          <p className="text-sm text-ink-2 truncate">Asking <span className="font-medium text-ink">{collection}</span></p>
          <div className="flex gap-2 shrink-0">
            <button onClick={() => setShowSettings(true)} className="btn-quiet lg:hidden" aria-label="Chat settings">
              <SlidersHorizontal size={14} />
            </button>
            <button onClick={() => setShowUpload((s) => !s)} aria-expanded={showUpload} className="btn-quiet">
              <Upload size={14} /> Upload
            </button>
            {messages.length > 0 && (
              <button onClick={clearMessages} className="btn-quiet" aria-label="New chat">
                <SquarePen size={14} /> <span className="hidden sm:inline">New chat</span>
              </button>
            )}
          </div>
        </div>

        {showUpload && (
          <div className="border-b border-line bg-canvas">
            <DocumentUpload collection={collection} onUploaded={() => { setRefreshKey((k) => k + 1); setShowUpload(false); }} />
          </div>
        )}

        <MessageList messages={messages} onUpload={() => setShowUpload(true)} />

        <div className="px-4 pb-4">
          <div className="mx-auto max-w-3xl flex items-end gap-2 rounded-2xl border border-line-strong bg-surface p-2 shadow-sm transition focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-100">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              aria-label="Your question"
              placeholder="Ask about your documents"
              className="flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] placeholder:text-ink-3 focus:outline-none max-h-32 overflow-y-auto"
            />
            {loading ? (
              <button onClick={stop} className="btn h-9 w-9 !p-0 bg-ink text-white" aria-label="Stop generating">
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button onClick={handleSend} disabled={!input.trim()} className="btn-primary h-9 w-9 !p-0" aria-label="Send">
                <ArrowUp size={17} />
              </button>
            )}
          </div>
          <p className="mx-auto max-w-3xl text-xs text-ink-3 mt-2 px-2 hidden sm:block">Enter to send, Shift+Enter for a new line</p>
        </div>
      </div>

      <RunInspector message={messages[messages.length - 1]} />
    </div>
  );
}
