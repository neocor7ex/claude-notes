#!/usr/bin/env node
// CLI kecil untuk claude-notes. Tanpa dependensi (Node 18+).
// Berbicara dengan app claude-notes yang sedang berjalan lewat HTTP API lokal.
// URL dasar: env CLAUDE_NOTES_URL (default http://localhost:3000)

import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const BASE = (process.env.CLAUDE_NOTES_URL ?? "http://localhost:3000").replace(/\/$/, "");
const [cmd, ...args] = process.argv.slice(2);

const USAGE = `Pemakaian: cn.mjs <perintah> [argumen]

  list                              Daftar notebook
  create <judul>                    Buat notebook baru (mencetak id)
  show <id>                         Tampilkan sumber, catatan, dan jumlah pesan
  add <id> <file...>                Tambah file sumber (PDF/TXT/MD/CSV/HTML/JSON)
  add-text <id> <judul>             Tambah teks dari stdin sebagai sumber
  ask <id> <pertanyaan>             Tanya sumber; jawaban + sitasi
  studio <id> <jenis>               summary | study-guide | faq | briefing | timeline
  notes <id>                        Cetak semua catatan
  delete <id>                       Hapus notebook

Env: CLAUDE_NOTES_URL (default http://localhost:3000)`;

async function api(path, init) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, init);
  } catch {
    fail(`Tidak bisa terhubung ke ${BASE}. Jalankan app dulu: npm run dev (di folder claude-notes).`);
  }
  if (!res.ok && res.status !== 204) {
    const data = await res.json().catch(() => ({}));
    fail(data.error ?? `HTTP ${res.status}`);
  }
  return res;
}

function fail(msg) {
  console.error(`Error: ${msg}`);
  process.exit(1);
}

function need(n, label) {
  if (args.length < n) fail(`argumen kurang: ${label}\n\n${USAGE}`);
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

switch (cmd) {
  case "list": {
    const list = await (await api("/api/notebooks")).json();
    if (!list.length) console.log("(belum ada notebook)");
    for (const nb of list) console.log(`${nb.id}  ${nb.emoji} ${nb.title}  (${nb.sourceCount} sumber)`);
    break;
  }
  case "create": {
    need(1, "judul");
    const nb = await (
      await api("/api/notebooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: args.join(" ") }),
      })
    ).json();
    console.log(nb.id);
    break;
  }
  case "show": {
    need(1, "id");
    const nb = await (await api(`/api/notebooks/${args[0]}`)).json();
    console.log(`${nb.emoji} ${nb.title}\n${BASE}/notebook/${nb.id}\n`);
    console.log("Sumber:");
    nb.sources.forEach((s, i) => console.log(`  ${i + 1}. [${s.enabled ? "x" : " "}] ${s.title} (${s.kind})`));
    console.log(`\nCatatan: ${nb.notes.length}   Pesan chat: ${nb.messages.length}`);
    break;
  }
  case "add": {
    need(2, "id dan file");
    const [id, ...files] = args;
    const form = new FormData();
    for (const f of files) {
      const buf = await readFile(f);
      const type = f.toLowerCase().endsWith(".pdf") ? "application/pdf" : "text/plain";
      form.append("file", new Blob([buf], { type }), basename(f));
    }
    const nb = await (await api(`/api/notebooks/${id}/sources`, { method: "POST", body: form })).json();
    console.log(`OK. Notebook sekarang punya ${nb.sources.length} sumber.`);
    break;
  }
  case "add-text": {
    need(2, "id dan judul");
    const [id, ...title] = args;
    const text = await readStdin();
    if (!text.trim()) fail("stdin kosong");
    const form = new FormData();
    form.set("title", title.join(" "));
    form.set("text", text);
    const nb = await (await api(`/api/notebooks/${id}/sources`, { method: "POST", body: form })).json();
    console.log(`OK. Notebook sekarang punya ${nb.sources.length} sumber.`);
    break;
  }
  case "ask": {
    need(2, "id dan pertanyaan");
    const [id, ...q] = args;
    const res = await api(`/api/notebooks/${id}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q.join(" ") }),
    });
    const citations = [];
    let buf = "";
    const decoder = new TextDecoder();
    for await (const chunk of res.body) {
      buf += decoder.decode(chunk, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const ev = JSON.parse(line);
        if (ev.type === "text") process.stdout.write(ev.text);
        else if (ev.type === "citation") {
          citations.push(ev.citation);
          process.stdout.write(`[${citations.length}]`);
        } else if (ev.type === "error") fail(ev.error);
      }
    }
    if (citations.length) {
      console.log("\n\nSitasi:");
      citations.forEach((c, i) => {
        const page = c.pageStart ? `, hlm. ${c.pageStart}` : "";
        const quote = c.citedText.trim().replace(/\s+/g, " ").slice(0, 200);
        console.log(`  [${i + 1}] ${c.sourceTitle ?? "Sumber " + (c.documentIndex + 1)}${page}: "${quote}"`);
      });
    } else console.log();
    break;
  }
  case "studio": {
    need(2, "id dan jenis");
    const nb = await (
      await api(`/api/notebooks/${args[0]}/studio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: args[1] }),
      })
    ).json();
    const note = nb.notes[0];
    console.log(`# ${note.title}\n\n${note.content}`);
    break;
  }
  case "notes": {
    need(1, "id");
    const nb = await (await api(`/api/notebooks/${args[0]}`)).json();
    if (!nb.notes.length) console.log("(belum ada catatan)");
    for (const n of nb.notes) console.log(`# ${n.title}  (${n.createdAt})\n\n${n.content}\n\n---\n`);
    break;
  }
  case "delete": {
    need(1, "id");
    await api(`/api/notebooks/${args[0]}`, { method: "DELETE" });
    console.log("Dihapus.");
    break;
  }
  default:
    console.log(USAGE);
    process.exit(cmd && cmd !== "help" ? 1 : 0);
}
