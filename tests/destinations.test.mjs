import { test } from "node:test";
import assert from "node:assert/strict";
import { joinPath, stemName } from "../src/lib/format.ts";
import { isSingleFile } from "../src/lib/archiveTree.ts";
import { resolveConflicts } from "../src/lib/conflicts.ts";
import { selectedFiles } from "../src/lib/extractionStats.ts";

test("only selected files, including empty files, can generate a prompt", () => {
  const list = [{name:"a", isDir:true}, {name:"a/empty", size:0}, {name:"ab/file", size:3}];
  assert.deepEqual(selectedFiles(list, ["a"]), [list[1]]);
});

test("apply to remaining conflicts preserves individual choices and resets next time", () => {
  const names = ["a", "b", "c", "d"];
  assert.deepEqual(resolveConflicts(names, ["rename", "skip", "overwrite"]), {
    overwrite: "skip", decisions: { rename: ["a"], overwrite: ["c", "d"] },
  });
  assert.deepEqual(resolveConflicts(names, ["skip", "rename"]), {
    overwrite: "skip", decisions: { rename: ["b", "c", "d"], overwrite: [] },
  });
  for (const action of ["skip", "rename", "overwrite"]) {
    assert.deepEqual(resolveConflicts(names, [action]), {overwrite: action});
  }
});

test("only one selected file loses its parent folders, including a file found by search", () => {
  const first = "pasta 1\\pasta 2\\pasta 3\\arquivo X.txt";
  const other = "outra/arquivo X.txt";
  const entries = [
    { name: "pasta 1", isDir: true },
    { name: first, isDir: false },
    { name: other, isDir: false },
    { name: "vazio.txt", isDir: false, size: 0 },
  ];
  for (const path of [first, other, "vazio.txt"]) {
    assert.equal(isSingleFile(entries, [path]), true);
  }
  for (const selection of [[], [first, other], ["pasta 1"], ["pasta 1\\pasta 2"], ["outra"]]) {
    assert.equal(isSingleFile(entries, selection), false);
  }
  assert.equal(isSingleFile([entries[1]], []), false);
});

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
