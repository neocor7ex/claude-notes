import { getNotebook, removeSourceFile, saveNotebook } from "@/lib/store";

export async function DELETE(
  _req: Request,
  ctx: RouteContext<"/api/notebooks/[id]/sources/[sourceId]">,
) {
  const { id, sourceId } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });
  const src = nb.sources.find((s) => s.id === sourceId);
  if (src?.file) await removeSourceFile(id, src.file);
  nb.sources = nb.sources.filter((s) => s.id !== sourceId);
  await saveNotebook(nb);
  return Response.json(nb);
}
