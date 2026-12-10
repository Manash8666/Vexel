-- VEXEL Multi-Tenant Schema: Projects
-- Projects are scoped to workspaces and contain pages, assets, collections, etc.

-- ============================================================================
-- PROJECTS TABLE
-- ============================================================================

CREATE TYPE project_visibility AS ENUM ('private', 'password_protected', 'public');

CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    
    -- Project info
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    visibility project_visibility NOT NULL DEFAULT 'private',
    password_hash TEXT, -- For password_protected visibility
    
    -- Publishing
    is_published BOOLEAN DEFAULT FALSE,
    published_at TIMESTAMP WITH TIME ZONE,
    publish_domain TEXT, -- Auto-generated: {project-slug}.vexel.app
    custom_domain TEXT,
    custom_domain_verified BOOLEAN DEFAULT FALSE,
    
    -- Favicon and social sharing
    favicon_asset_id UUID,
    og_image_asset_id UUID,
    og_title TEXT,
    og_description TEXT,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    -- Search optimization
    search_vector TSVECTOR GENERATED ALWAYS AS (
        setweight(to_tsvector('english', COALESCE(name, '')), 'A') ||
        setweight(to_tsvector('english', COALESCE(slug, '')), 'B') ||
        setweight(to_tsvector('english', COALESCE(description, '')), 'C')
    ) STORED,
    
    UNIQUE(workspace_id, slug)
);

-- Indexes
CREATE INDEX projects_workspace_id_idx ON projects(workspace_id);
CREATE INDEX projects_slug_idx ON projects(workspace_id, slug);
CREATE INDEX projects_publish_domain_idx ON projects(publish_domain) WHERE publish_domain IS NOT NULL;
CREATE INDEX projects_custom_domain_idx ON projects(custom_domain) WHERE custom_domain IS NOT NULL;
CREATE INDEX projects_is_published_idx ON projects(is_published) WHERE is_published = TRUE;
CREATE INDEX projects_search_idx ON projects USING GIN(search_vector);

-- Trigger for updated_at
CREATE TRIGGER update_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- PROJECT SNAPSHOTS TABLE
-- ============================================================================
-- Version history for projects (rollback capability)

CREATE TABLE project_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    
    -- Snapshot data
    name TEXT NOT NULL,
    description TEXT,
    snapshot_data JSONB NOT NULL, -- Full project state
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Indexes
CREATE INDEX project_snapshots_project_id_idx ON project_snapshots(project_id);
CREATE INDEX project_snapshots_created_at_idx ON project_snapshots(project_id, created_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_snapshots ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES: PROJECTS
-- ============================================================================

-- Users can view projects in their workspaces
CREATE POLICY "Users can view workspace projects"
    ON projects FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = projects.workspace_id
            AND workspace_members.user_id = auth.uid()
        )
    );

-- Only workspace members with designer role or above can create projects
CREATE POLICY "Designers can create projects"
    ON projects FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = projects.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin', 'designer')
        )
    );

-- Designers and above can update projects
CREATE POLICY "Designers can update projects"
    ON projects FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = projects.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin', 'designer')
        )
    );

-- Only owners and admins can delete projects
CREATE POLICY "Owners and admins can delete projects"
    ON projects FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM workspace_members
            WHERE workspace_members.workspace_id = projects.workspace_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    );

-- ============================================================================
-- RLS POLICIES: PROJECT SNAPSHOTS
-- ============================================================================

-- Users can view snapshots of projects they can access
CREATE POLICY "Users can view project snapshots"
    ON project_snapshots FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM projects
            JOIN workspace_members ON workspace_members.workspace_id = projects.workspace_id
            WHERE projects.id = project_snapshots.project_id
            AND workspace_members.user_id = auth.uid()
        )
    );

-- Designers can create snapshots
CREATE POLICY "Designers can create snapshots"
    ON project_snapshots FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM projects
            JOIN workspace_members ON workspace_members.workspace_id = projects.workspace_id
            WHERE projects.id = project_snapshots.project_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin', 'designer')
        )
    );

-- Only owners and admins can delete snapshots
CREATE POLICY "Owners and admins can delete snapshots"
    ON project_snapshots FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM projects
            JOIN workspace_members ON workspace_members.workspace_id = projects.workspace_id
            WHERE projects.id = project_snapshots.project_id
            AND workspace_members.user_id = auth.uid()
            AND workspace_members.role IN ('owner', 'admin')
        )
    );

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to auto-generate publish domain on project creation
CREATE OR REPLACE FUNCTION generate_publish_domain()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.publish_domain IS NULL THEN
        NEW.publish_domain := NEW.slug || '.vexel.app';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_publish_domain
    BEFORE INSERT ON projects
    FOR EACH ROW
    EXECUTE FUNCTION generate_publish_domain();

-- Function to check workspace project limits before insert
CREATE OR REPLACE FUNCTION check_project_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_workspace RECORD;
    v_project_count INTEGER;
BEGIN
    SELECT * INTO v_workspace FROM workspaces WHERE id = NEW.workspace_id;
    
    v_project_count := (
        SELECT COUNT(*)
        FROM projects
        WHERE workspace_id = NEW.workspace_id
    );
    
    IF v_workspace.max_projects <> -1 AND v_project_count >= v_workspace.max_projects THEN
        RAISE EXCEPTION 'Project limit exceeded for workspace. Current: %, Limit: %',
            v_project_count, v_workspace.max_projects;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_project_limit
    BEFORE INSERT ON projects
    FOR EACH ROW
    EXECUTE FUNCTION check_project_limit();

-- Function to automatically create first workspace when user signs up
CREATE OR REPLACE FUNCTION create_default_workspace()
RETURNS TRIGGER AS $$
DECLARE
    v_workspace_id UUID;
BEGIN
    -- Create default workspace
    INSERT INTO workspaces (name, slug, created_by)
    VALUES (
        COALESCE(NEW.raw_user_meta_data->>'name', 'My Workspace'),
        'workspace-' || substring(NEW.id::text, 1, 8),
        NEW.id
    )
    RETURNING id INTO v_workspace_id;
    
    -- Add user as owner
    INSERT INTO workspace_members (workspace_id, user_id, role)
    VALUES (v_workspace_id, NEW.id, 'owner');
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create default workspace on user signup
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION create_default_workspace();

-- ============================================================================
-- HELPER VIEWS
-- ============================================================================

-- View for project counts per workspace
CREATE OR REPLACE VIEW workspace_project_counts AS
SELECT
    w.id AS workspace_id,
    w.name AS workspace_name,
    w.plan,
    w.max_projects,
    COUNT(p.id) AS project_count,
    (COUNT(p.id) >= w.max_projects) AS limit_reached
FROM workspaces w
LEFT JOIN projects p ON p.workspace_id = w.id
GROUP BY w.id, w.name, w.plan, w.max_projects;

-- Function to check workspace limits (updated once projects table exists)
CREATE OR REPLACE FUNCTION check_workspace_limits(p_workspace_id UUID)
RETURNS JSONB AS $$
DECLARE
    v_workspace RECORD;
    v_project_count INTEGER;
    v_editor_count INTEGER;
    v_result JSONB;
BEGIN
    SELECT * INTO v_workspace FROM workspaces WHERE id = p_workspace_id;

    v_project_count := (
        SELECT COUNT(*)
        FROM projects
        WHERE workspace_id = p_workspace_id
    );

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
            'exceeded', v_workspace.max_projects <> -1 AND v_project_count >= v_workspace.max_projects
        ),
        'editors', jsonb_build_object(
            'current', v_editor_count,
            'limit', v_workspace.max_editors,
            'exceeded', v_workspace.max_editors <> -1 AND v_editor_count >= v_workspace.max_editors
        )
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- View for published projects (public access via security-definer view without sensitive columns)
CREATE OR REPLACE VIEW published_projects AS
SELECT
    p.id,
    p.workspace_id,
    p.name,
    p.slug,
    p.is_published,
    p.publish_domain,
    p.custom_domain,
    p.custom_domain_verified,
    p.visibility,
    p.published_at,
    p.og_title,
    p.og_description,
    p.favicon_asset_id,
    p.og_image_asset_id,
    w.name AS workspace_name
FROM projects p
JOIN workspaces w ON w.id = p.workspace_id
WHERE p.is_published = TRUE;

GRANT SELECT ON published_projects TO anon, authenticated;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE projects IS 'Projects within workspaces, containing pages, assets, and collections';
COMMENT ON TABLE project_snapshots IS 'Version history snapshots for rollback capability';
COMMENT ON COLUMN projects.publish_domain IS 'Auto-generated subdomain: {slug}.vexel.app';
COMMENT ON COLUMN projects.visibility IS 'Access control: private (workspace only), password_protected, or public';
COMMENT ON FUNCTION create_default_workspace() IS 'Automatically creates a default workspace when a user signs up';
