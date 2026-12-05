import { getNotebook, newId, saveNotebook } from "@/lib/store";

/** Simpan catatan manual atau jawaban chat sebagai catatan */
export async function POST(req: Request, ctx: RouteContext<"/api/notebooks/[id]/notes">) {
  const { id } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });
  const { title, content } = (await req.json()) as { title?: string; content?: string };
  if (!content?.trim()) return Response.json({ error: "Catatan kosong" }, { status: 400 });
  nb.notes.unshift({
    id: newId(),
    title: title?.trim() || "Catatan",
    content,
    kind: "note",
    createdAt: new Date().toISOString(),
  });
  await saveNotebook(nb);
  return Response.json(nb, { status: 201 });
}
