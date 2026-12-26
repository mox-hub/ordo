/**
 * useWorkflowViews —— 工作流列表页已保存视图状态钩子（批 13 aui 化）。
 *
 * 来源：@mox-hub/patterns toolbar-row 的 useToolbarViews 逐字移植（与批 7 use-issue-views /
 * 批 9 use-execution-views / 批 11 use-release-views / 批 13 use-team-views 同源多胞胎，
 * 2026-12-26 affectui screens 化：页面不再消费 semantic/toolbar-row，钩子随页面收编进
 * 模块；持久化键格式 `toolbar-views:<key>` 与旧件完全一致——既有用户已存视图无缝延续）。
 * 契约：views/activeViewId/selectView/updateActiveSnapshot/createView/updateView/
 * deleteView/isDirty/saveCurrentToActive 与旧 API 同名同义。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OViewEntry } from '@/components/aui/o-issue-views';

const storageKeyOf = (key: string) => `toolbar-views:${key}`;

function loadViews(key: string, defaults: OViewEntry[]): OViewEntry[] {
  try {
    const raw = localStorage.getItem(storageKeyOf(key));
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    return parsed as OViewEntry[];
  } catch {
    return defaults;
  }
}

export function useWorkflowViews({
  key,
  defaults,
  onApply,
}: {
  key: string;
  defaults: OViewEntry[];
  onApply?: (snapshot: Record<string, unknown> | undefined) => void;
}) {
  const [initialState] = useState(() => {
    const loaded = loadViews(key, defaults);
    return { views: loaded, activeViewId: loaded[0]?.id ?? '' };
  });
  const [views, setViews] = useState(initialState.views);
  const [activeViewId, setActiveViewId] = useState(initialState.activeViewId);
  const [isDirty, setIsDirty] = useState(false);
  const onApplyRef = useRef(onApply);
  const viewsRef = useRef(views);
  const activeIdRef = useRef(activeViewId);
  const snapshotRef = useRef(initialState.views[0]?.snapshot);
  const [loadedKey, setLoadedKey] = useState(key);
  if (loadedKey !== key) {
    setLoadedKey(key);
    const reloaded = loadViews(key, defaults);
    setViews(reloaded);
    setActiveViewId(reloaded[0]?.id ?? '');
    setIsDirty(false);
  }
  useEffect(() => {
    onApplyRef.current = onApply;
    viewsRef.current = views;
    activeIdRef.current = activeViewId;
    const activeSnapshot = views.find((v) => v.id === activeViewId)?.snapshot;
    if (activeSnapshot !== undefined) snapshotRef.current = activeSnapshot;
  });
  useEffect(() => {
    try {
      localStorage.setItem(storageKeyOf(key), JSON.stringify(views));
    } catch {
      /* 忽略持久化失败（隐私模式等），内存态照常工作 */
    }
  }, [key, views]);
  const selectView = useCallback((id: string) => {
    const target = viewsRef.current.find((v) => v.id === id);
    if (!target || id === activeIdRef.current) return;
    snapshotRef.current = target.snapshot;
    setActiveViewId(id);
    setIsDirty(false);
    onApplyRef.current?.(target.snapshot);
  }, []);
  const updateActiveSnapshot = useCallback((snapshot: Record<string, unknown>) => {
    snapshotRef.current = snapshot;
    setViews((prev) => {
      let changed = false;
      const next = prev.map((v) => {
        if (v.id !== activeIdRef.current) return v;
        if (JSON.stringify(v.snapshot) === JSON.stringify(snapshot)) return v;
        changed = true;
        return { ...v, snapshot };
      });
      return changed ? next : prev;
    });
  }, []);
  const createView = useCallback((name: string, icon?: string) => {
    const id = `view-${Date.now().toString(36)}`;
    const snapshot = snapshotRef.current ?? {};
    setViews((prev) => [...prev, { id, name: name.trim() || 'View', icon: icon ?? 'star', snapshot }]);
    setActiveViewId(id);
    setIsDirty(false);
  }, []);
  const updateView = useCallback((id: string, patch: { name?: string; icon?: string }) => {
    setViews((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }, []);
  const deleteView = useCallback((id: string) => {
    const current = viewsRef.current;
    const target = current.find((v) => v.id === id);
    if (!target || target.builtIn || current.length <= 1) return;
    const next = current.filter((v) => v.id !== id);
    setViews(next);
    if (id === activeIdRef.current) {
      const fallback = next[0];
      snapshotRef.current = fallback.snapshot;
      setActiveViewId(fallback.id);
      setIsDirty(false);
      onApplyRef.current?.(fallback.snapshot);
    }
  }, []);
  const saveCurrentToActive = useCallback(() => {
    if (snapshotRef.current) {
      updateActiveSnapshot(snapshotRef.current);
      setIsDirty(false);
    }
  }, [updateActiveSnapshot]);
  return {
    views,
    activeViewId,
    selectView,
    updateActiveSnapshot,
    createView,
    updateView,
    deleteView,
    isDirty,
    saveCurrentToActive,
  };
}
