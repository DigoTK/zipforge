import type { Listing } from "../types";

// ZIP directory records can be unencrypted even when their children are protected.
export function needsPassword(listing: Listing, selection: string[] = []) {
  if (!listing.info.encrypted) return false;
  if (!selection.length) return true;
  const normalize = (s: string) => s.replace(/\\/g, "/").replace(/\/+$/, "");
  const chosen = new Set(selection.map(normalize));
  let hasEncryptedEntry = false;
  for (const entry of listing.entries) {
    if (!entry.encrypted) continue;
    hasEncryptedEntry = true;
    let name = normalize(entry.name);
    while (name) {
      if (chosen.has(name)) return true;
      const slash = name.lastIndexOf("/");
      if (slash < 0) break;
      name = name.slice(0, slash);
    }
  }
  return !hasEncryptedEntry;
}

export function passwordError(message: string) {
  return /^(?:ERROR:\s*)?(?:ENCRYPTED$|Wrong password\b|Cannot open encrypted archive|Enter password|(?:Data Error|CRC Failed) in encrypted file.*Wrong password)/im.test(message);
}
