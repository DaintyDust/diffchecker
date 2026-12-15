import "./TextCompare.css";
import { useState } from "react";
import Editor from "@/features/Diff/components/Editor";
import DiffView from "@/features/Diff/components/DiffView";
import { useTextCompare } from "@/features/Diff/useTextCompare";
import SettingsWidget from "@/features/Settings/SettingsWidget";
import { DEFAULT_SETTINGS } from "@/features/Settings/settings";
import { useLocalStorage } from "@/shared/hooks/useLocalStorage";
import type { DockSide } from "@/components/Widget";
import CopyButton from "@/components/CopyButton";

// Below this width the docked settings widget would cover the content, so it starts collapsed.
const WIDE_SCREEN = 1200;

function TextCompare() {
  const {
    left, setLeft, right, setRight, leftName, setLeftName, rightName, setRightName,
    settings, setSettings, update, rules, result, items, syntax, snapshot,
    inputOpen, setInputOpen, activeHunk, mergeOpen, mergeHistory, resultRef,
    setExpanded, compare, goToHunk, swap, undoMerge, clearAll, outdated, ignoring, mergeControls,
  } = useTextCompare();

  const [settingsCollapsed, setSettingsCollapsed] = useState(() => window.innerWidth < WIDE_SCREEN);
  const [savedDock, setSavedDock] = useLocalStorage<DockSide>("dc:dock", "left");
  const [dock, setDock] = useState<DockSide | null>(savedDock === "right" ? "right" : "left");


  const changeDock = (side: DockSide | null) => {
    setDock(side);
    if (side) setSavedDock(side);
  };

  return (
    <>
      <div className={`page-scroll${dock && !settingsCollapsed ? ` with-sidebar-${dock}` : ""}`}>
        <header className="page-header">
          <h1 className="page-title">
            DIFF<span className="title-accent">//</span>CHECKER
          </h1>
          <p className="page-subtitle">Compare text and code, find every difference.</p>
          <span className="badge badge-accent">TEXT COMPARE</span>
        </header>

        <main className="page-main">
          {result && (
            <section ref={resultRef} className="panel result-panel">
              <div className="panel-header">
                <div className="panel-header-left">
                  <h2 className="panel-title">Result</h2>
                  {result.identical ? (
                    <span className="badge badge-accent">IDENTICAL</span>
                  ) : (
                    <>
                      <span className="badge badge-del">
                        −{result.removals} {result.removals === 1 ? "removal" : "removals"}
                      </span>
                      <span className="badge badge-add">
                        +{result.additions} {result.additions === 1 ? "addition" : "additions"}
                      </span>
                    </>
                  )}
                  {!result.identical && !mergeOpen && <span className="muted small">Click a change to merge it</span>}
                  {outdated && (
                    <button type="button" className="badge badge-warn" onClick={compare} title="Inputs changed since this diff">
                      OUTDATED · REFRESH
                    </button>
                  )}
                </div>

                <div className="panel-header-right">
                  {!result.identical && (
                    <div className="hunk-nav" title="Alt + ↑ / ↓">
                      <button type="button" className="icon-btn" onClick={() => goToHunk(activeHunk - 1)} aria-label="Previous change">
                        ▲
                      </button>
                      <span className="hunk-count">
                        {activeHunk + 1}/{result.hunks}
                      </span>
                      <button type="button" className="icon-btn" onClick={() => goToHunk(activeHunk + 1)} aria-label="Next change">
                        ▼
                      </button>
                    </div>
                  )}
                  {mergeHistory.length > 0 && (
                    <button type="button" className="btn btn-small" onClick={undoMerge} title="Undo the last merge">
                      Undo merge
                    </button>
                  )}
                </div>
              </div>

              <div className="result-subheader">
                <div className="file-label">
                  <span className="editor-marker marker-left" />
                  <span className="file-name">{leftName || "Original"}</span>
                  <span className="file-meta">{result.leftLines} lines</span>
                  <CopyButton text={snapshot?.left ?? ""} label="Copy original text" />
                </div>
                <div className="file-label">
                  <span className="editor-marker marker-right" />
                  <span className="file-name">{rightName || "Changed"}</span>
                  <span className="file-meta">{result.rightLines} lines</span>
                  <CopyButton text={snapshot?.right ?? ""} label="Copy changed text" />
                </div>
              </div>

              {result.identical ? (
                <div className="result-empty">
                  <div className="result-empty-icon">=</div>
                  <p>
                    The two texts are identical
                    {ignoring && <span className="muted"> (with the ignore options applied)</span>}.
                  </p>
                </div>
              ) : (
                <DiffView items={items} mode={settings.mode} wrap={settings.wrap} syntax={syntax} activeHunk={activeHunk} merge={mergeControls} onExpand={(start) => setExpanded((current) => new Set(current).add(start))} />
              )}
            </section>
          )}

          <section className={`panel input-panel${inputOpen ? "" : " collapsed"}`}>
            <div className="panel-header clickable" onClick={() => setInputOpen((open) => !open)}>
              <div className="panel-header-left">
                <h2 className="panel-title">Input</h2>
                <span className="muted small">Paste, type or drop files</span>
              </div>
              <button
                type="button"
                className="widget-toggle"
                aria-label={inputOpen ? "Collapse input" : "Expand input"}
                onClick={(event) => {
                  event.stopPropagation();
                  setInputOpen((open) => !open);
                }}
              >
                {inputOpen ? "−" : "+"}
              </button>
            </div>

            {inputOpen && (
              <div className="panel-content">
                <div className="editors">
                  <Editor side="left" title="Original text" value={left} name={leftName} onChange={setLeft} onNameChange={setLeftName} onSubmit={compare} />
                  <button type="button" className="swap-btn" onClick={swap} title="Swap sides" aria-label="Swap sides">
                    ⇄
                  </button>
                  <Editor side="right" title="Changed text" value={right} name={rightName} onChange={setRight} onNameChange={setRightName} onSubmit={compare} />
                </div>

                <div className="input-footer">
                  <span className="muted small">{settings.realtime ? "Real-time editor is on — the diff updates while you type." : "Tip: drag the settings widget to either edge to snap it there."}</span>
                  <div className="actions">
                    <button type="button" className="btn" onClick={clearAll} disabled={!left && !right}>
                      Clear
                    </button>
                    <button type="button" className="btn btn-primary" onClick={compare} disabled={!left && !right}>
                      Find difference
                      <kbd>Ctrl ↵</kbd>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </main>

        <footer className="page-footer">
          <a href="https://daintydust.dev" target="_blank" rel="noreferrer">
            daintydust.dev
          </a>
          <span className="muted">·</span>
          <span className="muted">Everything runs in your browser — nothing is uploaded.</span>
        </footer>
      </div>

      <SettingsWidget settings={settings} onChange={update} onReset={() => setSettings(DEFAULT_SETTINGS)} detectedLanguage={syntax?.language ?? null} ruleErrors={rules.errors} collapsed={settingsCollapsed} onCollapsedChange={setSettingsCollapsed} dock={dock} onDockChange={changeDock} />
    </>
  );
}

export default TextCompare;
