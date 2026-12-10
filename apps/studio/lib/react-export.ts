import type { Layer } from '@/types';
import { getClassesString, getLayerHtmlTag, getText } from '@/lib/layer-utils';

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

function escapeAttr(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
}

function escapeJsxText(value: string): string {
  return value
    .replace(/\{/g, "{'{'}")
    .replace(/\}/g, "{'}'}")
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveImageSrc(layer: Layer, assetUrlMap: Record<string, string>): string | undefined {
  const srcVar = layer.variables?.image?.src;
  if (srcVar?.type === 'asset' && srcVar.data?.asset_id) {
    return assetUrlMap[srcVar.data.asset_id] ?? srcVar.data.asset_id;
  }
  if (srcVar?.type === 'dynamic_text' && srcVar.data?.content) {
    return srcVar.data.content;
  }
  const attrSrc = layer.attributes?.src;
  return typeof attrSrc === 'string' && attrSrc ? attrSrc : undefined;
}

function resolveImageAlt(layer: Layer): string {
  const altVar = layer.variables?.image?.alt;
  if (altVar?.type === 'dynamic_text' && altVar.data?.content) {
    return altVar.data.content;
  }
  return typeof layer.attributes?.alt === 'string' ? layer.attributes.alt : '';
}

function resolveLinkHref(layer: Layer): string | undefined {
  const link = layer.variables?.link;
  if (link?.type === 'url' && link.url?.data?.content) {
    return link.url.data.content;
  }
  const attrHref = layer.attributes?.href;
  return typeof attrHref === 'string' && attrHref ? attrHref : undefined;
}

function serializeLayerToJsx(
  layer: Layer,
  assetUrlMap: Record<string, string>,
  depth: number,
  parentName?: string,
): string {
  if (layer.settings?.hidden) {
    return '';
  }

  const indent = '  '.repeat(depth);
  const tag = getLayerHtmlTag(layer, parentName);
  const props: string[] = [];

  const classString = getClassesString(layer).trim();
  if (classString) {
    props.push(`className="${escapeAttr(classString)}"`);
  }

  if (layer.settings?.id) {
    props.push(`id="${escapeAttr(layer.settings.id)}"`);
  }

  if (tag === 'img') {
    const src = resolveImageSrc(layer, assetUrlMap);
    if (src) props.push(`src="${escapeAttr(src)}"`);
    props.push(`alt="${escapeAttr(resolveImageAlt(layer))}"`);
  }

  if (tag === 'a') {
    const href = resolveLinkHref(layer);
    if (href) props.push(`href="${escapeAttr(href)}"`);
    if (layer.variables?.link?.target === '_blank') {
      props.push('target="_blank"');
      props.push('rel="noopener noreferrer"');
    }
  }

  if (layer.settings?.customAttributes) {
    for (const [key, val] of Object.entries(layer.settings.customAttributes)) {
      if (!key || typeof val !== 'string') continue;
      if (key === 'class' || key === 'id') continue;
      props.push(`${key}="${escapeAttr(val)}"`);
    }
  }

  const propStr = props.length > 0 ? ` ${props.join(' ')}` : '';
  if (VOID_TAGS.has(tag)) {
    return `${indent}<${tag}${propStr} />`;
  }

  const childLines = (layer.children ?? [])
    .map((child) => serializeLayerToJsx(child, assetUrlMap, depth + 1, layer.name))
    .filter(Boolean);

  const text = getText(layer);

  if (childLines.length === 0 && !text) {
    return `${indent}<${tag}${propStr} />`;
  }

  if (childLines.length === 0 && text) {
    return `${indent}<${tag}${propStr}>${escapeJsxText(text)}</${tag}>`;
  }

  const bodyLines = text ? [`${'  '.repeat(depth + 1)}${escapeJsxText(text)}`, ...childLines] : childLines;
  return `${indent}<${tag}${propStr}>\n${bodyLines.join('\n')}\n${indent}</${tag}>`;
}

/**
 * Generate a clean, standalone React + Tailwind TSX component from VEXEL canvas layers.
 */
export function layersToReactComponent(
  layersInput: Layer | Layer[],
  assetUrlMap: Record<string, string> = {},
  componentName = 'VexelSection',
): string {
  const list = Array.isArray(layersInput) ? layersInput : [layersInput];
  const validName = componentName.replace(/[^a-zA-Z0-9_]/g, '') || 'VexelSection';
  const serialized = list
    .map((layer) => serializeLayerToJsx(layer, assetUrlMap, 3))
    .filter(Boolean);

  const rootBody =
    serialized.length === 0
      ? '      <div />'
      : serialized.length === 1
        ? serialized[0]
        : `      <>\n${serialized.join('\n')}\n      </>`;

  return `import type { ReactElement } from 'react';\n\nexport function ${validName}(): ReactElement {\n  return (\n${rootBody}\n  );\n}\n`;
}
