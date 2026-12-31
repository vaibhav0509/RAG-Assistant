export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  loading?: boolean;
  error?: boolean;
  stopped?: boolean;
  perf?: ChatPerf;
}

export interface ChatPerf {
  retrieval_ms: number;
  rerank_ms: number;
  llm_ms: number;
  total_ms: number;
  strategy: string;
  reranked: boolean;
}

export interface Source {
  content: string;
  source: string;
  chunk: number;
  score: number;
  rerank_score?: number;
}

export interface Collection {
  name: string;
  document_count: number;
}
