import { test } from "node:test";
import assert from "node:assert/strict";
import { joinPath, stemName } from "../src/lib/format.ts";

test("quick destinations preserve the name and strip one full archive suffix", () => {
  for (const [archive, folder] of [
    ["Pokopia.zip", "Pokopia"],
    ["C:\\Backup\\Meu jogo 1.2.RAR", "Meu jogo 1.2"],
    ["/tmp/dados.v3.tar.gz", "dados.v3"],
    ["Férias.7z.001", "Férias"],
    ["Pacote.part01.rar", "Pacote"],
    ["teste.v1.7z", "teste.v1"],
    ["arquivo", "arquivo"],
  ]) {
    assert.equal(stemName(archive), folder);
    assert.equal(joinPath("D:\\Downloads\\", stemName(archive)), "D:\\Downloads\\" + folder);
    assert.equal(joinPath("/home/user/Desktop", stemName(archive)), "/home/user/Desktop/" + folder);
  }
});

test("a shortcut never targets the base directory, parent or a device name", () => {
  for (const name of [".zip", "..7z", "...rar", "CON.rar", "lpt1.zip"]) {
    assert.equal(stemName(name), "ZipForge");
  }
});
