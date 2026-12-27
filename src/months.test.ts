import assert from "node:assert/strict";
import { test } from "node:test";
import { recentMonths } from "./months.ts";

test("日本時間の今月から、年をまたいで並べる", () => {
  const months = recentMonths(new Date("2026-12-31T15:00:00Z"));
  assert.deepEqual(months.slice(0, 2), [{ value: "2027-01", text: "2027年1月" }, { value: "2026-12", text: "2026年12月" }]);
  assert.equal(months.at(-1)?.value, "2026-01");
});
