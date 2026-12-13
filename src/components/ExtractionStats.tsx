import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Clock3, Gauge, Timer } from "lucide-react";
import { duration, estimate, speedText, type Sample } from "../lib/extractionStats";

export default function ExtractionStats({ id, total, percent, started, protectedArchive, lang, t }: {
  id: number; total: number; percent: number; started: number; protectedArchive: boolean;
  lang: string; t: (key: string) => string;
}) {
  const [elapsed, setElapsed] = useState(0);
  const [samples, setSamples] = useState<Sample[]>([]);
  useEffect(() => {
    let active = true;
    let timer: number;
    const poll = async () => {
      const sample = await invoke<Sample | null>("extraction_sample", { taskId: id }).catch(() => null);
      if (!active) return;
      setElapsed(performance.now() - started);
      if (sample && Number.isFinite(sample.writeMs)) {
        setSamples(prev => [...prev.filter(s => sample.writeMs - s.writeMs <= 4200), sample]);
      }
      timer = window.setTimeout(poll, 500);
    };
    void poll();
    return () => { active = false; window.clearTimeout(timer); };
  }, [id, started]);

  const { verifying, finishing, speed, remaining } = estimate(total, percent, elapsed, protectedArchive, samples);
  const eta = finishing ? t("finishing") : remaining == null ? t("calculating") : duration(remaining);
  const metrics = [
    [Clock3, t("elapsed"), duration(elapsed)],
    [Timer, t("eta"), eta],
    [Gauge, t("speed"), verifying ? t("verifying") : speed == null ? "—" : speedText(speed, lang)],
  ] as const;
  return (
    <div className="grid grid-cols-3 gap-4 whitespace-nowrap text-xs tabular-nums">
      {metrics.map(([Icon, label, value]) => (
        <div key={label} className="flex items-center gap-2">
          <Icon size={14} className="text-indigo-500" />
          <span className="text-zinc-500">{label}</span>
          <span className="font-semibold">{value}</span>
        </div>
      ))}
    </div>
  );
}
