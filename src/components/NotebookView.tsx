"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage, ChatStreamEvent, Citation, Notebook, Segment } from "@/lib/types";
import { Markdown } from "./Markdown";

const STUDIO = [
  { kind: "summary", label: "Ringkasan" },
  { kind: "study-guide", label: "Panduan belajar" },
  { kind: "faq", label: "FAQ" },
  { kind: "briefing", label: "Briefing" },
  { kind: "timeline", label: "Linimasa" },
];

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function messageText(m: ChatMessage) {
  return m.segments.map((s) => s.text).join("");
}

export function NotebookView({ id }: { id: string }) {
  const [nb, setNb] = useState<Notebook | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/notebooks/${id}`).then(async (r) => {
      if (r.status === 404) return setNotFound(true);
      setNb(await r.json());
    });
  }, [id]);

  const patch = useCallback(
    async (body: object) => {
      const r = await fetch(`/api/notebooks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (r.ok) setNb(await r.json());
    },
    [id],
  );

  if (notFound) {
    return (
      <main className="mx-auto max-w-md p-12 text-center">
        <h1 className="font-medium">Notebook tidak ditemukan</h1>
        <Link href="/" className="mt-4 inline-block text-sm underline">Kembali ke daftar notebook</Link>
      </main>
    );
  }
  if (!nb) {
    return <main className="p-6 text-sm text-stone-500">Memuat notebook…</main>;
  }

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-3 border-b border-stone-200 px-4 py-2.5 dark:border-stone-800">
        <Link href="/" className="rounded-md px-2 py-1 text-sm text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-900" aria-label="Kembali ke daftar notebook">
          ← claude-notes
        </Link>
        <span aria-hidden>{nb.emoji}</span>
        <label htmlFor="nb-title" className="sr-only">Judul notebook</label>
        <input
          id="nb-title"
          defaultValue={nb.title}
          onBlur={(e) => e.target.value !== nb.title && patch({ title: e.target.value })}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 font-medium hover:bg-stone-100 focus:bg-white focus:outline-2 focus:outline-orange-700 dark:hover:bg-stone-900 dark:focus:bg-stone-900"
        />
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-between border-b border-red-300 bg-red-50 px-4 py-2 text-sm text-red-800">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline">Tutup</button>
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[280px_1fr_320px]">
        <SourcesPanel nb={nb} setNb={setNb} patch={patch} onError={setError} />
        <ChatPanel nb={nb} setNb={setNb} patch={patch} onError={setError} />
        <StudioPanel nb={nb} setNb={setNb} onError={setError} />
      </div>
    </div>
  );
}

type PanelProps = {
  nb: Notebook;
  setNb: (nb: Notebook) => void;
  onError: (e: string) => void;
};

function SourcesPanel({ nb, setNb, patch, onError }: PanelProps & { patch: (b: object) => Promise<void> }) {
  const [uploading, setUploading] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(form: FormData) {
    setUploading(true);
    try {
      const r = await fetch(`/api/notebooks/${nb.id}/sources`, { method: "POST", body: form });
      const data = await r.json();
      if (!r.ok) return onError(data.error ?? "Gagal menambah sumber");
      setNb(data);
      return true;
    } catch {
      onError("Gagal mengunggah. Periksa koneksi lalu coba lagi.");
    } finally {
      setUploading(false);
    }
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const form = new FormData();
    for (const f of Array.from(files)) form.append("file", f);
    await upload(form);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function addPasted() {
    const form = new FormData();
    form.set("title", pasteTitle);
    form.set("text", pasteText);
    if (await upload(form)) {
      setPasteText("");
      setPasteTitle("");
      setShowPaste(false);
    }
  }

  async function remove(sourceId: string, title: string) {
    if (!confirm(`Hapus sumber "${title}"?`)) return;
    const r = await fetch(`/api/notebooks/${nb.id}/sources/${sourceId}`, { method: "DELETE" });
    if (r.ok) setNb(await r.json());
  }

  return (
    <aside className="flex min-h-0 flex-col border-b border-stone-200 lg:border-b-0 lg:border-r dark:border-stone-800">
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <h2 className="text-sm font-semibold">Sumber</h2>
        <span className="text-xs text-stone-500">{nb.sources.filter((s) => s.enabled).length}/{nb.sources.length} aktif</span>
      </div>
      <div className="flex gap-2 px-4 pb-3">
        <input ref={fileRef} type="file" multiple accept=".pdf,.txt,.md,.markdown,.csv,.json,.html,.htm,.xml" className="sr-only" id="file-input" onChange={(e) => onFiles(e.target.files)} />
        <label htmlFor="file-input" className="flex-1 cursor-pointer rounded-lg border border-stone-300 px-3 py-1.5 text-center text-sm hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-900">
          {uploading ? "Mengunggah…" : "Unggah file"}
        </label>
        <button onClick={() => setShowPaste((v) => !v)} className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-900">
          Tempel teks
        </button>
      </div>

      {showPaste && (
        <div className="mx-4 mb-3 space-y-2 rounded-lg border border-stone-200 p-3 dark:border-stone-800">
          <label className="block text-xs font-medium" htmlFor="paste-title">Judul</label>
          <input id="paste-title" value={pasteTitle} onChange={(e) => setPasteTitle(e.target.value)} placeholder="mis. Catatan rapat" className="w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm dark:border-stone-700" />
          <label className="block text-xs font-medium" htmlFor="paste-text">Isi teks</label>
          <textarea id="paste-text" value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={6} className="w-full rounded-md border border-stone-300 bg-transparent px-2 py-1 text-sm dark:border-stone-700" />
          <button onClick={addPasted} disabled={!pasteText.trim() || uploading} className="w-full rounded-md bg-orange-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-orange-800 disabled:opacity-50">
            Tambah sumber
          </button>
        </div>
      )}

      <ul
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-4"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); onFiles(e.dataTransfer.files); }}
      >
        {nb.sources.length === 0 && (
          <li className="m-2 rounded-lg border border-dashed border-stone-300 p-4 text-center text-sm text-stone-500 dark:border-stone-700">
            Seret PDF atau file teks ke sini, atau gunakan tombol di atas.
          </li>
        )}
        {nb.sources.map((s, i) => (
          <li key={s.id} className="group flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-stone-100 dark:hover:bg-stone-900">
            <input type="checkbox" checked={s.enabled} onChange={() => patch({ toggleSource: s.id })} aria-label={`Gunakan sumber ${s.title}`} className="accent-orange-700" />
            <span className="w-8 shrink-0 rounded bg-stone-200 py-0.5 text-center text-[10px] font-semibold uppercase text-stone-600 dark:bg-stone-800 dark:text-stone-300">{s.kind === "pdf" ? "PDF" : "TXT"}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm" title={s.title}>{i + 1}. {s.title}</span>
              <span className="text-xs text-stone-500">{formatSize(s.size)}</span>
            </span>
            <button onClick={() => remove(s.id, s.title)} className="rounded px-1.5 text-stone-400 opacity-0 hover:text-red-700 focus:opacity-100 group-hover:opacity-100" aria-label={`Hapus ${s.title}`} title="Hapus">
              ✕
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function CitationChip({ n, c }: { n: number; c: Citation }) {
  const [open, setOpen] = useState(false);
  const page = c.pageStart ? ` · hlm. ${c.pageStart}${c.pageEnd && c.pageEnd - 1 > c.pageStart ? `–${c.pageEnd - 1}` : ""}` : "";
  return (
    <span className="relative inline-block">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Sitasi ${n}: ${c.sourceTitle ?? "sumber"}`}
        className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-100 px-1 align-super text-[10px] font-semibold text-orange-800 hover:bg-orange-200 dark:bg-orange-950 dark:text-orange-200"
      >
        {n}
      </button>
      {open && (
        <span className="absolute left-0 top-6 z-10 block w-72 rounded-lg border border-stone-200 bg-white p-3 text-xs shadow-lg dark:border-stone-700 dark:bg-stone-900">
          <span className="mb-1 block font-semibold">{c.sourceTitle ?? `Sumber ${c.documentIndex + 1}`}{page}</span>
          <span className="block max-h-40 overflow-y-auto whitespace-pre-wrap text-stone-600 dark:text-stone-300">“{c.citedText.trim()}”</span>
        </span>
      )}
    </span>
  );
}

function AssistantMessage({ segments }: { segments: Segment[] }) {
  const hasCitations = segments.some((s) => s.citations.length > 0);
  if (!hasCitations) return <Markdown>{segments.map((s) => s.text).join("")}</Markdown>;
  // Nomori sitasi secara berurutan dalam satu jawaban
  const offsets = segments.map((_, i) =>
    segments.slice(0, i).reduce((sum, s) => sum + s.citations.length, 0),
  );
  return (
    <div className="prose-notes whitespace-pre-wrap">
      {segments.map((s, i) => (
        <span key={i}>
          {s.text}
          {s.citations.map((c, j) => (
            <CitationChip key={j} n={offsets[i] + j + 1} c={c} />
          ))}
        </span>
      ))}
    </div>
  );
}

function ChatPanel({ nb, setNb, patch, onError }: PanelProps & { patch: (b: object) => Promise<void> }) {
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<{ question: string; segments: Segment[] } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [nb.messages.length, pending]);

  async function ask(question: string) {
    if (!question.trim() || pending) return;
    setInput("");
    const segs: Segment[] = [];
    setPending({ question, segments: segs });
    try {
      const r = await fetch(`/api/notebooks/${nb.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!r.ok || !r.body) {
        const data = await r.json().catch(() => ({}));
        throw new Error(data.error ?? "Gagal mengirim pertanyaan");
      }
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as ChatStreamEvent;
          if (ev.type === "segment_start") segs.push({ text: "", citations: [] });
          else if (ev.type === "text" && segs.length) segs[segs.length - 1].text += ev.text;
          else if (ev.type === "citation" && segs.length) segs[segs.length - 1].citations.push(ev.citation);
          else if (ev.type === "error") throw new Error(ev.error);
          else if (ev.type === "done") {
            const fresh = await fetch(`/api/notebooks/${nb.id}`).then((x) => x.json());
            setNb(fresh);
          }
          setPending({ question, segments: [...segs] });
        }
      }
    } catch (e) {
      onError(e instanceof Error ? e.message : "Terjadi kesalahan");
      setInput(question);
    } finally {
      setPending(null);
    }
  }

  async function saveAsNote(m: ChatMessage) {
    const r = await fetch(`/api/notebooks/${nb.id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Dari chat", content: messageText(m) }),
    });
    if (r.ok) setNb(await r.json());
  }

  const suggestions = nb.sources.length
    ? ["Apa topik utama dari sumber-sumber ini?", "Buat ringkasan singkat dalam 5 poin", "Apa poin yang paling mengejutkan?"]
    : [];

  return (
    <section className="flex min-h-0 flex-col" aria-label="Chat">
      <div className="flex items-center justify-between px-6 pt-4 pb-2">
        <h2 className="text-sm font-semibold">Chat</h2>
        {nb.messages.length > 0 && (
          <button onClick={() => confirm("Hapus seluruh riwayat chat?") && patch({ clearChat: true })} className="text-xs text-stone-500 hover:underline">
            Hapus riwayat
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6" aria-live="polite">
        <div className="mx-auto max-w-2xl space-y-6 pb-6">
          {nb.messages.length === 0 && !pending && (
            <div className="py-12 text-center">
              <p className="text-3xl" aria-hidden>{nb.emoji}</p>
              <h3 className="mt-2 font-medium">{nb.sources.length ? "Tanyakan apa saja tentang sumber Anda" : "Tambahkan sumber untuk memulai"}</h3>
              <p className="mt-1 text-sm text-stone-500">
                {nb.sources.length ? "Jawaban menyertakan sitasi yang bisa diklik." : "Unggah PDF atau tempel teks di panel Sumber."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => ask(s)} className="rounded-full border border-stone-300 px-3 py-1 text-sm hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-900">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {nb.messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className="ml-auto w-fit max-w-[85%] rounded-2xl bg-stone-200 px-4 py-2 text-sm dark:bg-stone-800">
                {messageText(m)}
              </div>
            ) : (
              <div key={m.id} className="group">
                <AssistantMessage segments={m.segments} />
                <div className="mt-1 flex gap-3 opacity-60 group-hover:opacity-100">
                  <button onClick={() => saveAsNote(m)} className="text-xs text-stone-500 hover:underline">Simpan ke catatan</button>
                  <button onClick={() => navigator.clipboard.writeText(messageText(m))} className="text-xs text-stone-500 hover:underline">Salin</button>
                </div>
              </div>
            ),
          )}

          {pending && (
            <>
              <div className="ml-auto w-fit max-w-[85%] rounded-2xl bg-stone-200 px-4 py-2 text-sm dark:bg-stone-800">{pending.question}</div>
              {pending.segments.length === 0 ? (
                <p className="text-sm text-stone-500">Membaca sumber dan berpikir…</p>
              ) : (
                <AssistantMessage segments={pending.segments} />
              )}
            </>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); ask(input); }}
        className="border-t border-stone-200 p-4 dark:border-stone-800"
      >
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <label htmlFor="chat-input" className="sr-only">Pertanyaan</label>
          <textarea
            id="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input); }
            }}
            rows={1}
            placeholder={nb.sources.length ? "Tanyakan tentang sumber Anda…" : "Tambahkan sumber dulu…"}
            className="max-h-40 min-h-10 flex-1 resize-none rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:outline-2 focus:outline-orange-700 dark:border-stone-700 dark:bg-stone-900"
          />
          <button type="submit" disabled={!input.trim() || !!pending} className="h-10 rounded-xl bg-orange-700 px-4 text-sm font-medium text-white hover:bg-orange-800 disabled:opacity-50">
            Kirim
          </button>
        </div>
      </form>
    </section>
  );
}

function StudioPanel({ nb, setNb, onError }: PanelProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [openNote, setOpenNote] = useState<string | null>(null);

  async function generate(kind: string) {
    setBusy(kind);
    try {
      const r = await fetch(`/api/notebooks/${nb.id}/studio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind }),
      });
      const data = await r.json();
      if (!r.ok) return onError(data.error ?? "Gagal membuat dokumen");
      setNb(data);
      setOpenNote(data.notes[0]?.id ?? null);
    } catch {
      onError("Gagal membuat dokumen. Coba lagi.");
    } finally {
      setBusy(null);
    }
  }

  async function removeNote(noteId: string, title: string) {
    if (!confirm(`Hapus catatan "${title}"?`)) return;
    const r = await fetch(`/api/notebooks/${nb.id}/notes/${noteId}`, { method: "DELETE" });
    if (r.ok) setNb(await r.json());
  }

  return (
    <aside className="flex min-h-0 flex-col border-t border-stone-200 lg:border-t-0 lg:border-l dark:border-stone-800">
      <h2 className="px-4 pt-4 pb-2 text-sm font-semibold">Studio</h2>
      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        {STUDIO.map((s) => (
          <button
            key={s.kind}
            onClick={() => generate(s.kind)}
            disabled={!!busy || nb.sources.length === 0}
            className="rounded-lg border border-stone-300 px-3 py-2 text-left text-sm hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:hover:bg-stone-900"
          >
            {busy === s.kind ? "Membuat…" : s.label}
          </button>
        ))}
      </div>
      <h3 className="px-4 pb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Catatan</h3>
      <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-4">
        {nb.notes.length === 0 && (
          <li className="text-sm text-stone-500">Hasil Studio dan jawaban chat yang disimpan akan muncul di sini.</li>
        )}
        {nb.notes.map((n) => (
          <li key={n.id} className="rounded-lg border border-stone-200 dark:border-stone-800">
            <div className="flex items-center gap-2 px-3 py-2">
              <button onClick={() => setOpenNote(openNote === n.id ? null : n.id)} aria-expanded={openNote === n.id} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-medium">{n.title}</span>
                <span className="text-xs text-stone-500">{new Date(n.createdAt).toLocaleString("id-ID")}</span>
              </button>
              <button onClick={() => navigator.clipboard.writeText(n.content)} className="text-xs text-stone-500 hover:underline">Salin</button>
              <button onClick={() => removeNote(n.id, n.title)} className="text-xs text-stone-500 hover:text-red-700" aria-label={`Hapus catatan ${n.title}`}>✕</button>
            </div>
            {openNote === n.id && (
              <div className="border-t border-stone-200 px-3 py-2 dark:border-stone-800">
                <Markdown>{n.content}</Markdown>
              </div>
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}
