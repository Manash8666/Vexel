import type { ReactNode } from 'react';
import SiteDocumentLayout from '@/components/site-document-layout';
import { fetchGlobalPageSettings } from '@/lib/generate-page-metadata';
import { getSiteBaseUrl } from '@/lib/url-utils';

interface PublishedProjectLayoutProps {
  children: ReactNode;
  params: Promise<{ projectId: string }>;
}

export default async function PublishedProjectLayout({
  children,
}: PublishedProjectLayoutProps) {
  const globalSettings = await fetchGlobalPageSettings().catch(() => null);
  const baseUrl = getSiteBaseUrl({
    globalCanonicalUrl: globalSettings?.globalCanonicalUrl ?? null,
  });

  return (
    <SiteDocumentLayout
      lang="en"
      pathname="/"
      baseUrl={baseUrl}
      publishedAt={globalSettings?.publishedAt ?? null}
      globalCustomCodeHead={globalSettings?.globalCustomCodeHead ?? null}
    >
      {children}
    </SiteDocumentLayout>
  );
}
