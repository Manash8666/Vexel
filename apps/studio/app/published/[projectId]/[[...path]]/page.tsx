import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import type { Metadata } from 'next';
import PageRenderer from '@/components/PageRenderer';
import { getAssetProxyUrl } from '@/lib/asset-utils';
import { fetchGlobalPageSettings } from '@/lib/generate-page-metadata';
import { fetchPublishedHomepage, fetchPublishedPageWithLayers } from '@/lib/published-page-data';
import { getAssetById } from '@/lib/repositories/assetRepository';
import { getSupabaseAdmin } from '@/lib/supabase-server';

interface PublishedProjectPageProps {
  params: Promise<{
    projectId: string;
    path?: string[];
  }>;
}

interface PublishedProjectRow {
  id: string;
  name: string;
  slug: string;
  workspace_id: string;
  visibility: 'private' | 'password_protected' | 'public';
  og_title: string | null;
  og_description: string | null;
  favicon_asset_id: string | null;
  og_image_asset_id: string | null;
}

async function fetchPublishedProject(projectId: string): Promise<PublishedProjectRow | null> {
  const supabase = await getSupabaseAdmin();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('projects')
    .select(
      'id, name, slug, workspace_id, visibility, og_title, og_description, favicon_asset_id, og_image_asset_id'
    )
    .eq('id', projectId)
    .eq('is_published', true)
    .single();

  if (error || !data) return null;
  return data as PublishedProjectRow;
}

export default async function PublishedProjectPage({
  params,
}: PublishedProjectPageProps) {
  const { projectId, path = [] } = await params;
  const headersList = await headers();

  const originalHost = headersList.get('x-vexel-original-host') || '';
  const slugPath = path.join('/');

  const project = await fetchPublishedProject(projectId);
  if (!project) {
    notFound();
  }

  const [pageData, globalSettings] = await Promise.all([
    slugPath ? fetchPublishedPageWithLayers(slugPath) : fetchPublishedHomepage(),
    fetchGlobalPageSettings().catch(() => null),
  ]);

  if (pageData) {
    const cssForPage = pageData.pageLayers?.generated_css || '';
    return (
      <PageRenderer
        page={pageData.page}
        layers={pageData.pageLayers?.layers || []}
        components={pageData.components || []}
        generatedCss={cssForPage}
        colorVariablesCss={globalSettings?.colorVariablesCss || undefined}
        collectionItem={pageData.collectionItem}
        collectionFields={pageData.collectionFields}
        pageCollectionSortedItemIds={pageData.pageCollectionSortedItemIds}
        pageCollectionSortedItemSlugs={pageData.pageCollectionSortedItemSlugs}
        locale={pageData.locale}
        availableLocales={pageData.availableLocales}
        translations={pageData.translations}
        gaMeasurementId={globalSettings?.gaMeasurementId}
        globalCustomCodeHead={globalSettings?.globalCustomCodeHead}
        globalCustomCodeBody={globalSettings?.globalCustomCodeBody}
        vexelBadge={globalSettings?.vexelBadge}
      />
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-3 border border-white/[0.08] bg-zinc-900/60 backdrop-blur-xl rounded-xl p-8">
        <h1 className="text-xl font-semibold tracking-tight">{project.name}</h1>
        <p className="text-sm text-zinc-400">
          {project.og_description || 'Site published on VEXEL.'}
        </p>
        <p className="text-xs font-mono text-zinc-500">
          {originalHost || `${project.slug}.vexel.app`} · /{slugPath}
        </p>
      </div>
    </main>
  );
}

export const revalidate = 60;

export async function generateMetadata({
  params,
}: PublishedProjectPageProps): Promise<Metadata> {
  const { projectId } = await params;
  const project = await fetchPublishedProject(projectId);

  if (!project) {
    return {
      title: 'Site Not Found | VEXEL',
    };
  }

  const [ogAsset, faviconAsset] = await Promise.all([
    project.og_image_asset_id ? getAssetById(project.og_image_asset_id, true).catch(() => null) : null,
    project.favicon_asset_id ? getAssetById(project.favicon_asset_id, true).catch(() => null) : null,
  ]);
  const ogImageUrl = ogAsset ? getAssetProxyUrl(ogAsset) : null;
  const faviconUrl = faviconAsset ? getAssetProxyUrl(faviconAsset) : null;

  return {
    title: project.og_title || project.name,
    description: project.og_description || 'Published with VEXEL',
    openGraph: {
      title: project.og_title || project.name,
      description: project.og_description || 'Published with VEXEL',
      ...(ogImageUrl ? { images: [ogImageUrl] } : {}),
    },
    ...(faviconUrl ? { icons: { icon: faviconUrl } } : {}),
  };
}
