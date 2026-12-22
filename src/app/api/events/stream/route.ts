import { getSyncBus, type SyncEventPayload } from "@/lib/events/sync-bus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const bus = getSyncBus();

      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Client disconnected
        }
      };

      send("connected", { ok: true, at: new Date().toISOString() });

      const onSync = (payload: SyncEventPayload) => {
        send("sync", payload);
      };

      bus.on("sync", onSync);

      const keepAlive = setInterval(() => {
        send("ping", { at: Date.now() });
      }, 20000);

      request.signal.addEventListener("abort", () => {
        clearInterval(keepAlive);
        bus.off("sync", onSync);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
