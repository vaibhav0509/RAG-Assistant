import { useState, useEffect, useCallback } from "react";
import { Database, Trash2, RefreshCw } from "lucide-react";
import { Collection } from "../types";
import { fetchCollections, deleteCollection } from "../api/client";

interface Props {
  activeCollection: string;
  onSelectCollection: (name: string) => void;
  /** Change this to reload the list, for example after an upload. */
  refreshKey: number;
}

export function Sidebar({ activeCollection, onSelectCollection, refreshKey }: Props) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setCollections(await fetchCollections());
    } catch {
      setError("Couldn't load collections.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const handleDelete = async (name: string) => {
    if (!confirm(`Delete collection "${name}"?`)) return;
    try {
      await deleteCollection(name);
    } catch {
      setError(`Couldn't delete "${name}".`);
      return;
    }
    if (activeCollection === name) onSelectCollection("default");
    load();
  };

  return (
    <section>
      <div className="flex items-center justify-between mb-1">
        <h3 className="label">Collection</h3>
        <button onClick={load} className="icon-btn" aria-label="Refresh collections">
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-red-700 mb-2">{error}</p>}
      {loading && collections.length === 0 && <div className="h-[52px] rounded-lg bg-surface-2 animate-pulse" />}
      {!loading && !error && collections.length === 0 && (
        <p className="text-sm text-ink-2">No collections yet. Upload a document to create one.</p>
      )}

      {collections.map((col) => (
        <div
          key={col.name}
          className={`flex items-center rounded-lg pr-1 transition-colors ${
            activeCollection === col.name ? "bg-blue-50" : "hover:bg-surface-2"
          }`}
        >
          <button
            onClick={() => onSelectCollection(col.name)}
            aria-pressed={activeCollection === col.name}
            className="flex flex-1 min-w-0 items-center gap-2.5 px-2.5 py-2 text-left"
          >
            <Database size={15} className={`shrink-0 ${activeCollection === col.name ? "text-blue-700" : "text-ink-3"}`} />
            <span className="min-w-0">
              <span className="block text-sm font-medium truncate">{col.name}</span>
              <span className="block text-xs text-ink-2">{col.document_count.toLocaleString()} chunks</span>
            </span>
          </button>
          <button onClick={() => handleDelete(col.name)} className="icon-btn hover:text-red-700" aria-label={`Delete ${col.name}`}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </section>
  );
}
