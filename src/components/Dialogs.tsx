import { useEffect, useRef, useState } from "react";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { desktopDir, downloadDir } from "@tauri-apps/api/path";
import { ArrowUp, Download, Monitor, Star, Eye, EyeOff, FilePlus, FolderPlus, X } from "lucide-react";
import Modal from "./Modal";
import type { CreateOpts } from "../lib/api";
import { baseName, defaultOutputName, dirName, joinPath, stemName } from "../lib/format";
import type { Listing } from "../types";
import { resolveConflicts, type Action, type ExistingPolicy } from "../lib/conflicts";

type T = (k: string, vars?: Record<string, string | number>) => string;

export function ExtractDialog(props: {
  open: boolean;
  t: T;
  listing: Listing | null;
  selected: Set<string>;
  initialDest?: string | null;
  lastDest: string;
  onClose: () => void;
  onStart: (dest: string, overwrite: ExistingPolicy, entries: string[], newFolder: boolean) => void;
}) {
  const { open, t, listing, selected, initialDest, lastDest, onClose, onStart } = props;
  const input = useRef<HTMLInputElement>(null);
  const [desktop, setDesktop] = useState<string | null>(null);
  const [downloads, setDownloads] = useState<string | null>(null);
  const [favorite, setFavorite] = useState(() => localStorage.getItem("zf.favoriteDir") || "");
  const [folderError, setFolderError] = useState(false);
  const [dest, setDest] = useState("");
  const [newFolder, setNewFolder] = useState(false);
  const folderName = listing ? stemName(listing.info.path) : "";
  const chooseDest = (path: string, fresh = false) => {
    setDest(path);
    setNewFolder(fresh);
  };
  const [ow, setOw] = useState<ExistingPolicy>("ask");

  useEffect(() => {
    if (open && listing) {
      // Explicit Explorer commands take priority over the normal default.
      const preset = initialDest?.trim();
      if (!preset && favorite) chooseDest(joinPath(favorite, folderName), true);
      else chooseDest(preset || dirName(listing.info.path));
      setFolderError(false);
      setOw("ask");
    }
  }, [open, listing, initialDest, folderName]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setDesktop(null);
    setDownloads(null);
    // Resolve known folders for the current OS user on each open, including redirections.
    void desktopDir().then((path) => { if (active) setDesktop(path || ""); })
      .catch(() => { if (active) setDesktop(""); });
    void downloadDir().then((path) => { if (active) setDownloads(path || ""); })
      .catch(() => { if (active) setDownloads(""); });
    return () => { active = false; };
  }, [open]);

  useEffect(() => {
    if (!open || !lastDest || !listing) return;
    const recall = (event: KeyboardEvent) => {
      if (event.key !== "ArrowUp" || event.altKey || event.ctrlKey || event.shiftKey ||
          event.metaKey || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      chooseDest(lastDest);
      input.current?.focus();
    };
    window.addEventListener("keydown", recall);
    return () => window.removeEventListener("keydown", recall);
  }, [open, lastDest, listing]);

  if (!listing) return null;
  const extractTo = (path: string, fresh: boolean) => onStart(path, ow, [...selected], fresh);
  const count = selected.size > 0 ? selected.size : listing.info.entries;

  const saveFavorite = (path: string) => {
    if (path) localStorage.setItem("zf.favoriteDir", path);
    else localStorage.removeItem("zf.favoriteDir");
    setFavorite(path);
    if (path) chooseDest(joinPath(path, folderName), true);
    else if (newFolder && dest === joinPath(favorite, folderName)) {
      chooseDest(initialDest?.trim() || dirName(listing.info.path));
    }
  };

  const browse = async (key = "destFolder") => {
    setFolderError(false);
    try {
      const res = await openDialog({
        directory: true,
        defaultPath: key === "destFolder" ? dest : undefined,
        title: t(key === "favorite" ? "setFavorite" : key),
      });
      if (typeof res !== "string" || !res.trim()) return;
      if (key === "favorite") saveFavorite(res);
      else if (key === "destFolder") chooseDest(res);
      else chooseDest(joinPath(res, folderName), true);
    } catch {
      setFolderError(true);
    }
  };

  return (
    <Modal
      closeLabel={t("close")}
      open={open}
      title={t("extractTitle")}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            {t("cancel")}
          </button>
          <button className="btn btn-primary" disabled={!dest.trim()} onClick={() => extractTo(dest.trim(), newFolder)}>
            {t("start")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-500">
            <label htmlFor="extract-dest">{t("destFolder")}</label>
            <button
              className="flex items-center gap-1 text-indigo-500 hover:underline"
              style={lastDest ? undefined : { opacity: 0.55 }}
              title={lastDest || t("noLastDest")}
              disabled={!lastDest}
              aria-keyshortcuts="ArrowUp"
              onClick={() => { chooseDest(lastDest); input.current?.focus(); }}
            >
              <ArrowUp size={14} />{t("lastDest")}
            </button>
          </div>
          <div className="flex gap-2">
            <input id="extract-dest" ref={input} autoFocus className="input" value={dest} onChange={(e) => chooseDest(e.target.value)} spellCheck={false} />
            <button className="btn btn-soft shrink-0" onClick={() => void browse()}>
              {t("browse")}
            </button>
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("existingFiles")}</div>
          <div className="seg">
            {(
              [
                ["ask", t("owAsk")],
                ["rename", t("owRename")],
                ["overwrite", t("owOverwrite")],
                ["skip", t("owSkip")],
              ] as const
            ).map(([key, label]) => (
              <button key={key} className={`seg-item ${ow === key ? "seg-item-active" : ""}`} onClick={() => setOw(key)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("quickExtract")}</div>
          <div className="flex gap-2">
            {([
              ["desktop", desktop, Monitor],
              ["downloads", downloads, Download],
              ["favorite", favorite, Star],
            ] as const).map(([key, path, Icon]) => (
              <button key={key} className="btn btn-soft flex-1" disabled={path === null}
                title={path ? joinPath(path, folderName) : t(key === "favorite" ? "setFavorite" : "browse")}
                onClick={() => path ? extractTo(joinPath(path, folderName), true) : void browse(key)}>
                <Icon size={16} className="shrink-0 text-indigo-500"
                  fill={key === "favorite" && path ? "currentColor" : "none"} />
                {t(key)}{path === "" ? "…" : ""}
              </button>
            ))}
          </div>
          <div className="mt-2 truncate text-xs text-zinc-500" title={folderName}>
            {t("quickFolder")} <strong>{folderName}</strong>
          </div>
          {favorite && (
            <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
              <span className="flex-1 truncate" title={favorite}>{t("defaultDir")} · {favorite}</span>
              <button className="text-indigo-500 hover:underline" onClick={() => void browse("favorite")}>
                {t("editFavorite")}
              </button>
              <button className="text-indigo-500 hover:underline" onClick={() => saveFavorite("")}>
                {t("removeFavorite")}
              </button>
            </div>
          )}
          {folderError && <div role="alert" className="mt-2 text-xs text-zinc-400">{t("pickerError")}</div>}
          {(desktop === "" || downloads === "") && (
            <div role="status" className="mt-2 text-xs text-zinc-400">{t("missingFolder")}</div>
          )}
        </div>
        <div className="text-xs text-zinc-400">
          {selected.size ? t("onlySelection") : t("wholeArchive")} · {count} {t("itemCount", { n: count })}
        </div>
      </div>
    </Modal>
  );
}

export function ConflictDialog({ t, names, dest, singleFile, onClose, onResolve }: {
  t: T; names: string[]; dest: string; singleFile: boolean;
  onClose: () => void; onResolve: (result: ReturnType<typeof resolveConflicts>) => void;
}) {
  const answers = useRef<Action[]>([]);
  const [index, setIndex] = useState(0);
  const [all, setAll] = useState(false);
  const name = names[index];
  const file = joinPath(dest, singleFile ? baseName(name) : name);
  const decide = (action: Action) => {
    answers.current[index] = action;
    if (all || index === names.length - 1) onResolve(resolveConflicts(names, answers.current));
    else setIndex(index + 1);
  };
  return (
    <Modal open closeLabel={t("close")} title={t("conflictTitle")} onClose={onClose}
      footer={<>
        <button className="btn btn-ghost mr-auto" onClick={onClose}>{t("cancel")}</button>
        <button className="btn btn-primary" autoFocus onClick={() => decide("rename")}>{t("owRename")}</button>
        <button className="btn btn-soft" onClick={() => decide("overwrite")}>{t("owOverwrite")}</button>
        <button className="btn btn-soft" onClick={() => decide("skip")}>{t("owSkip")}</button>
      </>}>
      <div className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <span>{t("conflictQuestion")}</span>
          <span className="shrink-0 text-xs text-zinc-500">{index + 1} / {names.length}</span>
        </div>
        <div className="rounded-lg p-3 break-all" style={{ background: "var(--soft)" }}>
          <strong>{baseName(name)}</strong>
          <div className="mt-1 text-xs text-zinc-500">{file}</div>
        </div>
        <p className="text-xs text-zinc-500">{t("conflictHelp")}</p>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-indigo-600" checked={all}
            disabled={index === names.length - 1} onChange={e => setAll(e.target.checked)} />
          {t("applyRemaining")}
        </label>
      </div>
    </Modal>
  );
}

export function CreateDialog(props: {
  onError: (e: unknown) => void;
  open: boolean;
  t: T;
  initialSources?: string[];
  /** Called once the incoming sources are merged, so the parent can drop them.
   *  Without this the same paths are merged again on every reopen and old
   *  selections keep piling up in a fresh dialog. */
  onSourcesConsumed?: () => void;
  onClose: () => void;
  onStart: (output: string, sources: string[], opts: CreateOpts) => void;
}) {
  const { open, t, initialSources, onSourcesConsumed, onClose, onStart } = props;
  const [sources, setSources] = useState<string[]>([]);
  const [format, setFormat] = useState<"zip" | "7z" | "tar" | "tar.gz">("zip");
  const [level, setLevel] = useState(5);
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [split, setSplit] = useState("");
  const [output, setOutput] = useState("");

  useEffect(() => {
    if (!open) return;
    setSources([]);
    setOutput("");
    setPassword("");
    setShowPw(false);
    setSplit("");
    setFormat("zip");
    setLevel(5);
  }, [open]);

  // Sources can arrive in several waves: Explorer's multi-selection launches one
  // process per item and the Rust side forwards each argv to this window.
  useEffect(() => {
    if (!open) return;
    const init = initialSources ?? [];
    if (!init.length) return;
    setSources((prev) => [...new Set([...prev, ...init])]);
    setOutput((prev) => prev || joinPath(dirName(init[0]), defaultOutputName(init[0], "zip")));
    onSourcesConsumed?.();
  }, [open, initialSources, onSourcesConsumed]);

  const ext = format;

  const pickFiles = async () => {
    const res = await openDialog({ multiple: true, title: t("addFiles") });
    const list = typeof res === "string" ? [res] : Array.isArray(res) ? res : [];
    if (list.length) setSources((s) => [...new Set([...s, ...list])]);
  };

  const pickFolder = async () => {
    const res = await openDialog({ directory: true, title: t("addFolder") });
    if (typeof res === "string") setSources((s) => [...new Set([...s, res])]);
  };

  const pickOutput = async () => {
    const res = await saveDialog({
      defaultPath: output || defaultOutputName(sources[0], ext),
      filters: [{ name: format.toUpperCase(), extensions: [ext] }],
      title: t("output"),
    });
    if (typeof res === "string") setOutput(res);
  };

  const setFmt = (f: "zip" | "7z" | "tar" | "tar.gz") => {
    setFormat(f);
    const ne = f;
    setOutput((o) => (o ? o.replace(/\.(zip|7z|tar\.gz|tar)$/i, `.${ne}`) : o));
  };

  const canStart = sources.length > 0 && output.trim().length > 0;

  const start = () => {
    let out = output.trim();
    if (!out) return;
    if (!new RegExp(`\\.(zip|7z|tar\\.gz|tar)$`, "i").test(out)) out = `${out}.${ext}`;
    onStart(out, sources, {
      format,
      level,
      password: format === "tar.gz" ? undefined : password || undefined,
      split: format !== "tar" && format !== "tar.gz" && split ? split : undefined,
    });
  };

  return (
    <Modal
      closeLabel={t("close")}
      open={open}
      title={t("createTitle")}
      onClose={onClose}
      width={600}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            {t("cancel")}
          </button>
          <button className="btn btn-primary" disabled={!canStart} onClick={start}>
            {t("createAction")}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-500">{t("sources")}</span>
            <div className="flex gap-1.5">
              <button className="btn btn-soft h-7 px-2 text-xs" onClick={() => void pickFiles().catch(props.onError)}>
                <FilePlus size={13} />
                {t("addFiles")}
              </button>
              <button className="btn btn-soft h-7 px-2 text-xs" onClick={() => void pickFolder().catch(props.onError)}>
                <FolderPlus size={13} />
                {t("addFolder")}
              </button>
            </div>
          </div>
          <div className="max-h-32 overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            {sources.length === 0 ? (
              <div className="px-3 py-3 text-xs text-zinc-400">{t("noSources")}</div>
            ) : (
              sources.map((s) => (
                <div key={s} className="flex items-center gap-2 px-3 py-1.5 text-sm [&:not(:last-child)]:border-b [&:not(:last-child)]:border-zinc-100 dark:[&:not(:last-child)]:border-zinc-800/60">
                  <span className="min-w-0 flex-1 truncate" title={s}>
                    {baseName(s)}
                  </span>
                  <button className="btn-icon h-6 w-6" onClick={() => setSources((cur) => cur.filter((x) => x !== s))}>
                    <X size={12} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("format")}</div>
            <div className="seg">
              {(["zip", "7z", "tar", "tar.gz"] as const).map((f) => (
                <button key={f} className={`seg-item uppercase ${format === f ? "seg-item-active" : ""}`} onClick={() => setFmt(f)}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("level")}</div>
            <div className="seg">
              {(
                [
                  [1, t("lvlFast")],
                  [5, t("lvlNormal")],
                  [9, t("lvlMax")],
                ] as const
              ).map(([lv, label]) => (
                <button key={lv} className={`seg-item ${level === lv ? "seg-item-active" : ""}`} onClick={() => setLevel(lv)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("passwordOptional")}</div>
            <div className="relative">
              <input
                className="input pr-9"
                type={showPw ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                spellCheck={false}
              />
              <button
                className="absolute right-1 top-1/2 -translate-y-1/2 btn-icon h-7 w-7"
                onClick={() => setShowPw((v) => !v)}
                tabIndex={-1}
              >
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("split")}</div>
            <select className="input" value={split} onChange={(e) => setSplit(e.target.value)} disabled={format === "tar" || format === "tar.gz"}>
              <option value="">{t("splitNone")}</option>
              <option value="100m">100 MB</option>
              <option value="650m">650 MB</option>
              <option value="1g">1 GB</option>
            </select>
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-xs font-medium text-zinc-500">{t("output")}</div>
          <div className="flex gap-2">
            <input className="input" value={output} onChange={(e) => setOutput(e.target.value)} spellCheck={false} />
            <button className="btn btn-soft shrink-0" onClick={() => void pickOutput().catch(props.onError)}>
              {t("browse")}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function PasswordDialog(props: {
  retry?: boolean;
  open: boolean;
  t: T;
  onClose: () => void;
  onSubmit: (pw: string) => void;
}) {
  const { open, t, onClose, onSubmit } = props;
  const [pw, setPw] = useState("");

  useEffect(() => {
    setPw("");
  }, [open]);

  return (
    <Modal
      closeLabel={t("close")}
      open={open}
      title={t("passwordNeeded")}
      onClose={onClose}
      width={420}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            {t("cancel")}
          </button>
          <button className="btn btn-primary" disabled={!pw} onClick={() => onSubmit(pw)}>
            {t("start")}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-zinc-400">{t(props.retry ? "wrongPassword" : "passwordHint")}</p>
        <input
          className="input"
          type="password"
          autoFocus
          aria-label={t("password")}
          autoComplete="off"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && pw) onSubmit(pw);
          }}
        />
      </div>
    </Modal>
  );
}
