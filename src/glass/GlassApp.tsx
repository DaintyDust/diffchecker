import "@/pages/TextCompare/TextCompare.css";
import "./glass.css";
import { useState, type ReactNode, type RefObject } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDataTransferHorizontalIcon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  Copy01Icon,
  Delete02Icon,
  Download01Icon,
  EllipsisIcon,
  FileEditIcon,
  FileExportIcon,
  KeyboardIcon,
  RefreshIcon,
  Settings02Icon,
  SourceCodeIcon,
  Undo02Icon,
} from "@hugeicons/core-free-icons";
// Liquid Glass UI (https://liquidglass.onemorethink.dev): every control on this page comes from the kit.
import { GlassActionButton, GlassBadge, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupText, GlassCounter, GlassTabs } from "@/components/liquid-glass";
import { Checkbox } from "@/components/liquid-glass/controls/Checkbox";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from "@/components/liquid-glass/glass-dialog";
import { GlassDropdownMenu, GlassDropdownMenuContent, GlassDropdownMenuItem, GlassDropdownMenuSeparator, GlassDropdownMenuTrigger } from "@/components/liquid-glass/glass-dropdown-menu";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassMenu, GlassMenuCheckboxItem, GlassMenuContent, GlassMenuItem, GlassMenuSeparator, GlassMenuSub, GlassMenuSubContent, GlassMenuSubTrigger, GlassMenuTrigger } from "@/components/liquid-glass/glass-menu";
import { GlassPopover, GlassPopoverClose, GlassPopoverContent, GlassPopoverDescription, GlassPopoverTitle, GlassPopoverTrigger } from "@/components/liquid-glass/glass-popover";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";
import Editor from "@/features/Diff/components/Editor";
import DiffView, { type ViewMode } from "@/features/Diff/components/DiffView";
import { createPatch, type Precision } from "@/features/Diff/engine";
import { useTextCompare } from "@/features/Diff/useTextCompare";
import { languageLabel } from "@/features/Diff/syntax";
import { DEFAULT_SETTINGS, LANGUAGES, type Settings } from "@/features/Settings/settings";

/** The kit's controls take plain colours (no CSS variables): the page's blue. */
const BLUE = "#3b82f6";
/** The sweep's wave, from its back to its front: deep, vivid, light, pale. */
const BLUE_WAVE = ["#1e3a8a", "#2563eb", "#60a5fa", "#bfdbfe"];
/** Below this width the settings panel starts closed so it does not squeeze the editors. */
const WIDE_SCREEN = 1200;

const EXAMPLE = {
  left: 'function greet(name) {\n  console.log("Hello " + name);\n  return true;\n}\n\nconst user = "Ada";\ngreet(user);\n',
  right: 'function greet(name, greeting = "Hello") {\n  console.log(`${greeting}, ${name}!`);\n  return true;\n}\n\nconst user = "Grace";\ngreet(user, "Welcome");\n',
};

const SHORTCUTS: [string[], string][] = [
  [["Ctrl", "↵"], "Find difference"],
  [["Alt", "↑"], "Previous change"],
  [["Alt", "↓"], "Next change"],
  [["Esc"], "Close the merge bar"],
  [["Tab"], "Insert a tab in an editor"],
];

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[28px] border border-white/15 bg-blue-950/35 shadow-[0_20px_60px_-20px_rgba(2,12,48,0.8)] ${className}`}>{children}</section>;
}

function SettingsHeading({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 text-[11px] font-semibold tracking-[0.14em] text-blue-200/70 uppercase">{children}</h3>;
}

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="inline-flex gap-1">
      {keys.map((key) => (
        <kbd key={key} className="lg-kbd">
          {key}
        </kbd>
      ))}
    </span>
  );
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`, { description: `${text.split(/\r\n?|\n/).length} lines on the clipboard` });
  } catch {
    toast.error("Could not copy", { description: "The browser blocked the clipboard." });
  }
}

function download(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/x-diff" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: fileName });
  link.click();
  URL.revokeObjectURL(url);
  toast.success("Patch downloaded", { description: fileName });
}

function GlassApp() {
  const {
    left, setLeft, right, setRight, leftName, setLeftName, rightName, setRightName,
    settings, setSettings, update, rules, result, items, syntax, snapshot,
    activeHunk, mergeOpen, mergeHistory, resultRef,
    setExpanded, compare, goToHunk, swap, undoMerge, clearAll, outdated, ignoring, mergeControls,
  } = useTextCompare();

  const [settingsOpen, setSettingsOpen] = useState(() => window.innerWidth >= WIDE_SCREEN);
  const [clearOpen, setClearOpen] = useState(false);
  const [newRule, setNewRule] = useState("");
  const isDefault = (Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]).every((key) => settings[key] === DEFAULT_SETTINGS[key]);
  const empty = !left && !right;
  const ruleLines = settings.ignoreRules.split("\n").filter((line) => line.trim());

  const addRule = () => {
    const rule = newRule.trim();
    if (!rule) return;
    update("ignoreRules", [...ruleLines, rule].join("\n"));
    setNewRule("");
  };

  const removeRule = (index: number) => update("ignoreRules", ruleLines.filter((_, i) => i !== index).join("\n"));

  const clearSide = (side: "left" | "right") => {
    if (side === "left") {
      setLeft("");
      setLeftName("");
    } else {
      setRight("");
      setRightName("");
    }
  };

  const patch = () => (snapshot ? createPatch(leftName, rightName, snapshot.left, snapshot.right) : "");

  return (
    <>
      <div aria-hidden className="lg-backdrop" />

      <div className="lg-app grid h-dvh grid-rows-[auto_minmax(0,1fr)] text-white">
        {/* ---------- Top bar: name, the view switch in the middle, actions at the end ---------- */}
        <header className="flex h-16 min-w-0 items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <a href="/glass/" className="flex items-center gap-3 text-base font-semibold tracking-tight whitespace-nowrap sm:text-lg">
            <span>
              Diff<span className="text-blue-300">//</span>Checker
            </span>
            <span className="hidden sm:inline-flex">
              <GlassBadge className="bg-blue-500 text-white">Glass</GlassBadge>
            </span>
          </a>

          <div className="mx-auto">
            <GlassTabs<ViewMode>
              aria-label="Layout"
              value={settings.mode}
              onValueChange={(value) => update("mode", value)}
              highlightClassName="bg-blue-500"
              options={[
                { value: "split", label: "Split" },
                { value: "unified", label: "Unified" },
              ]}
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex">
              <GlassButton asChild tint={0.2}>
                <a href="/">Classic UI</a>
              </GlassButton>
            </span>

            <span className="hidden sm:inline-flex">
              <GlassPopover>
                <GlassPopoverTrigger aria-label="Keyboard shortcuts" className="h-10 w-10 px-0">
                  <HugeiconsIcon icon={KeyboardIcon} />
                </GlassPopoverTrigger>
                <GlassPopoverContent>
                  <GlassPopoverTitle>Keyboard shortcuts</GlassPopoverTitle>
                  <GlassPopoverDescription>Work through a diff without the mouse.</GlassPopoverDescription>
                  <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm">
                    {SHORTCUTS.map(([keys, label]) => (
                      <div key={label} className="contents">
                        <dt>
                          <Keys keys={keys} />
                        </dt>
                        <dd>{label}</dd>
                      </div>
                    ))}
                  </dl>
                  <GlassPopoverClose variant="solid">Got it</GlassPopoverClose>
                </GlassPopoverContent>
              </GlassPopover>
            </span>

            <GlassButton
              material={settingsOpen ? "tinted" : "clear"}
              tint={0.2}
              className={`w-10 !px-0 ${settingsOpen ? "bg-blue-500 text-white" : ""}`}
              icon={<HugeiconsIcon icon={Settings02Icon} />}
              aria-label={settingsOpen ? "Hide settings" : "Show settings"}
              aria-pressed={settingsOpen}
              onClick={() => setSettingsOpen((open) => !open)}
            />
          </div>
        </header>

        <main className={`grid min-h-0 grid-cols-[minmax(0,1fr)] gap-3 px-3 pb-3 sm:px-6 sm:pb-6 ${settingsOpen ? "max-lg:auto-rows-max max-lg:overflow-auto lg:grid-cols-[minmax(0,1fr)_320px]" : ""}`}>
          <div className="min-h-0 overflow-auto rounded-[28px]">
            <div className="flex flex-col gap-3">
              {/* ---------- Input ---------- */}
              <Panel className="p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div>
                      <h2 className="text-base font-semibold">Input</h2>
                      <p className="text-xs text-blue-100/60">Paste, type or drop files</p>
                    </div>
                    {settings.realtime && <GlassBadge className="bg-blue-500 text-white">Live</GlassBadge>}
                  </div>

                  <GlassMenu>
                    <GlassButtonGroup aria-label="Text" className="bg-blue-600 text-white">
                      <GlassMenuTrigger asChild>
                        <GlassButtonGroupItem aria-label="Text options">
                          <HugeiconsIcon icon={EllipsisIcon} />
                        </GlassButtonGroupItem>
                      </GlassMenuTrigger>
                    </GlassButtonGroup>
                    <GlassMenuContent align="end">
                      <GlassMenuItem
                        onSelect={() => {
                          setLeft(EXAMPLE.left);
                          setRight(EXAMPLE.right);
                          setLeftName("greet-old.js");
                          setRightName("greet-new.js");
                        }}
                      >
                        <HugeiconsIcon icon={SourceCodeIcon} />
                        Load example
                      </GlassMenuItem>
                      <GlassMenuItem onSelect={swap} disabled={empty}>
                        <HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} />
                        Swap sides
                      </GlassMenuItem>
                      <GlassMenuCheckboxItem value="realtime" checked={settings.realtime} onCheckedChange={(checked) => update("realtime", checked)}>
                        Real-time editor
                      </GlassMenuCheckboxItem>
                      <GlassMenuSeparator />
                      <GlassMenuSub>
                        <GlassMenuSubTrigger>
                          <HugeiconsIcon icon={Delete02Icon} />
                          Clear
                        </GlassMenuSubTrigger>
                        <GlassMenuSubContent>
                          <GlassMenuItem onSelect={() => clearSide("left")} disabled={!left && !leftName}>
                            Original text
                          </GlassMenuItem>
                          <GlassMenuItem onSelect={() => clearSide("right")} disabled={!right && !rightName}>
                            Changed text
                          </GlassMenuItem>
                          <GlassMenuSeparator />
                          <GlassMenuItem destructive onSelect={() => setClearOpen(true)} disabled={empty}>
                            Both sides…
                          </GlassMenuItem>
                        </GlassMenuSubContent>
                      </GlassMenuSub>
                    </GlassMenuContent>
                  </GlassMenu>
                </div>

                <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                  <Editor side="left" title="Original text" value={left} name={leftName} onChange={setLeft} onNameChange={setLeftName} onSubmit={compare} />
                  <div className="flex items-center justify-center">
                    <GlassButton material="tinted" className="w-10 bg-blue-600 !px-0 text-white" icon={<HugeiconsIcon icon={ArrowDataTransferHorizontalIcon} />} aria-label="Swap sides" title="Swap sides" onClick={swap} />
                  </div>
                  <Editor side="right" title="Changed text" value={right} name={rightName} onChange={setRight} onNameChange={setRightName} onSubmit={compare} />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                  <span className="mr-auto hidden text-xs text-blue-100/60 sm:inline">
                    <Keys keys={["Ctrl", "↵"]} /> to compare
                  </span>

                  {/* Clearing both texts cannot be undone, so it asks first. */}
                  <GlassDialog open={clearOpen} onOpenChange={setClearOpen}>
                    <GlassDialogTrigger material="tinted" className="bg-blue-900 text-white" icon={<HugeiconsIcon icon={Delete02Icon} />} iconPosition="start" disabled={empty}>
                      Clear
                    </GlassDialogTrigger>
                    <GlassDialogContent>
                      <GlassDialogTitle>Clear both texts?</GlassDialogTitle>
                      <GlassDialogDescription>The original and the changed text are removed, with their file names. This cannot be undone.</GlassDialogDescription>
                      <GlassDialogFooter>
                        <GlassDialogClose>Cancel</GlassDialogClose>
                        <GlassDialogClose variant="destructive" onClick={clearAll}>
                          Clear
                        </GlassDialogClose>
                      </GlassDialogFooter>
                    </GlassDialogContent>
                  </GlassDialog>

                  {/* The screen's one action button: on success a blue wave sweeps the page and the result appears behind it. */}
                  <GlassActionButton
                    material="tinted"
                    className="bg-blue-500 text-white"
                    disabled={empty}
                    onAction={() => undefined}
                    successLabel="Compared"
                    resetAfter={1400}
                    sweep={{ from: "center", colors: BLUE_WAVE, change: compare }}
                  >
                    Find difference
                  </GlassActionButton>
                </div>
              </Panel>

              {/* ---------- Result ---------- */}
              {result && (
                <Panel className="overflow-hidden">
                  <div ref={resultRef as RefObject<HTMLDivElement>} className="flex flex-wrap items-center gap-2 p-4">
                    <h2 className="mr-1 text-base font-semibold">Result</h2>
                    {result.identical ? (
                      <GlassBadge className="bg-blue-500 text-white">Same</GlassBadge>
                    ) : (
                      <>
                        <span className="lg-pill bg-red-500/20 text-red-100">
                          −<GlassCounter value={result.removals} /> {result.removals === 1 ? "removal" : "removals"}
                        </span>
                        <span className="lg-pill bg-emerald-500/20 text-emerald-100">
                          +<GlassCounter value={result.additions} /> {result.additions === 1 ? "addition" : "additions"}
                        </span>
                      </>
                    )}
                    {!result.identical && !mergeOpen && <span className="text-xs text-blue-100/60">Click a change to merge it</span>}

                    <div className="ml-auto flex flex-wrap items-center gap-2">
                      {outdated && (
                        <GlassButton material="tinted" className="bg-amber-400 text-blue-950" icon={<HugeiconsIcon icon={RefreshIcon} />} iconPosition="start" onClick={compare} title="Inputs changed since this diff">
                          Refresh
                        </GlassButton>
                      )}
                      {mergeHistory.length > 0 && (
                        <GlassButton material="tinted" className="bg-blue-600 text-white" icon={<HugeiconsIcon icon={Undo02Icon} />} iconPosition="start" onClick={undoMerge}>
                          Undo merge
                        </GlassButton>
                      )}
                      {!result.identical && (
                        <GlassButtonGroup aria-label="Changes" title="Alt + ↑ / ↓" className="bg-blue-600 text-white">
                          <GlassButtonGroupItem aria-label="Previous change" onClick={() => goToHunk(activeHunk - 1)}>
                            <HugeiconsIcon icon={ArrowUp01Icon} />
                          </GlassButtonGroupItem>
                          <GlassButtonGroupText className="px-2 text-sm tabular-nums">
                            {activeHunk + 1}/{result.hunks}
                          </GlassButtonGroupText>
                          <GlassButtonGroupItem aria-label="Next change" onClick={() => goToHunk(activeHunk + 1)}>
                            <HugeiconsIcon icon={ArrowDown01Icon} />
                          </GlassButtonGroupItem>
                        </GlassButtonGroup>
                      )}

                      <GlassDropdownMenu>
                        <GlassButtonGroup aria-label="Export" className="bg-blue-600 text-white">
                          <GlassDropdownMenuTrigger asChild>
                            <GlassButtonGroupItem>
                              <HugeiconsIcon icon={FileExportIcon} />
                              Export
                            </GlassButtonGroupItem>
                          </GlassDropdownMenuTrigger>
                        </GlassButtonGroup>
                        <GlassDropdownMenuContent align="end">
                          <GlassDropdownMenuItem onSelect={() => copy(snapshot?.left ?? "", "Original text")}>
                            <HugeiconsIcon icon={Copy01Icon} />
                            Copy original
                          </GlassDropdownMenuItem>
                          <GlassDropdownMenuItem onSelect={() => copy(snapshot?.right ?? "", "Changed text")}>
                            <HugeiconsIcon icon={Copy01Icon} />
                            Copy changed
                          </GlassDropdownMenuItem>
                          <GlassDropdownMenuSeparator />
                          <GlassDropdownMenuItem onSelect={() => copy(patch(), "Patch")} disabled={result.identical}>
                            <HugeiconsIcon icon={FileEditIcon} />
                            Copy as .diff
                          </GlassDropdownMenuItem>
                          <GlassDropdownMenuItem onSelect={() => download(patch(), `${(rightName || leftName || "changes").replace(/\.[^.]+$/, "")}.diff`)} disabled={result.identical}>
                            <HugeiconsIcon icon={Download01Icon} />
                            Download .diff
                          </GlassDropdownMenuItem>
                        </GlassDropdownMenuContent>
                      </GlassDropdownMenu>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 border-y border-white/10 bg-blue-950/40 sm:grid-cols-2">
                    {(["left", "right"] as const).map((side) => (
                      <div key={side} className={`flex items-center gap-2 px-4 py-2 ${side === "right" ? "sm:border-l sm:border-white/10" : ""}`}>
                        <span className={`size-2 rounded-full ${side === "left" ? "bg-red-400" : "bg-emerald-400"}`} />
                        <span className="truncate text-sm font-medium">{(side === "left" ? leftName : rightName) || (side === "left" ? "Original" : "Changed")}</span>
                        <span className="text-xs text-blue-100/60">{side === "left" ? result.leftLines : result.rightLines} lines</span>
                        <GlassButton
                          size="sm"
                          material="tinted"
                          className="ml-auto w-8 bg-blue-600 !px-0 text-white"
                          icon={<HugeiconsIcon icon={Copy01Icon} />}
                          aria-label={side === "left" ? "Copy original text" : "Copy changed text"}
                          onClick={() => copy(snapshot?.[side] ?? "", side === "left" ? "Original text" : "Changed text")}
                        />
                      </div>
                    ))}
                  </div>

                  {result.identical ? (
                    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                      <div className="grid size-14 place-items-center rounded-2xl bg-blue-500/30 font-mono text-2xl font-bold text-blue-100 ring-1 ring-blue-300/40">=</div>
                      <p className="text-sm">
                        The two texts are identical
                        {ignoring && <span className="text-blue-100/60"> (with the ignore options applied)</span>}.
                      </p>
                    </div>
                  ) : (
                    <DiffView items={items} mode={settings.mode} wrap={settings.wrap} syntax={syntax} activeHunk={activeHunk} merge={mergeControls} onExpand={(start) => setExpanded((current) => new Set(current).add(start))} />
                  )}
                </Panel>
              )}

              <footer className="flex flex-wrap items-center justify-center gap-2 py-3 text-xs text-blue-100/60">
                <a className="text-blue-200 hover:text-white" href="https://daintydust.dev" target="_blank" rel="noreferrer">
                  daintydust.dev
                </a>
                <span>·</span>
                <span>Everything runs in your browser — nothing is uploaded.</span>
              </footer>
            </div>
          </div>

          {/* ---------- Settings ---------- */}
          {settingsOpen && (
            <aside className="min-h-0 overflow-auto max-lg:order-first" aria-label="Settings">
              <Panel className="flex flex-col gap-6 p-4">
                <div>
                  <SettingsHeading>Diff precision</SettingsHeading>
                  <GlassTabs<Precision>
                    aria-label="Diff precision"
                    value={settings.precision}
                    onValueChange={(value) => update("precision", value)}
                    highlightClassName="bg-blue-500"
                    options={[
                      { value: "smart", label: "Smart" },
                      { value: "word", label: "Word" },
                      { value: "char", label: "Char" },
                    ]}
                  />
                </div>

                <div>
                  <SettingsHeading>Syntax</SettingsHeading>
                  <GlassSelect label="Syntax highlighting" className="w-full" value={settings.syntax} onValueChange={(value) => value && update("syntax", value)} options={LANGUAGES} />
                  {settings.syntax === "auto" && (
                    <p className="mt-2 text-xs text-blue-100/70">
                      Detected: <span className="font-medium text-white">{syntax?.language ? languageLabel(syntax.language, LANGUAGES) : "—"}</span>
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <SettingsHeading>View</SettingsHeading>
                  <Switch size="sm" color={BLUE} label="Hide unchanged lines" checked={settings.collapse} onChange={(value) => update("collapse", value)} />
                  <Switch size="sm" color={BLUE} label="Line wrap" description="Off: long lines scroll sideways" checked={settings.wrap} onChange={(value) => update("wrap", value)} />
                  <Switch size="sm" color={BLUE} label="Real-time editor" description="Recalculate while you type" checked={settings.realtime} onChange={(value) => update("realtime", value)} />
                </div>

                <div className="flex flex-col gap-3">
                  <SettingsHeading>Ignore</SettingsHeading>
                  <Checkbox color={BLUE} theme="dark" label="Whitespace changes" description="Indentation and trailing spaces" checked={settings.ignoreWhitespace} onChange={(value) => update("ignoreWhitespace", value)} />
                  <Checkbox color={BLUE} theme="dark" label="Case changes" checked={settings.ignoreCase} onChange={(value) => update("ignoreCase", value)} />
                </div>

                <div>
                  <SettingsHeading>Custom ignore rules</SettingsHeading>
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      addRule();
                    }}
                  >
                    <GlassInput
                      aria-label="New ignore rule"
                      material="tinted"
                      className="min-w-0 flex-1 bg-blue-900 text-white"
                      inputClassName="font-mono text-sm"
                      placeholder="text or /regex/"
                      value={newRule}
                      onValueChange={(value) => setNewRule(String(value))}
                      spellCheck={false}
                      autoComplete="off"
                    />
                    <GlassButton type="submit" material="tinted" className="w-10 shrink-0 bg-blue-600 !px-0 text-white" icon={<HugeiconsIcon icon={Add01Icon} />} aria-label="Add rule" disabled={!newRule.trim()} />
                  </form>

                  {ruleLines.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {ruleLines.map((rule, index) => (
                        <li key={`${rule}-${index}`} className="flex items-center gap-1 rounded-full bg-blue-500/25 py-1 pr-1 pl-3 font-mono text-xs ring-1 ring-blue-300/30">
                          {rule}
                          <button type="button" className="grid size-5 cursor-pointer place-items-center rounded-full hover:bg-blue-500/60" aria-label={`Remove rule ${rule}`} onClick={() => removeRule(index)}>
                            <HugeiconsIcon icon={Cancel01Icon} className="size-3" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {rules.errors.length > 0 ? (
                    <ul className="mt-2 text-xs text-red-200">
                      {rules.errors.map((error) => (
                        <li key={error}>{error}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-blue-100/60">Plain text or /regex/flags — matches are skipped.</p>
                  )}
                </div>

                <GlassDialog>
                  <GlassDialogTrigger material="tinted" className="self-start bg-blue-600 text-white" disabled={isDefault}>
                    Reset to defaults
                  </GlassDialogTrigger>
                  <GlassDialogContent>
                    <GlassDialogTitle>Reset all settings?</GlassDialogTitle>
                    <GlassDialogDescription>Layout, precision, syntax, the ignore options and your custom rules go back to their defaults. Your texts stay.</GlassDialogDescription>
                    <GlassDialogFooter>
                      <GlassDialogClose>Cancel</GlassDialogClose>
                      <GlassDialogClose variant="solid" onClick={() => setSettings(DEFAULT_SETTINGS)}>
                        Reset
                      </GlassDialogClose>
                    </GlassDialogFooter>
                  </GlassDialogContent>
                </GlassDialog>
              </Panel>
            </aside>
          )}
        </main>
      </div>

      <GlassToaster aria-label="Notifications" />
    </>
  );
}

export default GlassApp;
