import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Notebook, NotebookSummary } from "./types";

/**
 * Semua data pengguna disimpan secara lokal di folder ini (default: ./data).
 * Folder ini masuk .gitignore sehingga tidak pernah ikut ter-push ke GitHub.
 */
const DATA_DIR = process.env.CLAUDE_NOTES_DATA_DIR
  ? path.resolve(/*turbopackIgnore: true*/ process.env.CLAUDE_NOTES_DATA_DIR)
  : path.join(process.cwd(), "data");
const NB_DIR = path.join(DATA_DIR, "notebooks");

const ID_RE = /^[a-zA-Z0-9-]+$/;

function assertId(id: string) {
  if (!ID_RE.test(id)) throw new Error("ID tidak valid");
}

export function newId() {
  return randomUUID();
}

export function notebookDir(id: string) {
  assertId(id);
  return path.join(NB_DIR, id);
}

function notebookFile(id: string) {
  return path.join(notebookDir(id), "notebook.json");
}

export async function listNotebooks(): Promise<NotebookSummary[]> {
  await fs.mkdir(NB_DIR, { recursive: true });
  const entries = await fs.readdir(NB_DIR, { withFileTypes: true });
  const result: NotebookSummary[] = [];
  for (const e of entries) {
    if (!e.isDirectory()) continue;
    const nb = await getNotebook(e.name);
    if (!nb) continue;
    result.push({
      id: nb.id,
      title: nb.title,
      emoji: nb.emoji,
      createdAt: nb.createdAt,
      updatedAt: nb.updatedAt,
      sourceCount: nb.sources.length,
    });
  }
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getNotebook(id: string): Promise<Notebook | null> {
  try {
    const raw = await fs.readFile(notebookFile(id), "utf8");
    return JSON.parse(raw) as Notebook;
  } catch {
    return null;
  }
}

export async function saveNotebook(nb: Notebook) {
  nb.updatedAt = new Date().toISOString();
  await fs.mkdir(notebookDir(nb.id), { recursive: true });
  const file = notebookFile(nb.id);
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(nb, null, 2));
  await fs.rename(tmp, file);
}

export async function createNotebook(title: string, emoji = "📓") {
  const now = new Date().toISOString();
  const nb: Notebook = {
    id: newId(),
    title: title.trim() || "Notebook tanpa judul",
    emoji,
    sources: [],
    messages: [],
    notes: [],
    createdAt: now,
    updatedAt: now,
  };
  await saveNotebook(nb);
  return nb;
}

export async function deleteNotebook(id: string) {
  await fs.rm(notebookDir(id), { recursive: true, force: true });
}

export async function writeSourceFile(id: string, name: string, data: Buffer) {
  const dir = path.join(notebookDir(id), "sources");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), data);
}

export async function readSourceFile(id: string, name: string) {
  return fs.readFile(path.join(notebookDir(id), "sources", path.basename(name)));
}

export async function removeSourceFile(id: string, name: string) {
  await fs.rm(path.join(notebookDir(id), "sources", path.basename(name)), {
    force: true,
  });
}
