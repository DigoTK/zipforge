import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { ArchiveEntry } from "../types";

type Overlay =
  | { kind: "selection"; left: number; top: number; width: number; height: number }
  | { kind: "copy"; left: number; top: number; count: number };

export function useArchiveDrag(rows: ArchiveEntry[], rowHeight: number, selected: Set<string>,
  busy: boolean, setSelection: (names: string[]) => void, drop: (names: string[]) => void) {
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const suppress = useRef(false);
  useEffect(() => () => stop.current?.(), [rows, busy]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (busy || event.button !== 0 || !event.isPrimary || event.pointerType === "touch") return;
    const box = event.currentTarget;
    const target = event.target as HTMLElement;
    suppress.current = false;
    if (target.closest("thead, input") || !rows.length) return;
    const rect = box.getBoundingClientRect();
    const left = rect.left + box.clientLeft;
    const top = rect.top + box.clientTop + (box.querySelector("thead")?.offsetHeight ?? 0);
    const bottom = rect.top + box.clientTop + box.clientHeight;
    const right = left + box.clientWidth;
    if (event.clientX >= right || event.clientY < top) return;
    const row = target.closest<HTMLElement>("[data-entry]");
    const name = target.closest("[data-select-strip]") ? undefined : row?.dataset.entry;
    const original = [...selected];
    const names = name && !selected.has(name) ? [name] : original;
    const additive = event.ctrlKey || event.metaKey;
    const id = event.pointerId;
    const startX = event.clientX, startY = event.clientY;
    const anchor = startY - top + box.scrollTop;
    let x = startX, y = startY, dragging = false, frame = 0;
    let previous = "";
    stop.current?.();
    // Capture on the pressed element so a normal click still reaches its row.
    target.setPointerCapture(id);
    const paint = () => {
      frame = 0;
      if (name) {
        setOverlay({ kind: "copy", count: names.length,
          left: Math.max(4, Math.min(x + 12, innerWidth - 205)),
          top: Math.max(4, Math.min(y + 12, innerHeight - 42)) });
        return;
      }
      const edge = y < top + 18 ? y - top - 18 : y > bottom - 18 ? y - bottom + 18 : 0;
      const before = box.scrollTop;
      if (edge) box.scrollTop += Math.max(-28, Math.min(28, edge));
      const endY = Math.min(bottom, Math.max(top, y));
      const current = endY - top + box.scrollTop;
      const first = Math.max(0, Math.floor(Math.min(anchor, current) / rowHeight));
      const last = Math.min(rows.length - 1, Math.floor(Math.max(anchor, current) / rowHeight));
      const range = first + "-" + last;
      if (previous !== range) {
        previous = range;
        const next = new Set(additive ? original : []);
        for (let i = first; i <= last; i++) next.add(rows[i].name);
        setSelection([...next]);
      }
      const origin = Math.max(top, Math.min(bottom, top + anchor - box.scrollTop));
      const endX = Math.min(right, Math.max(left, x));
      setOverlay({ kind: "selection", left: Math.min(startX, endX), top: Math.min(origin, endY),
        width: Math.max(2, Math.abs(startX - endX)), height: Math.max(2, Math.abs(origin - endY)) });
      if (before !== box.scrollTop) frame = requestAnimationFrame(paint);
    };
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== id) return;
      x = e.clientX;
      y = e.clientY;
      if (!dragging) {
        if (Math.hypot(x - startX, y - startY) < 5) return;
        dragging = true;
        // The pressed row can be unmounted while autoscrolling a virtual list.
        if (box.hasPointerCapture(id) || target.hasPointerCapture(id)) {
          try { box.setPointerCapture(id); } catch { /* already released */ }
        }
        suppress.current = true;
        if (name && !selected.has(name)) setSelection(names);
        document.body.classList.add(name ? "drag-copy" : "drag-select");
      }
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const finish = () => {
      stop.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", escape);
      if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
      if (box.hasPointerCapture(id)) box.releasePointerCapture(id);
      cancelAnimationFrame(frame);
      document.body.classList.remove("drag-copy", "drag-select");
      setOverlay(null);
    };
    const cancel = () => {
      if (dragging) setSelection(original);
      finish();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); cancel(); }
    };
    const up = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== id) return;
      move(e);
      if (dragging && !name) {
        cancelAnimationFrame(frame);
        paint();
      } else if (!dragging && !name && !additive) setSelection([]);
      finish();
      if (dragging && name && (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight)) drop(names);
    };
    stop.current = finish;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
  };
  const onClickCapture = (e: React.MouseEvent) => {
    if ((suppress.current && e.detail > 0) || (e.target as HTMLElement).closest("[data-select-strip]")) {
      e.preventDefault();
      e.stopPropagation();
    }
    suppress.current = false;
  };
  return { overlay, onPointerDown, onClickCapture };
}
