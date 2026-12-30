import assert from "node:assert/strict";
import test from "node:test";
import { tree, under } from "./categories.ts";

const all = [
  { id: "1", name: "食器", parentId: "" },
  { id: "2", name: "菓子", parentId: "" },
  { id: "3", name: "皿", parentId: "1" },
  { id: "4", name: "小皿", parentId: "3" },
];

test("親の後に子を並べる", () => {
  assert.deepEqual(tree(all).map((n) => [n.category.id, n.depth]), [["1", 0], ["3", 1], ["4", 2], ["2", 0]]);
});

test("下のカテゴリをすべて含める", () => {
  assert.deepEqual(under(all, "1"), ["1", "3", "4"]);
  assert.deepEqual(under(all, "2"), ["2"]);
});
