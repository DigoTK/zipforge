import type { ArchiveEntry } from "../types";

export type Sample = { writeMs: number; bytes: number | null };

// Count files once even when a search selection includes both a folder and its children.
export function selectedFiles(entries: ArchiveEntry[], paths: string[]) {
  const key = (name: string) => name.replace(/\\/g, "/").replace(/\/+$/, "");
  const chosen = new Set(paths.map(key));
  return entries.filter(entry => {
    if (entry.isDir) return false;
    if (chosen.size) {
      let path = key(entry.name);
      while (path && !chosen.has(path)) path = path.slice(0, Math.max(0, path.lastIndexOf("/")));
      if (!path) return false;
    }
    return true;
  });
}

export function selectedBytes(entries: ArchiveEntry[], paths: string[]) {
  return selectedFiles(entries, paths).reduce((total, entry) => total + (entry.size || 0), 0);
}

export function duration(ms: number, final = false) {
  if (final && ms < 1000) return "< 1 s";
  const seconds = Math.max(0, final ? Math.round(ms / 1000) : Math.floor(ms / 1000));
  const two = (v: number) => String(v).padStart(2, "0");
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(two).join(":");
}

export function speedText(bytesPerSecond: number, lang: string) {
  const mb = bytesPerSecond / (1024 * 1024);
  const gb = mb >= 1024;
  const rate = gb ? mb / 1024 : mb;
  const value = rate > 0 && rate < 0.1 ? "< 0.1" : rate.toFixed(1);
  return (lang === "en" ? value : value.replace(".", ",")) + (gb ? " GB/s" : " MB/s");
}

export function estimate(total: number, percent: number, elapsed: number,
  protectedArchive: boolean, samples: Sample[]) {
  const latest = samples[samples.length - 1];
  const verifying = protectedArchive && !latest && percent < 50;
  let remaining: number | null = null;
  let speed: number | null = null;
  // Protected tasks assign half the bar to verification. It writes no file data.
  const progress = protectedArchive ? Math.max(0, percent - 50) / 50 : percent / 100;
  if (verifying) {
    if (elapsed >= 1500 && percent > 0) remaining = elapsed * (100 - percent) / percent;
  } else if (latest && latest.writeMs >= 500) {
    if (latest.bytes != null) {
      const first = samples[0];
      const span = latest.writeMs - first.writeMs;
      const average = latest.bytes * 1000 / latest.writeMs;
      speed = span > 0 && first.bytes != null
        ? Math.max(0, (latest.bytes - first.bytes) * 1000 / span) : average;
      // Smooth short bursts while still reacting to a sustained change in throughput.
      if (latest.writeMs >= 1500 && speed > 0 && total > latest.bytes) {
        remaining = (total - latest.bytes) * 1000 / (0.6 * speed + 0.4 * average);
      }
    } else if (progress > 0 && progress < 1) {
      if (total) speed = total * progress * 1000 / latest.writeMs;
      remaining = latest.writeMs * (1 - progress) / progress;
    }
  }
  if (remaining == null && !protectedArchive && !latest && elapsed >= 1500 && percent > 0) {
    remaining = elapsed * (100 - percent) / percent;
  }
  const finishing = percent >= 100 || (total > 0 && (latest?.bytes ?? 0) >= total);
  return { verifying, finishing, speed, remaining: remaining == null || finishing ? null : Math.ceil(remaining / 1000) * 1000 };
}
