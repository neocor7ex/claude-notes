import { deleteNotebook, getNotebook, saveNotebook } from "@/lib/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/notebooks/[id]">) {
  const { id } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });
  return Response.json(nb);
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/notebooks/[id]">) {
  const { id } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });
  const body = (await req.json()) as {
    title?: string;
    emoji?: string;
    clearChat?: boolean;
    toggleSource?: string;
  };
  if (typeof body.title === "string") nb.title = body.title.trim() || nb.title;
  if (typeof body.emoji === "string") nb.emoji = body.emoji;
  if (body.clearChat) nb.messages = [];
  if (body.toggleSource) {
    const s = nb.sources.find((x) => x.id === body.toggleSource);
    if (s) s.enabled = !s.enabled;
  }
  await saveNotebook(nb);
  return Response.json(nb);
}

export async function DELETE(_req: Request, ctx: RouteContext<"/api/notebooks/[id]">) {
  const { id } = await ctx.params;
  await deleteNotebook(id);
  return new Response(null, { status: 204 });
}
