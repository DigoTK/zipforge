import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { needsPassword, passwordError } from "../src/lib/protection.ts";
import { mensagem } from "../src/lib/mensagem.ts";

test("an encrypted descendant requires a password even if the parent is public", () => {
  const listing = { info: { encrypted: true }, entries: [
    { name: "save", encrypted: false },
    { name: "save/account", encrypted: false },
    { name: "save/account/slot.ini", encrypted: true },
    { name: "save/public.txt", encrypted: false },
  ] };
  for (const files of [[], ["save"], ["save\\account"], ["save/account/slot.ini"], ["save/account/"]]) {
    assert.equal(needsPassword(listing, files), true);
  }
  assert.equal(needsPassword(listing, ["save/public.txt"]), false);
  assert.equal(needsPassword(listing, ["save/acc"]), false);
  assert.equal(needsPassword({info:{encrypted:false},entries:[]}), false);
});

test("recognizes password failures without treating cancellation as a bad password", () => {
  for (const msg of ["ENCRYPTED", "ERROR: Wrong password : file", "Cannot open encrypted archive. Wrong password?",
    "ERROR: Data Error in encrypted file. Wrong password? : document"]) {
    assert.equal(passwordError(msg), true, msg);
  }
  assert.equal(passwordError("Break signaled"), false);
  assert.equal(passwordError("İptal edildi"), false);
});

test("Brazilian Portuguese covers the native error strings and engine codes", () => {
  const rust = readFileSync(new URL("../src-tauri/src/sevenz.rs", import.meta.url), "utf8");
  const messages = Array.from(rust.matchAll(/"([^"\n]*[çğıöşüİÇĞÖŞÜ][^"\n]*)"/g), m => m[1]);
  assert.ok(messages.length > 10);
  for (const msg of [...messages, "7z hata kodu: 255", "Break signaled", "Access is denied.",
    "ERROR: Wrong password : data", "ERROR: CRC Failed : file", "Unexpected end of data",
    "Data Error in encrypted file. Wrong password?", "ERROR: Can not open the file as [zip] archive"]) {
    const translated = mensagem(msg);
    assert.ok(!translated.includes("Detalhes técnicos") && !translated.includes(msg), msg);
  }
  assert.equal(mensagem("ERROR: Wrong password : Docs/Example.txt"), "Senha incorreta : Docs/Example.txt");
  assert.match(mensagem("Arşiv açılamadı: Break signaled"), /interrompida/);
  assert.match(mensagem("Example unknown error"), /Não foi possível.*\nDetalhes técnicos: Example unknown error/);
});
