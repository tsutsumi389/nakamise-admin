import assert from "node:assert/strict";
import { test } from "node:test";
import { readSynonym, wordsOf } from "./synonym-input.ts";

test("読点や空白で区切った言葉を読む", () => {
  assert.deepEqual(wordsOf(" 皿、プレート　ディッシュ,皿 "), ["皿", "プレート", "ディッシュ"]);
  assert.deepEqual(wordsOf("、"), []);
});

test("足りない入力には、直し方を返す", () => {
  assert.deepEqual(readSynonym("甘いもの", "金平糖 羊羹"), { words: ["甘いもの"], narrower: ["金平糖", "羊羹"] });
  assert.deepEqual(readSynonym("皿、プレート", ""), { words: ["皿", "プレート"], narrower: [] });
  assert.equal(typeof readSynonym("皿", ""), "string");
  assert.equal(typeof readSynonym("", "金平糖"), "string");
});
