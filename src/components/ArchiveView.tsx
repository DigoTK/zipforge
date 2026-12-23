import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  FileArchive,
  FlaskConical,
  Folder,
  FolderInput,
  Lock,
  Search,
} from "lucide-react";
import type { Listing } from "../types";
import { indexArchive, type Directory } from "../lib/archiveTree";
import { baseName, fmtBytes, fmtDate } from "../lib/format";
import { fileVisual } from "../lib/fileicons";
import { useArchiveDrag } from "./useArchiveDrag";

/** Fixed row height (px) so the virtual window never has to measure the DOM. */
const ROW_H = 33;
/** Rows rendered above/below the viewport to keep fast scrolling smooth. */
const OVERSCAN = 8;

type SortKey = "name" | "size" | "modified";

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export default function ArchiveView(props: {
  t: (k: string, vars?: Record<string, string | number>) => string;
  lang: string;
  listing: Listing;
  selected: Set<string>;
  onToggle: (name: string) => void;
  onSetSelection: (names: string[]) => void;
  onExtract: () => void;
  onDropSelection: (names: string[]) => void;
  onTest: () => void;
  busy: boolean;
}) {
  const { t, lang, listing, selected, onToggle, onSetSelection, onExtract, onTest, busy } = props;
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(600);

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  const tree = useMemo(() => indexArchive(listing.entries), [listing]);
  const [location, setLocation] = useState<Directory | null>(null);
  const [showFolders, setShowFolders] = useState(true);
  useLayoutEffect(() => {
    setLocation(null);
    setShowFolders(true);
    setQuery("");
  }, [listing]);
  const current = location ?? tree.initial;
  const searching = !!query.trim();
  const expanded = showFolders || !current.files.length;
  const crumbs: Directory[] = [];
  for (let folder: Directory | undefined = current; folder; folder = folder.parent) crumbs.push(folder);
  crumbs.reverse();

  const navigate = (folder: Directory) => {
    setLocation(folder);
    setQuery("");
    setShowFolders(true);
    onSetSelection([]);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const arr = q
      ? listing.entries.filter((e) => e.name.toLowerCase().includes(q))
      : expanded
        ? [...Array.from(current.folders.values(), (folder) => folder.entry), ...current.files]
        : [...current.files];
    const label = (e: (typeof arr)[number]) => q ? e.name : e.isDir ? tree.folders.get(e.name)?.label ?? e.name : baseName(e.name);
    return arr.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      let c = 0;
      if (sort.key === "size") c = a.size - b.size;
      else if (sort.key === "modified") c = a.modified.localeCompare(b.modified);
      else c = collator.compare(label(a), label(b));
      return c * sort.dir;
    });
  }, [listing, query, sort, current, expanded, tree]);

  const total = filtered.length;
  const { overlay, onPointerDown, onClickCapture } = useArchiveDrag(
    filtered, ROW_H, selected, busy, onSetSelection, props.onDropSelection,
  );

  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const measure = () => setViewH(el.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Reset the scroll position when the content changes underneath us.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTop = 0;
    setScrollTop(0);
  }, [listing, query, sort, current, expanded]);

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const max = Math.max(0, total * ROW_H - el.clientHeight);
    if (el.scrollTop > max) {
      el.scrollTop = max;
      setScrollTop(max);
    }
  }, [total]);

  const onScroll = () => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      setScrollTop(bodyRef.current?.scrollTop ?? 0);
    });
  };

  const start = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const end = Math.min(total, Math.ceil((scrollTop + viewH) / ROW_H) + OVERSCAN);
  const visible = useMemo(() => filtered.slice(start, end), [filtered, start, end]);

  // O(1) lookups instead of scanning every entry on each selection change.
  const sizeByName = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of listing.entries) if (!e.isDir) m.set(e.name, e.size);
    return m;
  }, [listing]);

  const selectedTotal = useMemo(() => {
    if ([...selected].some((name) => tree.folders.has(name))) return null;
    let sum = 0;
    for (const n of selected) sum += sizeByName.get(n) ?? 0;
    return sum;
  }, [selected, sizeByName, tree]);

  const allChecked = useMemo(
    () => total > 0 && filtered.every((e) => selected.has(e.name)),
    [filtered, total, selected],
  );

  const clickSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));
  };

  const selectAll = useCallback(() => {
    onSetSelection([...selected, ...filtered.filter(e => !selected.has(e.name)).map(e => e.name)]);
  }, [filtered, selected, onSetSelection]);

  useEffect(() => {
    if (busy) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || !event.ctrlKey || event.altKey ||
          event.shiftKey || event.metaKey || event.key.toLowerCase() !== "a") return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable ||
          target.closest('input:not([type="checkbox"]), textarea, select, [role="textbox"]'))) return;
      if (document.querySelector('[aria-modal="true"], :popover-open')) return;
      event.preventDefault();
      if (!event.repeat && total && !allChecked) selectAll();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, total, allChecked, selectAll]);

  const toggleAll = () => {
    if (allChecked) {
      const shownSet = new Set(filtered.map((e) => e.name));
      onSetSelection([...selected].filter((n) => !shownSet.has(n)));
    } else {
      selectAll();
    }
  };

  const sortIcon = (key: SortKey) =>
    sort.key === key ? (
      sort.dir === 1 ? (
        <ArrowUp size={11} className="text-indigo-500" />
      ) : (
        <ArrowDown size={11} className="text-indigo-500" />
      )
    ) : null;

  const info = listing.info;
  const padTop = start * ROW_H;
  const padBottom = Math.max(0, (total - end) * ROW_H);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="card flex h-14 shrink-0 items-center gap-3 px-4">
        <FileArchive size={18} className="shrink-0 text-indigo-500" />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium">{info.name}</span>
            <span className="badge">{info.format}</span>
            {info.encrypted && <Lock size={12} className="shrink-0 text-amber-500" />}
          </div>
          <div className="text-xs text-zinc-400">
            {fmtBytes(info.physicalSize, lang)} · {total} {t("items", { n: total })}

          </div>
        </div>
        <div className="flex-1" />
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            className="input w-52 pl-8"
            placeholder={t("searchPlaceholder")}
            value={query}
            onChange={(e) => { setQuery(e.target.value); onSetSelection([]); }}
          />
        </div>
        <button className="btn btn-soft" disabled={busy} onClick={onTest}>
          <FlaskConical size={15} />
          {t("test")}
        </button>
        <button className="btn btn-primary" disabled={busy} onClick={onExtract}>
          <FolderInput size={15} />
          {t("extract")}
        </button>
      </div>

      {(tree.root.folders.size > 0 || searching) && (
        <nav className="mt-2 flex shrink-0 items-center gap-2 text-xs" style={{ minHeight: 32 }}>
          {searching ? (
            <>
              <span className="text-zinc-400">{t("searchAll")}</span>
              <button className="text-indigo-500 hover:underline" onClick={() => navigate(current)}>
                {t("back")}
              </button>
            </>
          ) : (
            <>
              <button className="btn-icon shrink-0" title={t("up")} aria-label={t("up")}
                disabled={!current.parent} onClick={() => current.parent && navigate(current.parent)}>
                <ArrowUp size={15} />
              </button>
              <div className="flex min-w-0 flex-1 items-center gap-2 overflow-auto">
                {crumbs.map((folder, i) => (
                  <span key={i} className="flex shrink-0 items-center gap-2">
                    {i > 0 && <span className="text-zinc-400">/</span>}
                    {folder === current
                      ? <strong>{folder.label || t("root")}</strong>
                      : <button className="text-indigo-500 hover:underline" onClick={() => navigate(folder)}>
                          {folder.label || t("root")}
                        </button>}
                  </span>
                ))}
              </div>
              {current.folders.size > 0 && current.files.length > 0 && (
                <button className="btn btn-soft h-7 shrink-0 px-2 text-xs" aria-expanded={expanded}
                  onClick={() => { setShowFolders(!expanded); onSetSelection([]); }}>
                  <Folder size={14} className="text-amber-400" />
                  {expanded ? t("hideFolders") : t("folders")} ({current.folders.size})
                </button>
              )}
            </>
          )}
        </nav>
      )}

      <div ref={bodyRef} onScroll={onScroll} onPointerDown={onPointerDown} onClickCapture={onClickCapture}
        className="archive-list card mt-3 min-h-0 flex-1 overflow-auto">
        <table className="table-fixed border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="text-left text-xs text-zinc-500">
              <th className="w-8 py-2 text-center">
                <input
                  type="checkbox"
                  className="accent-indigo-600"
                  checked={allChecked}
                  onChange={toggleAll}
                  title={t("selectAll") + " (Ctrl+A)"}
                  aria-keyshortcuts="Control+A"
                />
              </th>
              <th className="px-2 py-2">
                <button className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100" onClick={() => clickSort("name")}>
                  {t("colName")}
                  {sortIcon("name")}
                </button>
              </th>
              <th className="w-24 px-2 py-2 text-right">
                <button className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100" onClick={() => clickSort("size")}>
                  {t("colSize")}
                  {sortIcon("size")}
                </button>
              </th>
              <th className="w-28 px-2 py-2 text-right">{t("colPacked")}</th>
              <th className="w-36 px-2 py-2">
                <button className="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-100" onClick={() => clickSort("modified")}>
                  {t("colModified")}
                  {sortIcon("modified")}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {padTop > 0 && (
              <tr aria-hidden style={{ height: padTop }}>
                <td colSpan={5} style={{ padding: 0, border: 0 }} />
              </tr>
            )}
            {visible.map((e) => {
              const { Icon, cls } = fileVisual(e.name, e.isDir);
              const folder = e.isDir ? tree.folders.get(e.name) : undefined;
              const label = searching ? e.name : folder?.label ?? baseName(e.name);
              const isSel = selected.has(e.name);
              return (
                <tr
                  key={e.name}
                  data-entry={e.name}
                  onClick={() => folder ? navigate(folder) : onToggle(e.name)}
                  style={{ height: ROW_H }}
                  className={isSel ? "selected-row" : undefined}
                >
                  <td className="py-1.5 text-center">
                    <input type="checkbox" className="accent-indigo-600" checked={isSel} onClick={(ev) => ev.stopPropagation()} onChange={() => onToggle(e.name)} aria-label={label} />
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon size={15} className={`shrink-0 ${cls}`} />
                      <span className="truncate" title={e.name}>
                        {folder ? <button className="text-indigo-500 hover:underline">{label}</button> : label}
                      </span>
                      {e.encrypted && <Lock size={11} className="shrink-0 text-amber-500" />}
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums">
                    {e.isDir ? "" : fmtBytes(e.size, lang)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-zinc-400">
                    {e.isDir || !e.packedSize ? "" : fmtBytes(e.packedSize, lang)}
                  </td>
                  <td className="px-2 py-1.5 text-xs text-zinc-400">{fmtDate(e.modified, lang)}</td>
                </tr>
              );
            })}
            {total === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-zinc-400">
                  {searching ? t("noMatch") : t("noEntries")}
                </td>
              </tr>
            )}
            {padBottom > 0 && (
              <tr aria-hidden style={{ height: padBottom }}>
                <td colSpan={5} style={{ padding: 0, border: 0 }} />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {overlay?.kind === "selection" && (
        <div className="selection-box" style={{ left: overlay.left, top: overlay.top,
          width: overlay.width, height: overlay.height }} />
      )}
      {overlay?.kind === "copy" && (
        <div className="drag-badge" style={{ left: overlay.left, top: overlay.top }}>
          <FolderInput size={15} /> {t("dragCopy")} ({overlay.count})
        </div>
      )}

      <div className="mt-2 flex h-7 shrink-0 items-center gap-2 text-xs text-zinc-400">
        <span>
          {selected.size} {t("selectedCount", { n: selected.size })}
          {selected.size > 0 && selectedTotal !== null ? ` · ${t("totalSize")} ${fmtBytes(selectedTotal, lang)}` : ""}
        </span>
        {selected.size > 0 && (
          <button className="text-indigo-500 hover:underline" onClick={() => onSetSelection([])}>
            {t("clear")}
          </button>
        )}
        {!busy && <span className="ml-auto truncate text-zinc-500">{t("dragHint")}</span>}
      </div>
    </div>
  );
}
