"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { NotebookSummary } from "@/lib/types";

export default function Home() {
  const router = useRouter();
  const [notebooks, setNotebooks] = useState<NotebookSummary[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/notebooks")
      .then((r) => r.json())
      .then(setNotebooks)
      .catch(() => setError("Gagal memuat notebook. Muat ulang halaman untuk mencoba lagi."));
  }, []);

  async function createNotebook() {
    setCreating(true);
    try {
      const res = await fetch("/api/notebooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Notebook tanpa judul" }),
      });
      const nb = await res.json();
      router.push(`/notebook/${nb.id}`);
    } catch {
      setError("Gagal membuat notebook. Coba lagi.");
      setCreating(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <header className="mb-10 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">claude-notes</h1>
          <p className="mt-1 text-sm text-stone-500">
            Unggah sumber, ajukan pertanyaan, dapatkan jawaban dengan sitasi.
          </p>
        </div>
        <button
          onClick={createNotebook}
          disabled={creating}
          className="rounded-lg bg-orange-700 px-4 py-2 text-sm font-medium text-white hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 disabled:opacity-60"
        >
          {creating ? "Membuat…" : "Buat notebook"}
        </button>
      </header>

      {error && <p className="mb-6 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {notebooks === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-xl bg-stone-200/60 dark:bg-stone-800/60" />
          ))}
        </div>
      ) : notebooks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 p-12 text-center dark:border-stone-700">
          <h2 className="font-medium">Belum ada notebook</h2>
          <p className="mt-1 text-sm text-stone-500">
            Buat notebook pertama, lalu tambahkan PDF atau teks sebagai sumber.
          </p>
          <button
            onClick={createNotebook}
            className="mt-4 rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium hover:bg-stone-100 dark:border-stone-700 dark:hover:bg-stone-900"
          >
            Buat notebook
          </button>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {notebooks.map((nb) => (
            <li key={nb.id}>
              <Link
                href={`/notebook/${nb.id}`}
                className="flex h-32 flex-col justify-between rounded-xl border border-stone-200 bg-white p-4 hover:border-stone-400 focus-visible:outline-2 focus-visible:outline-orange-700 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-stone-600"
              >
                <span className="text-2xl" aria-hidden>{nb.emoji}</span>
                <span>
                  <span className="block truncate font-medium">{nb.title}</span>
                  <span className="text-xs text-stone-500">
                    {nb.sourceCount} sumber · {new Date(nb.updatedAt).toLocaleDateString("id-ID")}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
