import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "@bufbuild/protobuf";
import { ExperimentResultSchema, ExperimentSchema, ExperimentTarget, ExperimentVariant } from "@nakamise/contracts/analytics/v1/experiment_service";
import { endOf, places, rowsOf, variantText } from "./experiments.ts";

test("割合の差はポイントで、範囲が0をまたがなければ確かな差とする", () => {
  const rows = rowsOf(create(ExperimentResultSchema, {
    a: { visitors: 1000n, carted: 200n, buyers: 100n, orders: 110n, salesYen: 300_000n }, b: { visitors: 1000n, carted: 200n, buyers: 140n, orders: 150n, salesYen: 310_000n },
    buyerRate: { value: 0.04, low: 0.0116, high: 0.0684 }, salesPerVisitorYen: { value: 10, low: -30.4, high: 50.4 },
  }));
  const [bought, sales] = [rows[2], rows[3]];
  assert.deepEqual([bought?.a, bought?.b], ["100人（10.0%）", "140人（14.0%）"]);
  assert.deepEqual(bought?.difference, { value: "+4.0ポイント", range: "+1.2から+6.8ポイント", sure: true });
  assert.deepEqual([sales?.a, sales?.b], ["300円", "310円"]);
  assert.deepEqual(sales?.difference, { value: "+10円", range: "-30から+50円", sure: false });
});

test("まだ誰も見ていなくても表示できる", () => {
  const rows = rowsOf(create(ExperimentResultSchema, { a: {}, b: {} }));
  assert.equal(rows[2]?.a, "0人（—）");
  assert.equal(rows[2]?.difference, undefined);
});

test("すべての場所に、AとBの説明がある", () => {
  for (const t of Object.values(ExperimentTarget).filter((v) => typeof v === "number" && v !== ExperimentTarget.UNSPECIFIED)) assert.ok(places[t as ExperimentTarget]);
  assert.equal(variantText(ExperimentTarget.CART_SUGGESTIONS, ExperimentVariant.B), "B: 出さない");
});

test("期間は、途中で終えたら終えたときまで、過ぎてから決めたら予定の終わりまで", () => {
  const at = (endsAt: bigint, finishedAt?: bigint) => endOf(create(ExperimentSchema, { endsAt: { seconds: endsAt }, ...(finishedAt && { finishedAt: { seconds: finishedAt } }) }))?.seconds;
  assert.deepEqual([at(200n), at(200n, 100n), at(200n, 300n)], [200n, 100n, 200n]);
});
