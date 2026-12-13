import { useLayoutEffect, useState } from "react";
import { Check, Palette } from "lucide-react";

const modes = ["light", "dark", "black"];
const colors = ["purple", "green", "red"];

function preference(key: string, values: string[], fallback: string) {
  const saved = localStorage.getItem(key);
  return saved && values.includes(saved) ? saved : fallback;
}

export default function ThemePicker({ t }: { t: (key: string) => string }) {
  const [mode, setMode] = useState(() =>
    preference("zf.theme", modes, matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
  );
  const [accent, setAccent] = useState(() => preference("zf.accent", colors, "purple"));

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", mode !== "light");
    root.dataset.mode = mode;
    root.dataset.accent = accent;
    localStorage.setItem("zf.theme", mode);
    localStorage.setItem("zf.accent", accent);
  }, [mode, accent]);

  function choices(title: string, items: string[], value: string, change: (next: string) => void) {
    return (
      <fieldset>
        <legend>{t(title)}</legend>
        <div className="flex gap-2">
          {items.map((item) => (
            <label key={item}>
              <input type="radio" name={title} value={item} checked={item === value} onChange={() => change(item)} />
              <span data-sample={item}>{item === value && <Check size={14} strokeWidth={3} />}</span>
              {t(item)}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <>
      <button className="btn btn-soft" popoverTarget="themes" title={t("theme")}>
        <Palette className="text-indigo-500" size={17} />
        {t("theme")}
      </button>
      <div id="themes" popover="auto" className="card shadow-xl" aria-label={t("theme")}>
        {choices("appearance", modes, mode, setMode)}
        {choices("accent", colors, accent, setAccent)}
      </div>
    </>
  );
}
