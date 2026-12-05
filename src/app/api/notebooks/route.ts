import { createNotebook, listNotebooks } from "@/lib/store";

export async function GET() {
  return Response.json(await listNotebooks());
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    emoji?: string;
  };
  const nb = await createNotebook(body.title ?? "", body.emoji);
  return Response.json(nb, { status: 201 });
}
