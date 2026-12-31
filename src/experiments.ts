import { type Difference, type Experiment, type ExperimentResult, ExperimentState, ExperimentTarget, ExperimentVariant, ExperimentVerdict, type VariantResult } from "@nakamise/contracts/analytics/v1/experiment_service";
import { count, yen } from "./shared/format.ts";
import type { Label } from "./shared/ui.tsx";

/** 比べられる場所と、AとBの中身。購入画面と合わせる。 */
export const places: Partial<Record<ExperimentTarget, { name: string; a: string; b: string; who: string }>> = {
  [ExperimentTarget.SEARCH_PERSONALIZATION]: { name: "検索結果の並び", a: "だれにも同じ並び", b: "見た商品に近いものを上げる", who: "商品を見たことがあり、おすすめ順で探した人" },
  [ExperimentTarget.HOME_SHELVES]: { name: "トップの棚の順", a: "特集を先に出す", b: "最近見た商品とおすすめを先に出す", who: "商品を見たことがあり、トップを開いた人" },
  [ExperimentTarget.CART_SUGGESTIONS]: { name: "カートのおすすめ", a: "カートの下に出す", b: "出さない", who: "商品の入ったカートを開いた人" },
};

export const letter = (v: ExperimentVariant) => ({ [ExperimentVariant.UNSPECIFIED]: "", [ExperimentVariant.A]: "A", [ExperimentVariant.B]: "B" })[v];
export function variantText(target: ExperimentTarget, v: ExperimentVariant) {
  const place = places[target];
  return v === ExperimentVariant.UNSPECIFIED || !place ? "" : `${letter(v)}: ${v === ExperimentVariant.A ? place.a : place.b}`;
}

export const experimentLabels: Record<ExperimentState, Label> = {
  [ExperimentState.UNSPECIFIED]: { text: "不明", tone: "off" },
  [ExperimentState.RUNNING]: { text: "実験中", tone: "good" },
  [ExperimentState.AWAITING_DECISION]: { text: "決めるのを待っている", tone: "wait" },
  [ExperimentState.FINISHED]: { text: "終了", tone: "off" },
};

/** 数えるのをやめた時刻。途中で終えると終えたとき、最後まで続けると、終えるのを待っていた間を含めず、期間の終わり。 */
export const endOf = ({ endsAt, finishedAt }: Pick<Experiment, "endsAt" | "finishedAt">) => (finishedAt && endsAt && finishedAt.seconds < endsAt.seconds ? finishedAt : endsAt);

/** 判定と、その読み方。finished は、途中で終えた実験のとき true。 */
export function verdictText(v: ExperimentVerdict, finished: boolean): { title: string; text: string; warn?: boolean } {
  switch (v) {
    case ExperimentVerdict.A_BETTER: return { title: "Aのほうが、買った人の割合が高い", text: "偶然とは考えにくい差があります。" };
    case ExperimentVerdict.B_BETTER: return { title: "Bのほうが、買った人の割合が高い", text: "偶然とは考えにくい差があります。" };
    case ExperimentVerdict.NO_DIFFERENCE: return { title: "はっきりした差は見つからなかった", text: "この人数では、偶然の差と区別できません。同じだと決まったわけではなく、下の範囲のどこかに本当の差があります。" };
    case ExperimentVerdict.TOO_FEW: return { title: "人数が足りない", text: "AとBのどちらにも、買った人が10人以上要ります。この数字では決められません。" };
    case ExperimentVerdict.UNEVEN: return { title: "AとBの人数の割れ方がおかしい", text: "記録か振り分けに不具合があるかもしれません。この結果は使わないでください。", warn: true };
    default: return finished
      ? { title: "途中で終えたので、判定はない", text: "決めた期間の最後まで続けると判定します。" }
      : { title: "まだ途中", text: "途中の差は、偶然のことがよくあります。期間が過ぎると判定します。" };
  }
}

const points = new Intl.NumberFormat("ja-JP", { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "exceptZero" });
const whole = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 0, signDisplay: "exceptZero" });
const share = new Intl.NumberFormat("ja-JP", { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

const rate = (n: bigint, all: bigint) => (all > 0n ? share.format(Number(n) / Number(all)) : "—");
const difference = (d: Difference | undefined, write: (n: number) => string, unit: string) =>
  d && { value: `${write(d.value)}${unit}`, range: `${write(d.low)}から${write(d.high)}${unit}`, sure: d.low > 0 || d.high < 0 };

export type Row = { label: string; a: string; b: string; difference?: { value: string; range: string; sure: boolean } | undefined };
export function rowsOf(r: ExperimentResult): Row[] {
  const row = (label: string, write: (v: VariantResult) => string, d?: Row["difference"]): Row => ({ label, a: r.a ? write(r.a) : "—", b: r.b ? write(r.b) : "—", difference: d });
  return [
    row("見た人", (v) => `${count(v.visitors)}人`),
    row("その後カートに入れた人", (v) => `${count(v.carted)}人（${rate(v.carted, v.visitors)}）`),
    row("買った人", (v) => `${count(v.buyers)}人（${rate(v.buyers, v.visitors)}）`, difference(r.buyerRate, (n) => points.format(n * 100), "ポイント")),
    row("見た人1人あたりの売上", (v) => (v.visitors > 0n ? yen(BigInt(Math.round(Number(v.salesYen) / Number(v.visitors)))) : "—"), difference(r.salesPerVisitorYen, (n) => whole.format(n), "円")),
    row("注文", (v) => `${count(v.orders)}件`),
    row("売上", (v) => yen(v.salesYen)),
  ];
}
