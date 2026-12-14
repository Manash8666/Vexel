import type { Component, Layer, LayerStyle, Locale, Page, PageFolder, PageLayers, Setting } from '@/types';

export const SANDBOX_STORAGE_KEY = 'vexel_sandbox_mode';
export const SANDBOX_PAGE_HOME_ID = 'sandbox-page-home';
export const SANDBOX_PAGE_LANDING_ID = 'sandbox-page-landing';

const NOW = '2026-01-01T00:00:00.000Z';

function buildHomeLayers(): Layer[] {
  return [
    {
      id: 'sandbox-home-body',
      name: 'body',
      customName: 'Body',
      open: true,
      classes: 'min-h-screen bg-[#070709] text-zinc-100 antialiased selection:bg-sky-500/30',
      children: [
        {
          id: 'sandbox-home-header',
          name: 'section',
          customName: 'Navigation Header',
          settings: { tag: 'header' },
          open: true,
          classes: 'w-full border-b border-white/10 bg-zinc-950/80 backdrop-blur-md',
          children: [
            {
              id: 'sandbox-home-nav',
              name: 'div',
              customName: 'Navbar Inner',
              settings: { tag: 'nav', customAttributes: { 'aria-label': 'Primary' } },
              open: true,
              classes: 'mx-auto flex max-w-6xl items-center justify-between px-6 py-4',
              children: [
                {
                  id: 'sandbox-home-brand',
                  name: 'text',
                  customName: 'Brand Wordmark',
                  settings: { tag: 'span' },
                  classes: 'font-mono text-sm font-semibold tracking-widest text-white',
                  variables: {
                    text: { type: 'dynamic_text', data: { content: 'VEXEL // STUDIO' } },
                  },
                },
                {
                  id: 'sandbox-home-nav-cta',
                  name: 'button',
                  customName: 'Nav CTA',
                  settings: { tag: 'a' },
                  classes: 'inline-flex items-center rounded-lg bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200',
                  variables: {
                    text: { type: 'dynamic_text', data: { content: 'Deploy Site' } },
                    link: {
                      type: 'url',
                      url: { type: 'dynamic_text', data: { content: '#features' } },
                    },
                  },
                },
              ],
            },
          ],
        },
        {
          id: 'sandbox-home-hero',
          name: 'section',
          customName: 'Hero Section',
          settings: { tag: 'section' },
          open: true,
          classes: 'mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-24',
          children: [
            {
              id: 'sandbox-home-badge',
              name: 'text',
              customName: 'Hero Eyebrow',
              settings: { tag: 'span' },
              classes: 'inline-flex items-center rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 font-mono text-xs text-sky-300',
              variables: {
                text: { type: 'dynamic_text', data: { content: 'SANDBOX CANVAS · PRODUCTION READY' } },
              },
            },
            {
              id: 'sandbox-home-h1',
              name: 'heading',
              customName: 'Hero Headline',
              settings: { tag: 'h1' },
              classes: 'max-w-3xl text-5xl font-semibold tracking-tight text-white leading-[1.08]',
              variables: {
                text: { type: 'dynamic_text', data: { content: 'Build reactive web apps visually with production TypeScript precision.' } },
              },
            },
            {
              id: 'sandbox-home-sub',
              name: 'text',
              customName: 'Hero Subtitle',
              settings: { tag: 'p' },
              classes: 'max-w-2xl text-base leading-relaxed text-zinc-400',
              variables: {
                text: { type: 'dynamic_text', data: { content: 'Edit any layer directly on the canvas, bind reactive formulas, verify WCAG contrast, and inspect zero-day surface checks before publishing.' } },
              },
            },
            {
              id: 'sandbox-home-actions',
              name: 'div',
              customName: 'Hero Actions',
              open: true,
              classes: 'flex flex-wrap items-center gap-3 pt-2',
              children: [
                {
                  id: 'sandbox-home-primary-btn',
                  name: 'button',
                  customName: 'Primary CTA',
                  settings: { tag: 'a' },
                  classes: 'inline-flex items-center rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-sky-400',
                  variables: {
                    text: { type: 'dynamic_text', data: { content: 'Explore Components' } },
                    link: {
                      type: 'url',
                      url: { type: 'dynamic_text', data: { content: '#features' } },
                    },
                  },
                },
                {
                  id: 'sandbox-home-secondary-btn',
                  name: 'button',
                  customName: 'Secondary CTA',
                  settings: { tag: 'a' },
                  classes: 'inline-flex items-center rounded-lg border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10',
                  variables: {
                    text: { type: 'dynamic_text', data: { content: 'Read Documentation' } },
                    link: {
                      type: 'url',
                      url: { type: 'dynamic_text', data: { content: 'https://github.com/Manash8666/Vexel' } },
                      target: '_blank',
                      rel: 'noopener noreferrer',
                    },
                  },
                },
              ],
            },
          ],
        },
        {
          id: 'sandbox-home-features',
          name: 'section',
          customName: 'Capabilities Grid',
          settings: { tag: 'section', id: 'features' },
          open: true,
          classes: 'mx-auto max-w-6xl px-6 pb-24',
          children: [
            {
              id: 'sandbox-home-grid',
              name: 'div',
              customName: '3-Column Grid',
              open: true,
              classes: 'grid grid-cols-1 gap-4 md:grid-cols-3',
              children: [
                {
                  id: 'sandbox-card-1',
                  name: 'div',
                  customName: 'Feature Card 1',
                  classes: 'rounded-xl border border-white/10 bg-zinc-900/60 p-6',
                  children: [
                    {
                      id: 'sandbox-card-1-h2',
                      name: 'heading',
                      customName: 'Card 1 Heading',
                      settings: { tag: 'h2' },
                      classes: 'text-base font-semibold text-white',
                      variables: {
                        text: { type: 'dynamic_text', data: { content: 'Reactive Expression Engine' } },
                      },
                    },
                    {
                      id: 'sandbox-card-1-p',
                      name: 'text',
                      customName: 'Card 1 Copy',
                      settings: { tag: 'p' },
                      classes: 'mt-2 text-sm leading-relaxed text-zinc-400',
                      variables: {
                        text: { type: 'dynamic_text', data: { content: 'Safe AST formula evaluation without dynamic eval() execution, binding CMS fields and page variables live.' } },
                      },
                    },
                  ],
                },
                {
                  id: 'sandbox-card-2',
                  name: 'div',
                  customName: 'Feature Card 2',
                  classes: 'rounded-xl border border-white/10 bg-zinc-900/60 p-6',
                  children: [
                    {
                      id: 'sandbox-card-2-h2',
                      name: 'heading',
                      customName: 'Card 2 Heading',
                      settings: { tag: 'h2' },
                      classes: 'text-base font-semibold text-white',
                      variables: {
                        text: { type: 'dynamic_text', data: { content: 'SelfDB + Supabase Backends' } },
                      },
                    },
                    {
                      id: 'sandbox-card-2-p',
                      name: 'text',
                      customName: 'Card 2 Copy',
                      settings: { tag: 'p' },
                      classes: 'mt-2 text-sm leading-relaxed text-zinc-400',
                      variables: {
                        text: { type: 'dynamic_text', data: { content: 'Run locally with open-source SelfDB Docker Compose or deploy to managed Supabase Postgres in one setup step.' } },
                      },
                    },
                  ],
                },
                {
                  id: 'sandbox-card-3',
                  name: 'div',
                  customName: 'Feature Card 3',
                  classes: 'rounded-xl border border-white/10 bg-zinc-900/60 p-6',
                  children: [
                    {
                      id: 'sandbox-card-3-h2',
                      name: 'heading',
                      customName: 'Card 3 Heading',
                      settings: { tag: 'h2' },
                      classes: 'text-base font-semibold text-white',
                      variables: {
                        text: { type: 'dynamic_text', data: { content: 'Zero-Day Edge Shield' } },
                      },
                    },
                    {
                      id: 'sandbox-card-3-p',
                      name: 'text',
                      customName: 'Card 3 Copy',
                      settings: { tag: 'p' },
                      classes: 'mt-2 text-sm leading-relaxed text-zinc-400',
                      variables: {
                        text: { type: 'dynamic_text', data: { content: 'Real-time layer XSS sanitization, prototype-pollution scanning, and edge proxy WAF shielding every request.' } },
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: 'sandbox-home-footer',
          name: 'section',
          customName: 'Footer',
          settings: { tag: 'footer' },
          classes: 'border-t border-white/10 py-8 text-center text-xs text-zinc-500',
          children: [
            {
              id: 'sandbox-home-footer-text',
              name: 'text',
              customName: 'Footer Label',
              settings: { tag: 'p' },
              classes: 'font-mono text-zinc-500',
              variables: {
                text: { type: 'dynamic_text', data: { content: 'VEXEL Visual Platform · Sandbox Mode (Changes remain in memory until DB is connected)' } },
              },
            },
          ],
        },
      ],
    },
  ];
}

function buildLandingLayers(): Layer[] {
  return [
    {
      id: 'sandbox-landing-body',
      name: 'body',
      customName: 'Body',
      open: true,
      classes: 'min-h-screen bg-[#070709] text-zinc-100 px-6 py-20',
      children: [
        {
          id: 'sandbox-landing-wrap',
          name: 'section',
          customName: 'Launchpad Section',
          settings: { tag: 'section' },
          open: true,
          classes: 'mx-auto max-w-4xl rounded-2xl border border-white/10 bg-zinc-900/50 p-10',
          children: [
            {
              id: 'sandbox-landing-h1',
              name: 'heading',
              customName: 'Page Title',
              settings: { tag: 'h1' },
              classes: 'text-3xl font-semibold text-white',
              variables: {
                text: { type: 'dynamic_text', data: { content: 'Product Release Changelog' } },
              },
            },
            {
              id: 'sandbox-landing-p',
              name: 'text',
              customName: 'Summary Copy',
              settings: { tag: 'p' },
              classes: 'mt-3 text-sm leading-relaxed text-zinc-400',
              variables: {
                text: { type: 'dynamic_text', data: { content: 'Use the left Layers panel to switch pages, drag elements from + Add, or open Zero-Day Shield in the top bar.' } },
              },
            },
          ],
        },
      ],
    },
  ];
}

export interface SandboxInitialData {
  pages: Page[];
  drafts: PageLayers[];
  folders: PageFolder[];
  components: Component[];
  styles: LayerStyle[];
  locales: Locale[];
  settings: Setting[];
}

export function createSandboxInitialData(): SandboxInitialData {
  const pages: Page[] = [
    {
      id: SANDBOX_PAGE_HOME_ID,
      slug: '',
      name: 'Home',
      page_folder_id: null,
      order: 0,
      depth: 0,
      is_index: true,
      is_dynamic: false,
      error_page: null,
      settings: {
        seo: {
          image: null,
          title: 'VEXEL — Sandbox Home',
          description: 'Interactive sandbox canvas in VEXEL Visual Studio.',
          noindex: false,
        },
      },
      is_published: false,
      is_publishable: true,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null,
    },
    {
      id: SANDBOX_PAGE_LANDING_ID,
      slug: 'changelog',
      name: 'Changelog',
      page_folder_id: null,
      order: 1,
      depth: 0,
      is_index: false,
      is_dynamic: false,
      error_page: null,
      settings: {},
      is_published: false,
      is_publishable: true,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null,
    },
  ];

  const drafts: PageLayers[] = [
    {
      id: 'sandbox-layers-home',
      page_id: SANDBOX_PAGE_HOME_ID,
      layers: buildHomeLayers(),
      is_published: false,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null,
    },
    {
      id: 'sandbox-layers-landing',
      page_id: SANDBOX_PAGE_LANDING_ID,
      layers: buildLandingLayers(),
      is_published: false,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null,
    },
  ];

  const locales: Locale[] = [
    {
      id: 'sandbox-locale-en',
      code: 'en',
      label: 'English',
      is_default: true,
      is_published: true,
      created_at: NOW,
      updated_at: NOW,
      deleted_at: null,
    },
  ];

  const settings: Setting[] = [
    {
      id: 'sandbox-setting-site-name',
      key: 'site_name',
      value: 'VEXEL Sandbox Studio',
      created_at: NOW,
      updated_at: NOW,
    },
    {
      id: 'sandbox-setting-draft-css',
      key: 'draft_css',
      value: '/* VEXEL Sandbox Canvas CSS */',
      created_at: NOW,
      updated_at: NOW,
    },
  ];

  return {
    pages,
    drafts,
    folders: [],
    components: [],
    styles: [],
    locales,
    settings,
  };
}
