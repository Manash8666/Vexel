export type EditorMode = 'studio' | 'client';

export type SchemaFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'checkbox'
  | 'color'
  | 'url'
  | 'asset';

export interface SchemaFieldOption {
  label: string;
  value: string;
}

export interface SchemaFieldDefinition {
  key: string;
  label: string;
  type: SchemaFieldType;
  description?: string;
  placeholder?: string;
  required?: boolean;
  defaultValue?: string | number | boolean;
  options?: SchemaFieldOption[];
  min?: number;
  max?: number;
  group?: string;
}

export interface ComponentSchema {
  componentId: string;
  name: string;
  category?: string;
  lockStructureInClientMode: boolean;
  allowedTags?: string[];
  fields: SchemaFieldDefinition[];
}

export interface ClientEditableNode {
  id: string;
  label: string;
  tag: string;
  schema: ComponentSchema;
  values: Record<string, string | number | boolean>;
}

export interface LayerSchemaSeed {
  id: string;
  name?: string;
  customName?: string;
  tag?: string;
  isTextElement?: boolean;
  isHeading?: boolean;
  isImage?: boolean;
  isLink?: boolean;
  customFields?: SchemaFieldDefinition[];
}

/**
 * Derive a deterministic schema-locked Client Mode form from any VEXEL canvas layer
 * when an explicit ComponentSchema is not already attached.
 */
export function inferSchemaFromLayer(seed: LayerSchemaSeed): ComponentSchema {
  const tag = (seed.tag || 'div').toLowerCase();
  const label = seed.customName || seed.name || tag.toUpperCase();
  const fields: SchemaFieldDefinition[] = [];

  if (seed.customFields && seed.customFields.length > 0) {
    fields.push(...seed.customFields);
  }

  if (seed.isHeading || /^h[1-6]$/.test(tag) || tag === 'p' || tag === 'span' || seed.isTextElement) {
    fields.push({
      key: 'text',
      label: 'Content',
      type: tag === 'p' ? 'textarea' : 'text',
      placeholder: 'Enter copy...',
      required: true,
      group: 'Content',
    });
  }

  if (seed.isHeading || /^h[1-6]$/.test(tag)) {
    fields.push({
      key: 'headingTag',
      label: 'Semantic Heading Level',
      type: 'select',
      defaultValue: tag,
      options: [
        { label: 'H1 (Page Title)', value: 'h1' },
        { label: 'H2 (Section)', value: 'h2' },
        { label: 'H3 (Subsection)', value: 'h3' },
        { label: 'H4 (Group)', value: 'h4' },
        { label: 'H5 (Minor)', value: 'h5' },
        { label: 'H6 (Caption)', value: 'h6' },
      ],
      group: 'Semantics & SEO',
    });
  }

  if (seed.isImage || tag === 'img') {
    fields.push(
      {
        key: 'assetId',
        label: 'Media Asset',
        type: 'asset',
        required: true,
        group: 'Media',
      },
      {
        key: 'alt',
        label: 'Alt Description (WCAG)',
        type: 'text',
        placeholder: 'Describe this image for screen readers',
        required: true,
        description: 'Required for WCAG 1.1.1 compliance and image search.',
        group: 'Semantics & SEO',
      },
    );
  }

  if (seed.isLink || tag === 'a' || tag === 'button') {
    fields.push(
      {
        key: 'href',
        label: 'Destination URL',
        type: 'url',
        placeholder: 'https:// or /page-slug',
        group: 'Navigation',
      },
      {
        key: 'ariaLabel',
        label: 'Accessible Label',
        type: 'text',
        placeholder: 'Optional aria-label when using icon-only triggers',
        group: 'Semantics & SEO',
      },
    );
  }

  if (fields.length === 0) {
    fields.push({
      key: 'ariaLabel',
      label: 'Region Label',
      type: 'text',
      placeholder: 'Optional landmark label for assistive technology',
      group: 'Semantics & SEO',
    });
  }

  return {
    componentId: seed.id,
    name: label,
    category: 'Layer',
    lockStructureInClientMode: true,
    fields,
  };
}
