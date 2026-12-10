'use client';

import VexelBuilder from '../components/VexelBuilderMain';

/**
 * Base route for collections view
 * URL: /vexel/collections
 *
 * This route renders the same VexelBuilder component.
 * Shows all collections or empty state when no collections exist.
 */
export default function CollectionsRoute() {
  return <VexelBuilder />;
}
