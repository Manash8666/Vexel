import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  mutateTailwindClasses,
  type ProviderCredential,
  type VexelAiProviderId,
} from '@vexel/ai';
import { resolveAuthorizedWorkspace } from '@/lib/actions/workspace-actions';
import { resolveAgentConfig } from '@/lib/agent/config';
import { getAuthUser } from '@/lib/supabase-auth';
import { getSupabaseAdmin } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const requestSchema = z.object({
  layerId: z.string().min(1),
  layerTag: z.string().min(1),
  currentClasses: z.string(),
  currentText: z.string().optional(),
  instruction: z.string().min(1).max(2000),
  viewport: z.enum(['desktop', 'tablet', 'mobile']).optional(),
  model: z.string().optional(),
  provider: z
    .enum(['gemini', 'ollama', 'openrouter', 'groq', 'together', 'anthropic', 'openai', 'xai'])
    .optional(),
});

/**
 * POST /vexel/api/ai/inline
 *
 * Inline Canvas AI mutation endpoint used by the floating VEXEL AI prompt bar.
 * Resolves workspace BYOK vault keys (decrypted inside @vexel/ai), falls back
 * to Studio agent settings / Gemini default, and returns updated Tailwind classes.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const auth = await getAuthUser();
    if (!auth) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const body = requestSchema.parse(await request.json());
    const credentials: ProviderCredential[] = [];

    const workspaceCtx = await resolveAuthorizedWorkspace(null);
    const supabase = await getSupabaseAdmin();

    if (workspaceCtx && supabase) {
      const { data: vaultRows } = await supabase
        .from('workspace_ai_keys')
        .select('provider, encrypted_key, endpoint_url, default_model, is_enabled')
        .eq('workspace_id', workspaceCtx.workspaceId)
        .eq('is_enabled', true);

      for (const row of vaultRows || []) {
        credentials.push({
          provider: row.provider as VexelAiProviderId,
          encryptedKey: row.encrypted_key as string,
          endpointUrl: (row.endpoint_url as string | null) ?? null,
          defaultModel: (row.default_model as string | null) ?? null,
        });
      }
    }

    // Also include Studio agent settings keys so single-project & multi-tenant setups both work
    const agentConfig = await resolveAgentConfig(auth.user.id);
    const mapProviderId = (id: keyof typeof agentConfig.providers): VexelAiProviderId =>
      id === 'google' ? 'gemini' : id;

    for (const key of Object.keys(agentConfig.providers) as Array<keyof typeof agentConfig.providers>) {
      const apiKey = agentConfig.providers[key].apiKey;
      const mapped = mapProviderId(key);
      if (apiKey && !credentials.some((c) => c.provider === mapped)) {
        credentials.push({
          provider: mapped,
          apiKey,
        });
      }
    }

    const result = await mutateTailwindClasses({
      layerId: body.layerId,
      layerTag: body.layerTag,
      currentClasses: body.currentClasses,
      currentText: body.currentText,
      instruction: body.instruction,
      viewport: body.viewport,
      model: body.model,
      provider: body.provider,
      credentials,
    });

    if (workspaceCtx && supabase) {
      void supabase.rpc('increment_workspace_ai_usage', {
        p_workspace_id: workspaceCtx.workspaceId,
      });
    }

    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0]?.message || 'Invalid request' }, { status: 400 });
    }
    console.error('[POST /vexel/api/ai/inline] Error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Inline AI mutation failed' },
      { status: 500 }
    );
  }
}
