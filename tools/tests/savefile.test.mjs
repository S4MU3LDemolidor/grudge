// The desktop app's save file: desktop/savefile.js, on a scratch folder per test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

const { readSave, writeSave } = createRequire(import.meta.url)("../../desktop/savefile.js");

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "grudge-save-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("no save yet reads as null", (t) => {
  assert.equal(readSave(scratch(t)), null);
});

test("a written save reads back the same", (t) => {
  const dir = scratch(t);
  writeSave(dir, '{"deaths":3}');
  assert.equal(readSave(dir), '{"deaths":3}');
  assert.equal(existsSync(join(dir, "save.json.tmp")), false);
});

test("the save before the last one is kept as save.bak", (t) => {
  const dir = scratch(t);
  writeSave(dir, '{"deaths":1}');
  writeSave(dir, '{"deaths":2}');
  assert.equal(readFileSync(join(dir, "save.bak"), "utf8"), '{"deaths":1}');
  assert.equal(readSave(dir), '{"deaths":2}');
});

test("a broken save.json falls back to save.bak", (t) => {
  const dir = scratch(t);
  writeSave(dir, '{"deaths":1}');
  writeSave(dir, '{"deaths":2}');
  writeFileSync(join(dir, "save.json"), '{"deaths":');
  assert.equal(readSave(dir), '{"deaths":1}');
});

test("a broken save.json is not copied over a good backup", (t) => {
  const dir = scratch(t);
  writeSave(dir, '{"deaths":1}');
  writeSave(dir, '{"deaths":2}');                       // save.bak now holds deaths 1
  writeFileSync(join(dir, "save.json"), "garbage");
  writeSave(dir, '{"deaths":5}');
  assert.equal(readFileSync(join(dir, "save.bak"), "utf8"), '{"deaths":1}');
  assert.equal(readSave(dir), '{"deaths":5}');
});

test("writing something that isn't JSON throws and keeps the old save", (t) => {
  const dir = scratch(t);
  writeSave(dir, '{"deaths":1}');
  assert.throws(() => writeSave(dir, "not json"));
  assert.throws(() => writeSave(dir, 42));
  assert.equal(readSave(dir), '{"deaths":1}');
});

test("the folder is created when it doesn't exist", (t) => {
  const dir = join(scratch(t), "deep", "er");
  writeSave(dir, "{}");
  assert.equal(readSave(dir), "{}");
});
