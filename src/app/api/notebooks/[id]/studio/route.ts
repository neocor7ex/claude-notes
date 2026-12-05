import { friendlyError, generateStudio } from "@/lib/claude";
import { getNotebook, newId, saveNotebook } from "@/lib/store";

export const maxDuration = 300;

export async function POST(req: Request, ctx: RouteContext<"/api/notebooks/[id]/studio">) {
  const { id } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });
  const { kind } = (await req.json()) as { kind: string };
  try {
    const { title, content } = await generateStudio(nb, kind);
    const fresh = (await getNotebook(id)) ?? nb;
    fresh.notes.unshift({ id: newId(), title, content, kind, createdAt: new Date().toISOString() });
    await saveNotebook(fresh);
    return Response.json(fresh);
  } catch (err) {
    const msg = friendlyError(err);
    return Response.json({ error: msg }, { status: 500 });
  }
}
