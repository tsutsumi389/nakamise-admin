import assert from "node:assert/strict";
import { test } from "node:test";
import { moveUp, newSection, readFeature, toInput } from "./feature-input.ts";

const values = { title: "母の日", lead: "贈り物", imageUrl: "", from: "", to: "", priority: "" };
const item = { productId: "p1", comment: "", name: "茶碗", imageUrl: "", visible: true };
const section = () => ({ ...newSection(), items: [item] });

test("時刻は日本時間で読み書きする", () => {
  const f = readFeature({ ...values, from: "2027-05-01T00:00" }, [section()]);
  assert.ok(typeof f !== "string" && f.startsAt && !("endsAt" in f));
  assert.equal(new Date(Number(f.startsAt.seconds) * 1000).toISOString(), "2027-04-30T15:00:00.000Z");
  assert.equal(toInput(f.startsAt), "2027-05-01T00:00");
});

test("直し方を伝える", () => {
  assert.match(String(readFeature({ ...values, from: "2027-05-02T00:00", to: "2027-05-01T00:00" }, [section()])), /終わり/);
  assert.match(String(readFeature(values, [newSection()])), /商品のない段/);
  assert.match(String(readFeature(values, [section(), section()])), /見出し/);
  assert.match(String(readFeature({ ...values, priority: "101" }, [section()])), /優先度/);
});

test("1つ前と入れ替える", () => {
  assert.deepEqual(moveUp(["a", "b", "c"], 2), ["a", "c", "b"]);
  assert.deepEqual(moveUp(["a"], 0), ["a"]);
});
