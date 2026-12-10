'use client';

import React, { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Icon from '@/components/ui/icon';
import { CodeEditor } from '@/components/ui/code-editor';

interface ExportHtmlDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  html: string;
  reactCode?: string;
}

export default function ExportHtmlDialog({
  open,
  onOpenChange,
  html,
  reactCode,
}: ExportHtmlDialogProps) {
  const [copiedTab, setCopiedTab] = useState<'html' | 'react' | null>(null);
  const [activeTab, setActiveTab] = useState<'html' | 'react'>('html');

  const resolvedReactCode = useMemo(
    () =>
      reactCode ??
      `import type { ReactElement } from 'react';\n\nexport function VexelExport(): ReactElement {\n  return (\n    <div dangerouslySetInnerHTML={{ __html: ${JSON.stringify(html)} }} />\n  );\n}\n`,
    [html, reactCode],
  );

  const handleCopy = async () => {
    const content = activeTab === 'react' ? resolvedReactCode : html;
    await navigator.clipboard.writeText(content);
    setCopiedTab(activeTab);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  const handleDownload = () => {
    const isReact = activeTab === 'react';
    const content = isReact ? resolvedReactCode : html;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = isReact ? 'VexelSection.tsx' : 'vexel-export.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-160 gap-0">
        <DialogHeader className="pb-4">
          <DialogTitle>Export Code</DialogTitle>
          <DialogDescription className="sr-only">
            Copy or download generated HTML or React + Tailwind JSX markup
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as 'html' | 'react')}
          className="w-full"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <TabsList>
              <TabsTrigger value="html">HTML</TabsTrigger>
              <TabsTrigger value="react">React + Tailwind JSX</TabsTrigger>
            </TabsList>

            <div className="flex items-center gap-2">
              <Button
                size="sm" variant="secondary"
                onClick={handleDownload}
              >
                Download {activeTab === 'react' ? '.tsx' : '.html'}
              </Button>
              <Button size="sm" onClick={handleCopy}>
                {copiedTab === activeTab ? (
                  <>
                    <Icon name="check" className="size-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Icon name="copy" className="size-3.5" />
                    Copy
                  </>
                )}
              </Button>
            </div>
          </div>

          <TabsContent value="html" className="mt-0">
            <div className="max-h-100 overflow-hidden rounded-lg border bg-input/30">
              <CodeEditor
                value={html}
                className="max-h-100"
                readOnly
              />
            </div>
          </TabsContent>

          <TabsContent value="react" className="mt-0">
            <div className="max-h-100 overflow-hidden rounded-lg border bg-input/30">
              <CodeEditor
                value={resolvedReactCode}
                className="max-h-100"
                readOnly
              />
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
