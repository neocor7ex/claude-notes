import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { Citation, Notebook, Segment } from "./types";
import { readSourceFile } from "./store";

export const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";

// Kredensial dibaca dari environment (ANTHROPIC_API_KEY di .env.local,
// atau profil `ant auth login`). Jangan pernah menulis key di kode.
export const client = new Anthropic();

const SYSTEM_PROMPT = `Kamu adalah asisten riset di aplikasi "claude-notes", mirip notebook riset.
Pengguna mengunggah sumber (dokumen) dan bertanya tentangnya.

Aturan:
- Jawab terutama berdasarkan sumber yang diberikan. Kutip sumber setiap kali menyatakan fakta dari dokumen.
- Jika jawabannya tidak ada di sumber, katakan dengan jujur, lalu boleh beri pengetahuan umum dengan penanda jelas bahwa itu bukan dari sumber.
- Jawab dalam bahasa yang dipakai pengguna (default: Bahasa Indonesia).
- Gunakan Markdown seperlunya: paragraf singkat, daftar poin bila membantu.`;

type DocBlock = Anthropic.Beta.Messages.BetaRequestDocumentBlock;

/** Ubah sumber yang aktif di notebook menjadi document block dengan sitasi aktif. */
export async function buildDocumentBlocks(nb: Notebook): Promise<DocBlock[]> {
  const blocks: DocBlock[] = [];
  for (const s of nb.sources.filter((x) => x.enabled)) {
    if (s.kind === "pdf" && s.file) {
      const data = (await readSourceFile(nb.id, s.file)).toString("base64");
      blocks.push({
        type: "document",
        title: s.title,
        source: { type: "base64", media_type: "application/pdf", data },
        citations: { enabled: true },
      });
    } else if (s.text) {
      blocks.push({
        type: "document",
        title: s.title,
        source: { type: "text", media_type: "text/plain", data: s.text },
        citations: { enabled: true },
      });
    }
  }
  // Cache semua sumber: pertanyaan berikutnya jauh lebih murah & cepat.
  if (blocks.length > 0) {
    blocks[blocks.length - 1].cache_control = { type: "ephemeral" };
  }
  return blocks;
}

function segmentsToText(segments: Segment[]) {
  return segments.map((s) => s.text).join("");
}

/**
 * Susun percakapan: sumber ditaruh di pesan user pertama (prefix stabil
 * sehingga prompt caching bekerja), lalu riwayat chat, lalu pertanyaan baru.
 */
export async function buildChatMessages(
  nb: Notebook,
  question: string,
): Promise<Anthropic.Beta.Messages.BetaMessageParam[]> {
  const docs = await buildDocumentBlocks(nb);
  const history = nb.messages.slice(-20);
  const turns = [
    ...history.map((m) => ({ role: m.role, text: segmentsToText(m.segments) })),
    { role: "user" as const, text: question },
  ];
  // Pastikan dimulai dari user
  while (turns.length && turns[0].role !== "user") turns.shift();

  return turns.map((t, i) => {
    if (i === 0) {
      return {
        role: "user",
        content: [
          ...docs,
          {
            type: "text",
            text:
              docs.length === 0
                ? `(Belum ada sumber di notebook ini.)\n\n${t.text}`
                : t.text,
          },
        ],
      };
    }
    return { role: t.role, content: t.text };
  });
}

export function toCitation(
  c: Anthropic.Beta.Messages.BetaCitationsDelta["citation"],
): Citation | null {
  switch (c.type) {
    case "char_location":
    case "content_block_location":
      return {
        sourceTitle: c.document_title,
        documentIndex: c.document_index,
        citedText: c.cited_text,
      };
    case "page_location":
      return {
        sourceTitle: c.document_title,
        documentIndex: c.document_index,
        citedText: c.cited_text,
        pageStart: c.start_page_number,
        pageEnd: c.end_page_number,
      };
    default:
      return null;
  }
}

export function streamChat(
  messages: Anthropic.Beta.Messages.BetaMessageParam[],
) {
  return client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    system: SYSTEM_PROMPT,
    output_config: { effort: "medium" },
    // Jika model utama menolak (safety classifier), API otomatis mencoba model cadangan.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
  });
}

export const STUDIO_PROMPTS: Record<string, { title: string; prompt: string }> = {
  summary: {
    title: "Ringkasan",
    prompt:
      "Buat ringkasan komprehensif dari semua sumber di atas. Mulai dengan satu paragraf inti, lalu poin-poin utama per topik.",
  },
  "study-guide": {
    title: "Panduan Belajar",
    prompt:
      "Buat panduan belajar dari sumber di atas: daftar konsep kunci dengan penjelasan singkat, glosarium istilah penting, dan 10 soal latihan beserta kunci jawaban.",
  },
  faq: {
    title: "FAQ",
    prompt:
      "Buat daftar 10 pertanyaan yang sering diajukan (FAQ) beserta jawabannya berdasarkan sumber di atas.",
  },
  briefing: {
    title: "Dokumen Briefing",
    prompt:
      "Buat dokumen briefing untuk eksekutif yang sibuk: tema utama, temuan penting, kutipan kunci, dan implikasi/tindak lanjut.",
  },
  timeline: {
    title: "Linimasa",
    prompt:
      "Susun linimasa kronologis peristiwa penting dari sumber di atas, lalu daftar tokoh/pihak utama dengan deskripsi singkat. Jika tidak ada unsur waktu, katakan demikian.",
  },
};

export async function generateStudio(nb: Notebook, kind: string) {
  const preset = STUDIO_PROMPTS[kind];
  if (!preset) throw new Error("Jenis tidak dikenal");
  const docs = await buildDocumentBlocks(nb);
  if (docs.length === 0) throw new Error("Tambahkan minimal satu sumber dulu.");

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    system:
      "Kamu menulis dokumen berbasis sumber untuk aplikasi claude-notes. Tulis dalam Markdown yang rapi, dalam Bahasa Indonesia kecuali pengguna meminta lain. Jangan menambahkan fakta yang tidak ada di sumber.",
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages: [
      {
        role: "user",
        content: [...docs.map((d) => ({ ...d, citations: undefined })), { type: "text", text: preset.prompt }],
      },
    ],
  });
  const msg = await stream.finalMessage();
  if (msg.stop_reason === "refusal") {
    throw new Error("Permintaan ditolak oleh model.");
  }
  const content = msg.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();
  return { title: preset.title, content };
}

/** Pesan error yang ramah untuk pengguna. */
export function friendlyError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "API key Anthropic tidak valid. Periksa ANTHROPIC_API_KEY di .env.local.";
  }
  if (err instanceof Anthropic.RateLimitError) return "Terlalu banyak permintaan. Coba lagi sebentar.";
  if (err instanceof Anthropic.BadRequestError) return `Permintaan ditolak API: ${err.message}`;
  if (err instanceof Anthropic.APIConnectionError) return "Tidak bisa terhubung ke API Anthropic. Periksa koneksi internet.";
  if (err instanceof Anthropic.APIError) return `Error API (${err.status}): ${err.message}`;
  if (err instanceof Anthropic.AnthropicError) {
    // Biasanya: kredensial belum diatur sama sekali
    return "Kredensial Anthropic belum diatur. Salin .env.example menjadi .env.local dan isi ANTHROPIC_API_KEY (atau jalankan `ant auth login`), lalu restart app.";
  }
  return err instanceof Error ? err.message : "Terjadi kesalahan";
}
