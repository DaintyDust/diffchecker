import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MergeControls } from "@/features/Diff/components/DiffView";
import { applyMerge, buildViewItems, computeDiff, type MergeDirection } from "@/features/Diff/engine";
import { highlightTexts, type SyntaxResult } from "@/features/Diff/syntax";
import { DEFAULT_SETTINGS, parseIgnoreRules, type Settings } from "@/features/Settings/settings";
import { useLocalStorage } from "@/shared/hooks/useLocalStorage";

const CONTEXT_LINES = 3;
const REALTIME_DELAY = 250;

type Snapshot = { left: string; right: string };

type Options = {
  /** Scroll the result into view after a compare. Default `true`. */
  scrollToResult?: boolean;
};

/** All state and actions of the text compare page, shared by every UI that shows it. */
export function useTextCompare({ scrollToResult = true }: Options = {}) {
  const [left, setLeft] = useLocalStorage("dc:left", "");
  const [right, setRight] = useLocalStorage("dc:right", "");
  const [leftName, setLeftName] = useLocalStorage("dc:leftName", "");
  const [rightName, setRightName] = useLocalStorage("dc:rightName", "");
  const [storedSettings, setSettings] = useLocalStorage<Settings>("dc:settings", DEFAULT_SETTINGS);
  const settings = { ...DEFAULT_SETTINGS, ...storedSettings };

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [syntax, setSyntax] = useState<SyntaxResult | null>(null);
  const [inputOpen, setInputOpen] = useState(true);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const [activeHunk, setActiveHunk] = useState(0);
  const [mergeOpen, setMergeOpen] = useState(false);
  // Change index to keep active after a merge or undo recomputes the diff.
  const [pendingHunk, setPendingHunk] = useState<number | null>(null);
  const [mergeHistory, setMergeHistory] = useState<Snapshot[]>([]);
  const resultRef = useRef<HTMLElement>(null);
  const scrollToActive = useRef(false);

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((current) => ({ ...DEFAULT_SETTINGS, ...current, [key]: value }));

  const { ignoreWhitespace, ignoreCase, precision, ignoreRules } = settings;
  const rules = useMemo(() => parseIgnoreRules(ignoreRules), [ignoreRules]);
  const result = useMemo(() => (snapshot ? computeDiff(snapshot.left, snapshot.right, { ignoreWhitespace, ignoreCase, precision, ignorePatterns: rules.patterns }) : null), [snapshot, ignoreWhitespace, ignoreCase, precision, rules]);

  // A new diff starts with every fold closed and the navigator on the first change,
  // unless a merge asked to stay where it was.
  const [previousResult, setPreviousResult] = useState(result);
  if (previousResult !== result) {
    const hunks = result?.hunks ?? 0;
    setPreviousResult(result);
    setExpanded(new Set());
    setActiveHunk(pendingHunk === null ? 0 : Math.min(pendingHunk, Math.max(0, hunks - 1)));
    if (pendingHunk === null || hunks === 0) setMergeOpen(false);
    setPendingHunk(null);
  }

  const items = useMemo(() => (result ? buildViewItems(result.rows, settings.collapse, CONTEXT_LINES, expanded) : []), [result, settings.collapse, expanded]);

  useEffect(() => {
    let cancelled = false;
    const texts = snapshot ?? { left: "", right: "" };
    highlightTexts(texts.left, texts.right, settings.syntax, [leftName, rightName])
      .catch(() => null)
      .then((highlighted) => {
        if (!cancelled) setSyntax(highlighted);
      });
    return () => {
      cancelled = true;
    };
  }, [snapshot, settings.syntax, leftName, rightName]);

  useEffect(() => {
    if (!scrollToActive.current) return;
    scrollToActive.current = false;
    document.getElementById(`hunk-${activeHunk}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [items, activeHunk]);

  const compare = useCallback(() => {
    setSnapshot({ left, right });
    setMergeHistory([]);
    if (scrollToResult) requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [left, right, scrollToResult]);

  useEffect(() => {
    if (!settings.realtime) return;
    // Skip no-op updates so a merge (which already updated the snapshot) keeps its position.
    const timer = setTimeout(() => setSnapshot((current) => (current && current.left === left && current.right === right ? current : { left, right })), REALTIME_DELAY);
    return () => clearTimeout(timer);
  }, [settings.realtime, left, right]);

  const goToHunk = useCallback(
    (index: number) => {
      if (!result || result.hunks === 0) return;
      const next = (index + result.hunks) % result.hunks;
      setActiveHunk(next);
      document.getElementById(`hunk-${next}`)?.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    },
    [result],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mergeOpen) {
        setMergeOpen(false);
        return;
      }
      if (!event.altKey || !result) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        goToHunk(activeHunk + 1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        goToHunk(activeHunk - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goToHunk, activeHunk, result, mergeOpen]);

  const swap = () => {
    setLeft(right);
    setRight(left);
    setLeftName(rightName);
    setRightName(leftName);
    if (snapshot) setSnapshot({ left: snapshot.right, right: snapshot.left });
    setMergeHistory([]);
  };

  const applySnapshot = (next: Snapshot) => {
    setLeft(next.left);
    setRight(next.right);
    setSnapshot(next);
    setPendingHunk(activeHunk);
    scrollToActive.current = true;
  };

  const merge = (direction: MergeDirection) => {
    const range = result?.hunkRanges[activeHunk];
    if (!snapshot || !range) return;
    setMergeHistory((history) => [...history, snapshot]);
    applySnapshot(applyMerge(snapshot.left, snapshot.right, range, direction));
  };

  const undoMerge = () => {
    const previous = mergeHistory[mergeHistory.length - 1];
    if (!previous) return;
    setMergeHistory((history) => history.slice(0, -1));
    applySnapshot(previous);
    setMergeOpen(true);
  };

  const clearAll = () => {
    setLeft("");
    setRight("");
    setLeftName("");
    setRightName("");
    setSnapshot(null);
    setMergeHistory([]);
  };

  const outdated = snapshot !== null && !settings.realtime && (snapshot.left !== left || snapshot.right !== right);
  const ignoring = ignoreCase || ignoreWhitespace || rules.patterns.length > 0;
  const mergeControls: MergeControls = {
    open: mergeOpen,
    total: result?.hunks ?? 0,
    enabled: !outdated,
    onSelect: (hunk) => {
      setActiveHunk(hunk);
      setMergeOpen(true);
    },
    onNavigate: (delta) => goToHunk(activeHunk + delta),
    onMerge: merge,
    onClose: () => setMergeOpen(false),
  };

  return {
    left, setLeft, right, setRight, leftName, setLeftName, rightName, setRightName,
    settings, setSettings, update, rules, result, items, syntax, snapshot,
    inputOpen, setInputOpen, activeHunk, mergeOpen, mergeHistory, resultRef,
    setExpanded, compare, goToHunk, swap, undoMerge, clearAll, outdated, ignoring, mergeControls,
  };
}
