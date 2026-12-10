-- VEXEL Multi-Tenant Schema: Workspaces
-- This migration creates the core workspace tables for multi-tenancy

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================================================
-- WORKSPACES TABLE
-- ============================================================================
-- The root organizational unit. Each workspace is a separate tenant.

CREATE TYPE workspace_plan AS ENUM ('free', 'pro', 'agency');

CREATE TABLE workspaces (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    plan workspace_plan NOT NULL DEFAULT 'free',
    custom_domain TEXT UNIQUE,
    custom_domain_verified BOOLEAN DEFAULT FALSE,
    
    -- Plan limits
    max_projects INTEGER NOT NULL DEFAULT 1,
    max_editors INTEGER NOT NULL DEFAULT 1,
    max_cms_items INTEGER NOT NULL DEFAULT 100,
    
    -- Billing
    stripe_customer_id TEXT UNIQUE,
    stripe_subscription_id TEXT,
    razorpay_customer_id TEXT UNIQUE,
    razorpay_subscription_id TEXT,
    billing_email TEXT,
    
    -- AI usage tracking
    ai_provider TEXT DEFAULT 'gemini', -- gemini, ollama, openrouter, byok
    ai_monthly_requests INTEGER DEFAULT 0,
    ai_monthly_limit INTEGER DEFAULT 1000,
    ai_reset_date TIMESTAMP WITH TIME ZONE DEFAULT (DATE_TRUNC('month', NOW()) + INTERVAL '1 month'),
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Search optimization
    search_vector TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', COALESCE(name, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(slug, '')), 'B')
    ) STORED
);

-- Indexes
CREATE INDEX workspaces_slug_idx ON workspaces(slug);
CREATE INDEX workspaces_custom_domain_idx ON workspaces(custom_domain) WHERE custom_domain IS NOT NULL;
CREATE INDEX workspaces_plan_idx ON workspaces(plan);
CREATE INDEX workspaces_search_idx ON workspaces USING GIN(search_vector);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_workspaces_updated_at
    BEFORE UPDATE ON workspaces
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- WORKSPACE MEMBERS TABLE
-- ============================================================================
-- User membership and role assignments within workspaces

CREATE TYPE workspace_role AS ENUM ('owner', 'admin', 'designer', 'client');

CREATE TABLE workspace_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role workspace_role NOT NULL DEFAULT 'designer',
    
    -- Metadata
    invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(workspace_id, user_id)
);

-- Indexes
CREATE INDEX workspace_members_workspace_id_idx ON workspace_members(workspace_id);
CREATE INDEX workspace_members_user_id_idx ON workspace_members(user_id);
CREATE INDEX workspace_members_role_idx ON workspace_members(role);

-- ============================================================================
-- WORKSPACE INVITATIONS TABLE
-- ============================================================================
-- Pending invitations to join workspaces

CREATE TABLE workspace_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    role workspace_role NOT NULL DEFAULT 'designer',
    token TEXT NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
    
    -- Metadata
    invited_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '7 days'),
    
    UNIQUE(workspace_id, email)
);

-- Indexes
CREATE INDEX workspace_invitations_workspace_id_idx ON workspace_invitations(workspace_id);
CREATE INDEX workspace_invitations_token_idx ON workspace_invitations(token);
CREATE INDEX workspace_invitations_expires_at_idx ON workspace_invitations(expires_at);

-- Auto-cleanup expired invitations (cron job or trigger)
CREATE OR REPLACE FUNCTION cleanup_expired_invitations()
RETURNS void AS $$
BEGIN
    DELETE FROM workspace_invitations WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_invitations ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES: WORKSPACES
-- ============================================================================

-- Users can view workspaces they are members of
CREATE POLICY "Users can view their workspaces"
    ON workspaces FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspaces.id
            AND workspace_members.user_id = auth.uid()
        )
    );

-- Only owners can create workspaces (handled by application logic)
CREATE POLICY "Authenticated users can create workspaces"
    ON workspaces FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- Only owners and admins can update workspaces
CREATE POLICY "Owners and admins can update workspaces"
    ON workspaces FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspaces.id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    );

-- Only owners can delete workspaces
CREATE POLICY "Only owners can delete workspaces"
    ON workspaces FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspaces.id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role = 'owner'
        )
    );

-- ============================================================================
-- RLS POLICIES: WORKSPACE MEMBERS
-- ============================================================================

-- Users can view members of workspaces they belong to
CREATE POLICY "Users can view workspace members"
    ON workspace_members FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members AS wm
            WHERE wm.workspace_id = workspace_members.workspace_id
            AND wm.user_id = auth.uid()
        )
    );

-- Only owners and admins can invite members
CREATE POLICY "Owners and admins can add members"
    ON workspace_members FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM workspace_members AS wm
            WHERE wm.workspace_id = workspace_members.workspace_id
            AND wm.user_id = auth.uid()
            AND wm.role IN ('owner', 'admin')
        )
    );

-- Only owners and admins can update member roles
CREATE POLICY "Owners and admins can update members"
    ON workspace_members FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members AS wm
            WHERE wm.workspace_id = workspace_members.workspace_id
            AND wm.user_id = auth.uid()
            AND wm.role IN ('owner', 'admin')
        )
    );

-- Only owners and admins can remove members (except owners can't remove themselves)
CREATE POLICY "Owners and admins can remove members"
    ON workspace_members FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members AS wm
            WHERE wm.workspace_id = workspace_members.workspace_id
            AND wm.user_id = auth.uid()
            AND wm.role IN ('owner', 'admin')
        )
        AND NOT (workspace_members.role = 'owner' AND workspace_members.user_id = auth.uid())
    );

-- ============================================================================
-- RLS POLICIES: WORKSPACE INVITATIONS
-- ============================================================================

-- Users can view invitations for workspaces they can manage
CREATE POLICY "Members can view workspace invitations"
    ON workspace_invitations FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspace_invitations.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    );

-- Only owners and admins can create invitations
CREATE POLICY "Owners and admins can create invitations"
    ON workspace_invitations FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspace_invitations.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    );

-- Only owners and admins can delete invitations
CREATE POLICY "Owners and admins can delete invitations"
    ON workspace_invitations FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = workspace_invitations.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    );

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to check if user has specific role in workspace
CREATE OR REPLACE FUNCTION user_has_workspace_role(
    p_workspace_id UUID,
    p_user_id UUID,
    p_role workspace_role
)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM workspace_members
        WHERE workspace_id = p_workspace_id
        AND user_id = p_user_id
        AND role = p_role
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get user's role in workspace
CREATE OR REPLACE FUNCTION get_user_workspace_role(
    p_workspace_id UUID,
    p_user_id UUID
)
RETURNS workspace_role AS $$
DECLARE
    v_role workspace_role;
BEGIN
    SELECT role INTO v_role
    FROM workspace_members
    WHERE workspace_id = p_workspace_id
    AND user_id = p_user_id;
    
    RETURN v_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if workspace is within plan limits
CREATE OR REPLACE FUNCTION check_workspace_limits(p_workspace_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_workspace RECORD;
    v_project_count INTEGER;
    v_editor_count INTEGER;
    v_result JSONB;
BEGIN
    SELECT * INTO v_workspace FROM workspaces WHERE id = p_workspace_id;
    
    -- Project counting is redefined in 00002_create_projects.sql once the projects table exists
    IF to_regclass('public.projects') IS NOT NULL THEN
        EXECUTE 'SELECT COUNT(*) FROM public.projects WHERE workspace_id = $1'
            INTO v_project_count
            USING p_workspace_id;
    ELSE
        v_project_count := 0;
    END IF;
    
    -- Count editors and admins
    v_editor_count := (
        SELECT COUNT(*)
        FROM workspace_members
        WHERE workspace_id = p_workspace_id
        AND role IN ('owner', 'admin', 'designer')
    );
    
    v_result := jsonb_build_object(
        'projects', jsonb_build_object(
            'current', v_project_count,
            'limit', v_workspace.max_projects,
            'exceeded', v_project_count >= v_workspace.max_projects
        ),
        'editors', jsonb_build_object(
            'current', v_editor_count,
            'limit', v_workspace.max_editors,
            'exceeded', v_editor_count >= v_workspace.max_editors
        )
    );
    
    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE workspaces IS 'Multi-tenant workspace (organization) table';
COMMENT ON TABLE workspace_members IS 'User membership and roles within workspaces';
COMMENT ON TABLE workspace_invitations IS 'Pending invitations to join workspaces';
COMMENT ON COLUMN workspaces.slug IS 'URL-safe workspace identifier (e.g., my-company)';
COMMENT ON COLUMN workspaces.plan IS 'Subscription plan: free, pro, or agency';
COMMENT ON COLUMN workspaces.custom_domain IS 'Custom domain for published sites (e.g., www.example.com)';
COMMENT ON COLUMN workspaces.ai_provider IS 'AI provider: gemini (default), ollama, openrouter, or byok (bring your own key)';
