'use client';

import React, { useMemo } from 'react';
import { toast } from 'sonner';
import {
  ClientModeEditor,
  SecurityShieldDrawer,
  WcagAnalyzerDrawer,
  auditPageAccessibilityAndSeo,
  scanLayersForSecurity,
} from '@vexel/editor';
import { useAiChatStore } from '@/stores/useAiChatStore';
import { useAgentSettingsStore } from '@/stores/useAgentSettingsStore';
import { useEditorStore } from '@/stores/useEditorStore';
import { usePagesStore } from '@/stores/usePagesStore';
import { useComponentsStore } from '@/stores/useComponentsStore';
import { findLayerById } from '@/lib/layer-utils';
import {
  applyClientFieldUpdateToLayer,
  buildAutoSanitizeLayerPatch,
  layerToClientEditableNode,
  layersToAuditNodes,
  layersToSecurityNodes,
} from '@/lib/studio-adapters';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Layer } from '@/types';
import ResizableSidebar from './ResizableSidebar';
import RightSidebar from './RightSidebar';
import AiChatPanel from './ai/AiChatPanel';

interface RightPanelProps {
  onLayerUpdate: (layerId: string, updates: Partial<Layer>) => void;
}

export default function RightPanel({ onLayerUpdate }: RightPanelProps) {
  const isAgent = useAiChatStore((state) => state.isOpen);
  const open = useAiChatStore((state) => state.open);
  const close = useAiChatStore((state) => state.close);
  const agentEnabled = useAgentSettingsStore((state) => state.status?.agentEnabled ?? true);
  const loadStatus = useAgentSettingsStore((state) => state.loadStatus);

  const editorMode = useEditorStore((state) => state.editorMode);
  const wcagDrawerOpen = useEditorStore((state) => state.wcagDrawerOpen);
  const setWcagDrawerOpen = useEditorStore((state) => state.setWcagDrawerOpen);
  const securityDrawerOpen = useEditorStore((state) => state.securityDrawerOpen);
  const setSecurityDrawerOpen = useEditorStore((state) => state.setSecurityDrawerOpen);
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId);
  const setSelectedLayerId = useEditorStore((state) => state.setSelectedLayerId);
  const currentPageId = useEditorStore((state) => state.currentPageId);
  const editingComponentId = useEditorStore((state) => state.editingComponentId);
  const editingComponentVariantId = useEditorStore((state) => state.editingComponentVariantId);
  const openFileManager = useEditorStore((state) => state.openFileManager);

  const pageLayers = usePagesStore((state) =>
    currentPageId ? state.draftsByPageId[currentPageId]?.layers ?? [] : [],
  );
  const componentDrafts = useComponentsStore((state) => state.componentDrafts);

  React.useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const activeLayers = useMemo(() => {
    if (editingComponentId) {
      const variants = componentDrafts[editingComponentId];
      if (variants) {
        const key =
          editingComponentVariantId && variants[editingComponentVariantId]
            ? editingComponentVariantId
            : Object.keys(variants)[0];
        if (key && variants[key]) {
          return variants[key];
        }
      }
    }
    return pageLayers;
  }, [componentDrafts, editingComponentId, editingComponentVariantId, pageLayers]);

  const selectedLayer = useMemo(
    () => (selectedLayerId ? findLayerById(activeLayers, selectedLayerId) : null),
    [activeLayers, selectedLayerId],
  );

  const clientNode = useMemo(
    () => layerToClientEditableNode(selectedLayer),
    [selectedLayer],
  );

  const auditReport = useMemo(() => {
    if (!wcagDrawerOpen) return null;
    return auditPageAccessibilityAndSeo(layersToAuditNodes(activeLayers));
  }, [activeLayers, wcagDrawerOpen]);

  const securityReport = useMemo(() => {
    if (!securityDrawerOpen) return null;
    return scanLayersForSecurity(layersToSecurityNodes(activeLayers));
  }, [activeLayers, securityDrawerOpen]);

  const handleModeChange = (value: string) => {
    if (value === 'agent') {
      open();
    } else {
      close();
    }
  };

  if (securityDrawerOpen && securityReport) {
    return (
      <ResizableSidebar side="right" className="h-full">
        <div className="w-full h-full border-l overflow-hidden">
          <SecurityShieldDrawer
            report={securityReport}
            onSelectNode={(nodeId) => setSelectedLayerId(nodeId)}
            onAutoFixIssue={(finding) => {
              const targetLayer = findLayerById(activeLayers, finding.nodeId);
              if (!targetLayer) {
                toast.error('Layer could not be found on active tree');
                return;
              }
              const patch = buildAutoSanitizeLayerPatch(targetLayer, finding);
              if (!patch) {
                toast.info(finding.remediation);
                return;
              }
              onLayerUpdate(finding.nodeId, patch);
              setSelectedLayerId(finding.nodeId);
              toast.success(`Sanitized: ${finding.title}`);
            }}
            onClose={() => setSecurityDrawerOpen(false)}
          />
        </div>
      </ResizableSidebar>
    );
  }

  if (wcagDrawerOpen && auditReport) {
    return (
      <ResizableSidebar side="right" className="h-full">
        <div className="w-full h-full border-l overflow-hidden">
          <WcagAnalyzerDrawer
            report={auditReport}
            onSelectNode={(nodeId) => setSelectedLayerId(nodeId)}
            onClose={() => setWcagDrawerOpen(false)}
          />
        </div>
      </ResizableSidebar>
    );
  }

  if (editorMode === 'client') {
    return (
      <ResizableSidebar side="right" className="h-full">
        <div className="w-full h-full border-l overflow-hidden">
          <ClientModeEditor
            node={clientNode}
            onFieldChange={(nodeId, fieldKey, value) => {
              const target = findLayerById(activeLayers, nodeId);
              if (!target) return;
              const patch = applyClientFieldUpdateToLayer(target, fieldKey, value);
              if (Object.keys(patch).length > 0) {
                onLayerUpdate(nodeId, patch);
              }
            }}
            onPickAsset={(nodeId, fieldKey) => {
              openFileManager(
                (asset) => {
                  const target = findLayerById(activeLayers, nodeId);
                  if (!target) return;
                  const patch = applyClientFieldUpdateToLayer(target, fieldKey, asset.id);
                  if (Object.keys(patch).length > 0) {
                    onLayerUpdate(nodeId, patch);
                  }
                },
                undefined,
                'images',
              );
            }}
          />
        </div>
      </ResizableSidebar>
    );
  }

  return (
    <ResizableSidebar side="right" className="h-full">
      <div className="w-full h-full bg-background border-l flex flex-col overflow-hidden">
        {agentEnabled && (
          <div className="px-4 pt-4 shrink-0">
            <Tabs value={isAgent ? 'agent' : 'human'} onValueChange={handleModeChange}>
              <TabsList className="w-full">
                <TabsTrigger value="human" className="flex-1">Human</TabsTrigger>
                <TabsTrigger value="agent" className="flex-1">Agent</TabsTrigger>
              </TabsList>
            </Tabs>
            <hr className="mt-4" />
          </div>
        )}

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {agentEnabled && isAgent ? (
            <AiChatPanel embedded />
          ) : (
            <RightSidebar embedded onLayerUpdate={onLayerUpdate} />
          )}
        </div>
      </div>
    </ResizableSidebar>
  );
}
