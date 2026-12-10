export type AuditSeverity = 'error' | 'warning' | 'info';

export interface AuditLayerNode {
  id: string;
  name?: string;
  tag: string;
  text?: string;
  alt?: string;
  href?: string;
  ariaLabel?: string;
  role?: string;
  hidden?: boolean;
  tabIndex?: number;
  children?: AuditLayerNode[];
}

export interface HeadingOutlineEntry {
  nodeId: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  tag: string;
  text: string;
  status: 'ok' | 'warning' | 'error';
  issueMessage?: string;
}

export interface AccessibilityAuditIssue {
  id: string;
  nodeId: string;
  ruleId: string;
  wcagRef: string;
  severity: AuditSeverity;
  title: string;
  detail: string;
  recommendation: string;
}

export interface PageAuditReport {
  score: number;
  headingOutline: HeadingOutlineEntry[];
  issues: AccessibilityAuditIssue[];
  errorCount: number;
  warningCount: number;
}

function parseHeadingLevel(tag: string): 1 | 2 | 3 | 4 | 5 | 6 | null {
  const match = /^h([1-6])$/i.exec(tag.trim());
  if (!match) return null;
  const num = Number(match[1]);
  if (num >= 1 && num <= 6) {
    return num as 1 | 2 | 3 | 4 | 5 | 6;
  }
  return null;
}

/**
 * Audit a VEXEL page layer tree for WCAG 2.1 accessibility and SEO heading structure.
 */
export function auditPageAccessibilityAndSeo(roots: AuditLayerNode[]): PageAuditReport {
  const issues: AccessibilityAuditIssue[] = [];
  const headingOutline: HeadingOutlineEntry[] = [];
  let hasMainLandmark = false;
  let h1Count = 0;
  let previousHeadingLevel: number | null = null;

  const walk = (nodes: AuditLayerNode[]): void => {
    for (const node of nodes) {
      if (node.hidden) {
        continue;
      }

      const tag = node.tag.toLowerCase();
      const text = (node.text ?? '').trim();
      const ariaLabel = (node.ariaLabel ?? '').trim();

      if (tag === 'main' || node.role === 'main') {
        hasMainLandmark = true;
      }

      if (typeof node.tabIndex === 'number' && node.tabIndex > 0) {
        issues.push({
          id: `${node.id}-positive-tabindex`,
          nodeId: node.id,
          ruleId: 'wcag-positive-tabindex',
          wcagRef: 'WCAG 2.4.3',
          severity: 'warning',
          title: 'Positive tabindex disrupts keyboard order',
          detail: `${node.name || tag} uses tabindex="${node.tabIndex}".`,
          recommendation: 'Replace positive tabindex values with 0 or rely on semantic DOM order.',
        });
      }

      const level = parseHeadingLevel(tag);
      if (level !== null) {
        if (level === 1) {
          h1Count += 1;
        }

        let status: HeadingOutlineEntry['status'] = 'ok';
        let issueMessage: string | undefined;

        if (!text && !ariaLabel) {
          status = 'error';
          issueMessage = `Empty <${tag}> heading`;
          issues.push({
            id: `${node.id}-empty-heading`,
            nodeId: node.id,
            ruleId: 'wcag-empty-heading',
            wcagRef: 'WCAG 2.4.6',
            severity: 'error',
            title: `Empty <${tag}> heading`,
            detail: 'Screen readers announce headings with empty text as unlabelled sections.',
            recommendation: 'Add descriptive heading text or switch this layer to a non-heading tag.',
          });
        } else if (previousHeadingLevel !== null && level > previousHeadingLevel + 1) {
          status = 'warning';
          issueMessage = `Skipped level H${previousHeadingLevel} -> H${level}`;
          issues.push({
            id: `${node.id}-heading-skip`,
            nodeId: node.id,
            ruleId: 'wcag-heading-skip',
            wcagRef: 'WCAG 1.3.1',
            severity: 'warning',
            title: `Skipped heading level (H${previousHeadingLevel} to H${level})`,
            detail: `"${text.slice(0, 48)}" jumps from <h${previousHeadingLevel}> directly to <h${level}>.`,
            recommendation: `Use <h${previousHeadingLevel + 1}> to preserve a continuous document outline.`,
          });
        } else if (level === 1 && h1Count > 1) {
          status = 'warning';
          issueMessage = 'Duplicate H1 on page';
        }

        headingOutline.push({
          nodeId: node.id,
          level,
          tag,
          text: text || ariaLabel || '(Empty heading)',
          status,
          issueMessage,
        });
        previousHeadingLevel = level;
      }

      if (tag === 'img' && node.role !== 'presentation' && node.role !== 'none') {
        if (!(node.alt ?? '').trim()) {
          issues.push({
            id: `${node.id}-missing-alt`,
            nodeId: node.id,
            ruleId: 'wcag-missing-alt',
            wcagRef: 'WCAG 1.1.1',
            severity: 'error',
            title: 'Image missing alternative text',
            detail: `${node.name || 'Image'} has no alt description.`,
            recommendation: 'Provide concise alt text in Layer Settings or mark decorative images as role="presentation".',
          });
        }
      }

      if (tag === 'a') {
        const hasChildContent = Boolean(node.children && node.children.length > 0);
        if (!text && !ariaLabel && !hasChildContent) {
          issues.push({
            id: `${node.id}-empty-link`,
            nodeId: node.id,
            ruleId: 'wcag-empty-link',
            wcagRef: 'WCAG 2.4.4',
            severity: 'error',
            title: 'Link lacks accessible name',
            detail: `${node.name || 'Link'} has no visible label or aria-label.`,
            recommendation: 'Add link text or an aria-label describing the link destination.',
          });
        }
      }

      if (tag === 'button') {
        const hasChildContent = Boolean(node.children && node.children.length > 0);
        if (!text && !ariaLabel && !hasChildContent) {
          issues.push({
            id: `${node.id}-empty-button`,
            nodeId: node.id,
            ruleId: 'wcag-empty-button',
            wcagRef: 'WCAG 4.1.2',
            severity: 'error',
            title: 'Button lacks accessible name',
            detail: `${node.name || 'Button'} has no readable text or aria-label.`,
            recommendation: 'Provide button copy or set an aria-label on icon-only buttons.',
          });
        }
      }

      if (node.children && node.children.length > 0) {
        walk(node.children);
      }
    }
  };

  walk(roots);

  if (roots.length > 0 && h1Count === 0) {
    issues.unshift({
      id: 'page-missing-h1',
      nodeId: roots[0].id,
      ruleId: 'seo-missing-h1',
      wcagRef: 'SEO / WCAG 2.4.6',
      severity: 'error',
      title: 'Missing primary H1 heading',
      detail: 'No visible <h1> was detected on this page.',
      recommendation: 'Promote your hero title to an <h1> so assistive tech and crawlers identify the page topic.',
    });
  } else if (h1Count > 1) {
    const secondH1 = headingOutline.find((h, idx) => h.level === 1 && idx > 0);
    issues.unshift({
      id: 'page-multiple-h1',
      nodeId: secondH1?.nodeId ?? roots[0]?.id ?? 'root',
      ruleId: 'seo-multiple-h1',
      wcagRef: 'SEO',
      severity: 'warning',
      title: `Multiple H1 headings detected (${h1Count})`,
      detail: 'Pages should typically contain a single primary <h1> and use <h2>–<h6> for subsections.',
      recommendation: 'Demote secondary <h1> elements to <h2>.',
    });
  }

  if (roots.length > 0 && !hasMainLandmark) {
    issues.push({
      id: 'page-missing-main',
      nodeId: roots[0].id,
      ruleId: 'wcag-missing-main',
      wcagRef: 'WCAG 1.3.1',
      severity: 'warning',
      title: 'Missing <main> landmark',
      detail: 'No element on the page uses <main> or role="main".',
      recommendation: 'Set your primary content wrapper tag to <main> for skip-navigation compatibility.',
    });
  }

  const errorCount = issues.filter((item) => item.severity === 'error').length;
  const warningCount = issues.filter((item) => item.severity === 'warning').length;
  const rawScore = 100 - errorCount * 16 - warningCount * 6;
  const score = Math.max(0, Math.min(100, rawScore));

  return {
    score,
    headingOutline,
    issues,
    errorCount,
    warningCount,
  };
}
