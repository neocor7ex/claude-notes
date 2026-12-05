export type SourceKind = "text" | "pdf";

export interface Source {
  id: string;
  title: string;
  kind: SourceKind;
  /** Nama file di folder data notebook (untuk PDF) */
  file?: string;
  /** Isi teks (untuk sumber teks / markdown / tempel) */
  text?: string;
  size: number;
  enabled: boolean;
  createdAt: string;
}

export interface Citation {
  sourceTitle: string | null;
  documentIndex: number;
  citedText: string;
  pageStart?: number;
  pageEnd?: number;
}

export interface Segment {
  text: string;
  citations: Citation[];
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  /** Untuk user: satu segmen tanpa sitasi */
  segments: Segment[];
  createdAt: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  kind: string;
  createdAt: string;
}

export interface Notebook {
  id: string;
  title: string;
  emoji: string;
  sources: Source[];
  messages: ChatMessage[];
  notes: Note[];
  createdAt: string;
  updatedAt: string;
}

export type NotebookSummary = Pick<
  Notebook,
  "id" | "title" | "emoji" | "createdAt" | "updatedAt"
> & { sourceCount: number };

/** Event yang di-stream dari /api/notebooks/[id]/chat (NDJSON) */
export type ChatStreamEvent =
  | { type: "segment_start" }
  | { type: "text"; text: string }
  | { type: "citation"; citation: Citation }
  | { type: "done"; message: ChatMessage }
  | { type: "error"; error: string };
