import type { ArchiveEntry } from "../types";

// A single selected path can also represent an implicit directory. Only a
// matching file record should lose its parent directories on extraction.
export function isSingleFile(entries: ArchiveEntry[], selected: string[]): boolean {
  return selected.length === 1 && entries.some(e => e.name === selected[0] && !e.isDir);
}

export type Directory = {
  label: string;
  parent?: Directory;
  folders: Map<string, Directory>;
  files: ArchiveEntry[];
  entry: ArchiveEntry;
};

function makeFolder(label: string, name: string, parent?: Directory): Directory {
  return {
    label, parent, folders: new Map(), files: [],
    entry: { name, isDir: true, modified: "", size: 0, packedSize: 0,
      crc: "", encrypted: false, attributes: "", method: "" },
  };
}

// Paths used by extraction stay untouched. Some formats omit directory records.
export function indexArchive(entries: ArchiveEntry[]) {
  const root = makeFolder("", "");
  const folders = new Map<string, Directory>();
  for (const entry of entries) {
    const path = entry.name;
    let current = root;
    const parts = path.matchAll(/[^\\/]+/g);
    for (const part of parts) {
      const end = part.index + part[0].length;
      if (!entry.isDir && end === path.length) break;
      if (part[0] === "." && end < path.length) continue;
      let dir = current.folders.get(part[0]);
      if (!dir) {
        dir = makeFolder(part[0], path.slice(0, end), current);
        current.folders.set(part[0], dir);
        folders.set(dir.entry.name, dir);
      }
      current = dir;
    }
    if (entry.isDir) {
      if (current === root) continue;
      current.entry = entry;
      folders.set(entry.name, current);
    } else {
      current.files.push(entry);
    }
  }
  let initial = root;
  while (!initial.files.length && initial.folders.size === 1) {
    initial = initial.folders.values().next().value!;
  }
  return { root, initial, folders };
}
