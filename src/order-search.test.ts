import assert from "node:assert/strict";
import test from "node:test";
import { statusOf, wordOf } from "./order-search.ts";

test("注文番号と電話番号を見分ける", () => {
  for (const s of ["03-1234-5678", "０３ー１２３４ー５６７８", " 0312345678 "]) assert.deepEqual(wordOf(s), { phoneNumber: "0312345678" });
  assert.deepEqual(wordOf("090 1234 5678"), { phoneNumber: "09012345678" });
  for (const s of ["abcde-23456", "ＡＢＣＤＥ２３４５６"]) assert.deepEqual(wordOf(s), { orderNumber: "ABCDE-23456" });
  assert.deepEqual(wordOf("abc"), { orderNumber: "abc" });
  assert.deepEqual(wordOf("  "), {});
});

test("状態の選び方を条件にする", () => {
  assert.deepEqual(statusOf("o3"), { status: 3 });
  assert.deepEqual(statusOf("s4"), { status: 2, sellerOrderStatus: 4 });
  for (const s of ["", "x1", "s", "s-1"]) assert.deepEqual(statusOf(s), {});
});
