import type { AuditLayerNode, ClientEditableNode } from '@vexel/editor';
import { inferSchemaFromLayer } from '@vexel/editor';
import { parseTemplateFormula, type FormulaContext } from '@vexel/core';
import type { Layer } from '@/types';
import { getLayerHtmlTag, getText } from '@/lib/layer-utils';

function getLayerAltText(layer: Layer): string | undefined {
  const altVar = layer.variables?.image?.alt;
  if (altVar?.type === 'dynamic_text' && typeof altVar.data?.content === 'string') {
    return altVar.data.content;
  }
  return typeof layer.attributes?.alt === 'string' ? layer.attributes.alt : undefined;
}

function getLayerHref(layer: Layer): string | undefined {
  if (layer.variables?.link?.type === 'url') {
    return layer.variables.link.url?.data?.content;
  }
  return typeof layer.attributes?.href === 'string' ? layer.attributes.href : undefined;
}

/**
 * Convert a VEXEL canvas Layer tree into @vexel/editor WCAG/SEO audit nodes.
 */
export function layersToAuditNodes(layers: Layer[], parentName?: string): AuditLayerNode[] {
  return layers.map((layer) => {
    const tag = getLayerHtmlTag(layer, parentName);
    const customAttrs = layer.settings?.customAttributes ?? {};

    return {
      id: layer.id,
      name: layer.customName || layer.name || tag,
      tag,
      text: getText(layer),
      alt: getLayerAltText(layer),
      href: getLayerHref(layer),
      ariaLabel: typeof customAttrs['aria-label'] === 'string' ? customAttrs['aria-label'] : undefined,
      role: typeof customAttrs.role === 'string' ? customAttrs.role : undefined,
      hidden: Boolean(layer.settings?.hidden),
      tabIndex:
        typeof customAttrs.tabindex === 'string' && customAttrs.tabindex.trim() !== ''
          ? Number(customAttrs.tabindex)
          : undefined,
      children: layer.children ? layersToAuditNodes(layer.children, layer.name) : undefined,
    };
  });
}

/**
 * Adapt any VEXEL canvas Layer to a schema-locked ClientEditableNode.
 */
export function layerToClientEditableNode(
  layer: Layer | null | undefined,
  parentName?: string,
): ClientEditableNode | null {
  if (!layer) return null;
  const tag = getLayerHtmlTag(layer, parentName).toLowerCase();
  const isHeading = layer.name === 'heading' || /^h[1-6]$/.test(tag);
  const isTextElement = layer.name === 'text' || layer.name === 'richText' || tag === 'p' || tag === 'span';
  const isImage = layer.name === 'image' || tag === 'img';
  const isLink = layer.name === 'button' || layer.name === 'link' || tag === 'a' || tag === 'button';

  const schema = inferSchemaFromLayer({
    id: layer.id,
    name: layer.name,
    customName: layer.customName,
    tag,
    isHeading,
    isTextElement,
    isImage,
    isLink,
  });

  const srcVar = layer.variables?.image?.src;
  const assetValue =
    srcVar?.type === 'asset'
      ? (srcVar.data?.asset_id ?? '')
      : srcVar?.type === 'dynamic_text'
        ? (srcVar.data?.content ?? '')
        : '';

  return {
    id: layer.id,
    label: layer.customName || layer.name || tag.toUpperCase(),
    tag,
    schema,
    values: {
      text: getText(layer) ?? '',
      headingTag: tag,
      assetId: assetValue,
      alt: getLayerAltText(layer) ?? '',
      href: getLayerHref(layer) ?? '',
      ariaLabel: layer.settings?.customAttributes?.['aria-label'] ?? '',
    },
  };
}

/**
 * Convert validated Client Mode field updates back into a Partial<Layer> patch.
 */
export function applyClientFieldUpdateToLayer(
  layer: Layer,
  fieldKey: string,
  value: string | number | boolean,
): Partial<Layer> {
  const stringVal = String(value);

  if (fieldKey === 'text') {
    return {
      variables: {
        ...layer.variables,
        text: {
          type: 'dynamic_text',
          data: { content: stringVal },
        },
      },
    };
  }

  if (fieldKey === 'headingTag') {
    return {
      settings: {
        ...layer.settings,
        tag: stringVal,
      },
    };
  }

  if (fieldKey === 'alt') {
    const altVar = { type: 'dynamic_text' as const, data: { content: stringVal } };
    return {
      attributes: {
        ...layer.attributes,
        alt: stringVal,
      },
      variables: layer.variables?.image
        ? {
          ...layer.variables,
          image: {
            ...layer.variables.image,
            alt: altVar,
          },
        }
        : layer.variables,
    };
  }

  if (fieldKey === 'assetId') {
    const isUrl = /^https?:\/\//i.test(stringVal) || stringVal.startsWith('/');
    const existingAlt = layer.variables?.image?.alt ?? {
      type: 'dynamic_text' as const,
      data: { content: typeof layer.attributes?.alt === 'string' ? layer.attributes.alt : '' },
    };

    return {
      variables: {
        ...layer.variables,
        image: {
          src: isUrl
            ? { type: 'dynamic_text', data: { content: stringVal } }
            : { type: 'asset', data: { asset_id: stringVal || null } },
          alt: existingAlt,
        },
      },
    };
  }

  if (fieldKey === 'href') {
    return {
      variables: {
        ...layer.variables,
        link: {
          ...layer.variables?.link,
          type: 'url',
          url: {
            type: 'dynamic_text',
            data: { content: stringVal },
          },
        },
      },
    };
  }

  if (fieldKey === 'ariaLabel') {
    const nextCustom = { ...(layer.settings?.customAttributes ?? {}) };
    if (stringVal.trim()) {
      nextCustom['aria-label'] = stringVal.trim();
    } else {
      delete nextCustom['aria-label'];
    }
    return {
      settings: {
        ...layer.settings,
        customAttributes: nextCustom,
      },
    };
  }

  return {};
}

/**
 * Evaluate {{ ... }} reactive VEXEL Core expressions inside layer text cleanly.
 */
export function evaluateVexelTemplate(
  rawText: string | undefined,
  variables: Record<string, unknown>,
  extra?: Partial<FormulaContext>,
): string | undefined {
  if (!rawText || !rawText.includes('{{')) {
    return rawText;
  }
  return parseTemplateFormula(rawText, {
    variables,
    ...extra,
  });
}
