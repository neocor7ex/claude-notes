import { getNotebook, saveNotebook } from "@/lib/store";

export async function DELETE(
  _req: Request,
  ctx: RouteContext<"/api/notebooks/[id]/notes/[noteId]">,
) {
  const { id, noteId } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });
  nb.notes = nb.notes.filter((n) => n.id !== noteId);
  await saveNotebook(nb);
  return Response.json(nb);
}
