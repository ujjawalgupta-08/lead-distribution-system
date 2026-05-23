import sseEmitter from '@/lib/events';

export const dynamic = 'force-dynamic';

export async function GET() {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // Send initial connection message
      controller.enqueue(encoder.encode('data: {"type":"connected"}\n\n'));

      const onNewAssignment = (data) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: 'new-assignment', ...data })}\n\n`)
          );
        } catch (e) {
          // Client disconnected
        }
      };

      sseEmitter.on('new-assignment', onNewAssignment);

      // Send heartbeat every 30 seconds to keep connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch (e) {
          clearInterval(heartbeat);
        }
      }, 30000);

      // Cleanup on close
      const cleanup = () => {
        sseEmitter.off('new-assignment', onNewAssignment);
        clearInterval(heartbeat);
      };

      // Store cleanup for cancel signal
      controller._cleanup = cleanup;
    },
    cancel(controller) {
      if (controller._cleanup) controller._cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
