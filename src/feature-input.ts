import { type Feature, FeatureState } from "@nakamise/contracts/catalog/v1/feature_service";
import { parseInteger } from "./shared/format.ts";

export type ItemRow = { productId: string; comment: string; name: string; imageUrl: string; visible: boolean };
export type SectionRow = { key: string; heading: string; text: string; items: ItemRow[] };
export type FeatureValues = { title: string; lead: string; imageUrl: string; from: string; to: string; priority: string };

let made = 0;
export const newSection = (): SectionRow => ({ key: `section-${++made}`, heading: "", text: "", items: [] });

const japan = 9 * 3_600_000;
/** 時刻を、入力欄の「2027-05-01T09:00」の形にする。日本時間で書く。 */
export const toInput = (t: { seconds: bigint } | undefined) => (t ? new Date(Number(t.seconds) * 1000 + japan).toISOString().slice(0, 16) : "");

function fromInput(value: string) {
  const ms = Date.parse(`${value}:00+09:00`);
  return Number.isNaN(ms) ? undefined : { seconds: BigInt(ms / 1000), nanos: 0 };
}

export function sectionsOf(f: Feature | undefined): SectionRow[] {
  if (!f?.content) return [newSection()];
  const products = new Map(f.products.map((p) => [p.productId, p]));
  return f.content.sections.map((s) => ({
    ...newSection(), heading: s.heading, text: s.text,
    items: s.items.map(({ productId, comment }) => {
      const p = products.get(productId);
      return { productId, comment, name: p?.name ?? "", imageUrl: p?.imageUrl ?? "", visible: p?.visible ?? false };
    }),
  }));
}

/** 入力を特集の内容にする。読めなければ、直し方の文を返す。 */
export function readFeature(v: FeatureValues, sections: SectionRow[]) {
  const priority = parseInteger(v.priority || "0");
  if (priority === undefined || priority > 100n) return "優先度は、0から100の整数で入力してください";
  const [startsAt, endsAt] = [fromInput(v.from), fromInput(v.to)];
  if (startsAt && endsAt && endsAt.seconds <= startsAt.seconds) return "終わりは、始まりより後にしてください";
  if (sections.some((s) => s.items.length === 0)) return "商品のない段があります。商品を足すか、段を外してください";
  if (sections.length > 1 && sections.some((s) => !s.heading.trim())) return "段が2つ以上あるときは、すべての段に見出しを入れてください";
  return {
    title: v.title, lead: v.lead, imageUrl: v.imageUrl, priority: Number(priority), ...(startsAt && { startsAt }), ...(endsAt && { endsAt }),
    sections: sections.map((s) => ({ heading: s.heading, text: s.text, items: s.items.map(({ productId, comment }) => ({ productId, comment })) })),
  };
}

/** 1つ前と入れ替える。 */
export function moveUp<T>(list: T[], i: number): T[] {
  const [a, b] = [list[i - 1], list[i]];
  return a === undefined || b === undefined ? list : list.map((v, n) => (n === i - 1 ? b : n === i ? a : v));
}

export const isOpen = (s: FeatureState) => s === FeatureState.RUNNING || s === FeatureState.SCHEDULED;
