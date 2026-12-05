import { buildChatMessages, friendlyError, streamChat, toCitation } from "@/lib/claude";
import { getNotebook, newId, saveNotebook } from "@/lib/store";
import type { ChatMessage, ChatStreamEvent, Segment } from "@/lib/types";

export const maxDuration = 300;

export async function POST(req: Request, ctx: RouteContext<"/api/notebooks/[id]/chat">) {
  const { id } = await ctx.params;
  const nb = await getNotebook(id);
  if (!nb) return Response.json({ error: "Tidak ditemukan" }, { status: 404 });
  const { question } = (await req.json()) as { question?: string };
  if (!question?.trim()) return Response.json({ error: "Pertanyaan kosong" }, { status: 400 });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (e: ChatStreamEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      const segments: Segment[] = [];
      try {
        const messages = await buildChatMessages(nb, question);
        const stream = streamChat(messages);
        req.signal.addEventListener("abort", () => stream.abort());

        for await (const event of stream) {
          if (event.type === "content_block_start" && event.content_block.type === "text") {
            segments.push({ text: "", citations: [] });
            send({ type: "segment_start" });
          } else if (event.type === "content_block_delta") {
            const seg = segments[segments.length - 1];
            if (!seg) continue;
            if (event.delta.type === "text_delta") {
              seg.text += event.delta.text;
              send({ type: "text", text: event.delta.text });
            } else if (event.delta.type === "citations_delta") {
              const c = toCitation(event.delta.citation);
              if (c) {
                seg.citations.push(c);
                send({ type: "citation", citation: c });
              }
            }
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          segments.push({ text: "\n\n_(Model menolak menjawab permintaan ini.)_", citations: [] });
        }

        const now = new Date().toISOString();
        const userMsg: ChatMessage = {
          id: newId(), role: "user", segments: [{ text: question, citations: [] }], createdAt: now,
        };
        const assistantMsg: ChatMessage = { id: newId(), role: "assistant", segments, createdAt: now };
        // Muat ulang agar tidak menimpa perubahan lain selama streaming
        const fresh = (await getNotebook(id)) ?? nb;
        fresh.messages.push(userMsg, assistantMsg);
        await saveNotebook(fresh);
        send({ type: "done", message: assistantMsg });
      } catch (err) {
        send({ type: "error", error: friendlyError(err) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache" },
  });
}
