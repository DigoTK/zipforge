import { test } from "node:test";
import assert from "node:assert/strict";
import { duration, estimate, selectedBytes, speedText } from "../src/lib/extractionStats.ts";

const mb = 1024 * 1024;
const sample = (ms, amount) => ({ writeMs: ms, bytes: amount * mb });

test("only the uncompressed bytes in the selection count, without overlapping folders", () => {
  const entries = [
    { name: "save", isDir: true, size: 20 },
    { name: "save/b/file", size: 7 },
    { name: "save\\file", size: 3 },
    { name: "saves/another", size: 9 },
  ];
  assert.equal(selectedBytes(entries, []), 19);
  assert.equal(selectedBytes(entries, ["save/", "save\\b", "save/b/file"]), 10);
  assert.equal(selectedBytes(entries, ["save/b"]), 7);
});

test("speed uses recent writes, without time spent verifying or waiting for passwords", () => {
  const pending = estimate(100 * mb, 0, 2000, false, []);
  assert.equal(pending.remaining, null);
  assert.equal(pending.speed, null);
  const verify = estimate(100 * mb, 25, 5000, true, []);
  assert.equal(verify.verifying, true);
  assert.equal(verify.speed, null);
  const writing = estimate(100 * mb, 70, 14000, true, [sample(500, 5), sample(4000, 40)]);
  assert.equal(writing.remaining, 6000);
  assert.equal(writing.speed, 10 * mb);
  assert.equal(writing.verifying, false);
  const slower = estimate(100 * mb, 50, 6000, false, [sample(4000, 40), sample(6000, 50)]);
  assert.equal(slower.speed, 5 * mb);
});

test("stalls, end of task and platforms without byte counters", () => {
  const stall = estimate(100 * mb, 15, 8000, false, [sample(4000, 15), sample(8000, 15)]);
  assert.equal(stall.speed, 0);
  assert.equal(stall.remaining, null);
  assert.equal(estimate(100 * mb, 99, 9000, false, [sample(9000, 100)]).finishing, true);
  const fallback = estimate(100 * mb, 75, 11000, true, [{writeMs: 5000, bytes: null}]);
  assert.equal(fallback.speed, 10 * mb);
  assert.equal(fallback.remaining, 5000);
});

test("localized rates, short extractions and totals over a day", () => {
  assert.equal(speedText(125.5 * mb, "pt-BR"), "125,5 MB/s");
  assert.equal(speedText(1536 * mb, "pt-BR"), "1,5 GB/s");
  assert.equal(speedText(1024 * mb, "en"), "1.0 GB/s");
  assert.equal(duration(50, true), "< 1 s");
  assert.equal(duration(3599999, true), "01:00:00");
  assert.equal(duration(90061000), "25:01:01");
});
