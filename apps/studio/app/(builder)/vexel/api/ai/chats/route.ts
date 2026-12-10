import { getAllAiChatSummaries } from '@/lib/repositories/aiChatRepository';
import { noCache } from '@/lib/api-response';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * GET /vexel/api/ai/chats
 *
 * Lists all saved AI chats as lightweight summaries (id, title, updated_at) —
 * transcripts are fetched lazily per chat via /vexel/api/ai/chats/[id].
 * Auth is enforced by the editor proxy (all /vexel/api routes require a session).
 */
export async function GET() {
  try {
    const chats = await getAllAiChatSummaries();

    return noCache({ data: chats });
  } catch (error) {
    console.error('[GET /vexel/api/ai/chats] Error:', error);

    return noCache(
      { error: error instanceof Error ? error.message : 'Failed to fetch AI chats' },
      500
    );
  }
}
