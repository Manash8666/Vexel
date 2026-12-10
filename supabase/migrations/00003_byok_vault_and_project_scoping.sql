-- VEXEL Multi-Tenant Schema: BYOK Vault, Domain Verification & Project Scoping
-- Adds encrypted per-workspace AI provider keys, DNS TXT domain verification,
-- reactive project state schemas, and optional project_id scoping on Studio tables.

-- ============================================================================
-- WORKSPACE & PROJECT DOMAIN VERIFICATION FIELDS
-- ============================================================================

ALTER TABLE workspaces
    ADD COLUMN IF NOT EXISTS custom_domain_verification_token TEXT;

ALTER TABLE projects
    ADD COLUMN IF NOT EXISTS custom_domain_verification_token TEXT;

-- ============================================================================
-- ENCRYPTED BYOK AI KEY VAULT
-- ============================================================================

CREATE TABLE IF NOT EXISTS workspace_ai_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (
        provider IN ('gemini', 'ollama', 'openrouter', 'groq', 'together', 'anthropic', 'openai', 'xai')
    ),
    encrypted_key TEXT NOT NULL,
    key_hint TEXT,
    endpoint_url TEXT,
    default_model TEXT,
    is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE (workspace_id, provider)
);

CREATE INDEX IF NOT EXISTS workspace_ai_keys_workspace_id_idx
    ON workspace_ai_keys(workspace_id);

DROP TRIGGER IF EXISTS update_workspace_ai_keys_updated_at ON workspace_ai_keys;
CREATE TRIGGER update_workspace_ai_keys_updated_at
    BEFORE UPDATE ON workspace_ai_keys
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE workspace_ai_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workspace owners and admins can manage AI keys" ON workspace_ai_keys;
CREATE POLICY "Workspace owners and admins can manage AI keys"
    ON workspace_ai_keys FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspace_ai_keys.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspace_ai_keys.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    );

-- ============================================================================
-- ATOMIC AI MONTHLY QUOTA INCREMENT
-- ============================================================================

CREATE OR REPLACE FUNCTION increment_workspace_ai_usage(p_workspace_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_workspace RECORD;
BEGIN
    SELECT * INTO v_workspace FROM workspaces WHERE id = p_workspace_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Workspace not found: %', p_workspace_id;
    END IF;

    IF v_workspace.ai_reset_date IS NOT NULL AND NOW() >= v_workspace.ai_reset_date THEN
        UPDATE workspaces
        SET ai_monthly_requests = 1,
            ai_reset_date = DATE_TRUNC('month', NOW()) + INTERVAL '1 month'
        WHERE id = p_workspace_id
        RETURNING * INTO v_workspace;
    ELSE
        IF v_workspace.ai_monthly_limit <> -1
           AND v_workspace.ai_monthly_requests >= v_workspace.ai_monthly_limit THEN
            RAISE EXCEPTION 'Monthly AI request limit exceeded (% / %)',
                v_workspace.ai_monthly_requests, v_workspace.ai_monthly_limit;
        END IF;

        UPDATE workspaces
        SET ai_monthly_requests = COALESCE(ai_monthly_requests, 0) + 1
        WHERE id = p_workspace_id
        RETURNING * INTO v_workspace;
    END IF;

    RETURN jsonb_build_object(
        'requests', v_workspace.ai_monthly_requests,
        'limit', v_workspace.ai_monthly_limit,
        'reset_date', v_workspace.ai_reset_date
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- MULTI-TENANT PROJECT SCOPING FOR STUDIO CONTENT TABLES
-- ============================================================================
-- Safely attaches nullable project_id (for backward compatibility with
-- single-project setups) and supporting indexes when Studio tables exist.

DO $$
DECLARE
    v_table TEXT;
    v_tables TEXT[] := ARRAY[
        'page_folders',
        'pages',
        'page_layers',
        'assets',
        'asset_folders',
        'settings',
        'layer_styles',
        'components',
        'collections',
        'collection_fields',
        'collection_items',
        'collection_item_values',
        'locales',
        'translations',
        'api_keys',
        'versions',
        'form_submissions',
        'webhooks',
        'collection_imports',
        'app_settings',
        'fonts',
        'mcp_tokens',
        'color_variables',
        'global_variables',
        'ai_chats'
    ];
BEGIN
    FOREACH v_table IN ARRAY v_tables LOOP
        IF to_regclass('public.' || v_table) IS NOT NULL THEN
            EXECUTE format(
                'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE',
                v_table
            );
            EXECUTE format(
                'CREATE INDEX IF NOT EXISTS %I ON public.%I(project_id) WHERE project_id IS NOT NULL',
                'idx_' || v_table || '_project_id',
                v_table
            );
        END IF;
    END LOOP;
END $$;

COMMENT ON TABLE workspace_ai_keys IS 'Encrypted per-workspace BYOK API keys and custom endpoint configs';
COMMENT ON FUNCTION increment_workspace_ai_usage(UUID) IS 'Resets monthly AI counter if due, enforces quota, and increments usage atomically';
