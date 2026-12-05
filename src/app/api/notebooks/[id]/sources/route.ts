import { getNotebook, newId, saveNotebook, writeSourceFile } from "@/lib/store";
import type { Source } from "@/lib/types";

const MAX_PDF_BYTES = 30 * 1024 * 1024; // batas request API 32 MB
const MAX_TEXT_CHARS = 2_000_000;

export async function POST(req: Request, ctx: RouteContext<"/api/notebooks/[id]/sources">) {
  const { id } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });

  const form = await req.formData();
  const now = new Date().toISOString();
  const added: Source[] = [];

  for (const entry of form.getAll("file")) {
    if (!(entry instanceof File)) continue;
    const name = entry.name || "berkas";
    const lower = name.toLowerCase();
    const buf = Buffer.from(await entry.arrayBuffer());
    const sid = newId();
    if (lower.endsWith(".pdf") || entry.type === "application/pdf") {
      if (buf.length > MAX_PDF_BYTES) {
        return Response.json({ error: `${name}: PDF maksimal 30 MB` }, { status: 413 });
      }
      const file = `${sid}.pdf`;
      await writeSourceFile(id, file, buf);
      added.push({ id: sid, title: name, kind: "pdf", file, size: buf.length, enabled: true, createdAt: now });
    } else if (/\.(txt|md|markdown|csv|json|html?|xml|log)$/.test(lower) || entry.type.startsWith("text/")) {
      const text = buf.toString("utf8").slice(0, MAX_TEXT_CHARS);
      added.push({ id: sid, title: name, kind: "text", text, size: buf.length, enabled: true, createdAt: now });
    } else {
      return Response.json(
        { error: `${name}: format belum didukung (gunakan PDF, TXT, MD, CSV, HTML, JSON)` },
        { status: 415 },
      );
    }
  }

  const pasted = form.get("text");
  if (typeof pasted === "string" && pasted.trim()) {
    const title = (form.get("title") as string | null)?.trim() || "Teks yang ditempel";
    const text = pasted.slice(0, MAX_TEXT_CHARS);
    added.push({ id: newId(), title, kind: "text", text, size: Buffer.byteLength(text), enabled: true, createdAt: now });
  }

  if (added.length === 0) {
    return Response.json({ error: "Tidak ada sumber yang dikirim" }, { status: 400 });
  }
  nb.sources.push(...added);
  await saveNotebook(nb);
  return Response.json(nb, { status: 201 });
}
