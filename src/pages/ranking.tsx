import { useInfiniteQuery, useQuery } from "@connectrpc/connect-query";
import { AnalyticsService, type CategorySales, ProductRankingSort, type RankedProduct } from "@nakamise/contracts/analytics/v1/analytics_service";
import { CatalogService, type Category } from "@nakamise/contracts/catalog/v1/catalog_service";
import { Link, useSearchParams } from "react-router";
import { tree, under } from "../categories.ts";
import { count, yen } from "../shared/format.ts";
import { usePeriod } from "../shared/report.tsx";
import { Empty, Field, Head, Loaded, More } from "../shared/ui.tsx";

const sorts = [
  { id: "sales", text: "売上の多い順", value: ProductRankingSort.SALES },
  { id: "units", text: "売れた数の多い順", value: ProductRankingSort.UNITS },
  { id: "growth", text: "売上が伸びた順", value: ProductRankingSort.GROWTH },
];

export function RankingPage() {
  const categories = useQuery(CatalogService.method.listCategories, {});
  return (
    <>
      <Head title="売れ筋" />
      <Loaded query={categories}>{(d) => <Ranking categories={d.categories} />}</Loaded>
    </>
  );
}

/** 並べ方とカテゴリも、期間と同じように画面のURLに入れる。 */
function Ranking({ categories }: { categories: Category[] }) {
  const { period, tabs } = usePeriod();
  const [search, setSearch] = useSearchParams();
  const sort = sorts.find((s) => s.id === search.get("sort")) ?? sorts[0];
  const category = categories.find((c) => c.id === search.get("category"));
  const choose = (key: string, value: string) => setSearch((s) => {
    if (value) s.set(key, value); else s.delete(key);
    return s;
  }, { replace: true });
  const ranking = useInfiniteQuery(AnalyticsService.method.listProductRanking, { period, sort: sort?.value ?? ProductRankingSort.SALES, categoryIds: category ? under(categories, category.id) : [], pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  return (
    <>
      {tabs}
      <div className="stack">
        <div className="inline-form">
          <Field label="カテゴリ">
            {(p) => (
              <select {...p} value={category?.id ?? ""} onChange={(e) => choose("category", e.target.value)}>
                <option value="">すべて</option>
                {tree(categories).map(({ category: c, depth }) => <option key={c.id} value={c.id}>{"　".repeat(depth)}{c.name}</option>)}
              </select>
            )}
          </Field>
          <Field label="並べ方">
            {(p) => <select {...p} value={sort?.id} onChange={(e) => choose("sort", e.target.value)}>{sorts.map((s) => <option key={s.id} value={s.id}>{s.text}</option>)}</select>}
          </Field>
        </div>
        <Loaded query={ranking}>
          {(d) => {
            const products = d.pages.flatMap((p) => p.products);
            return (
              <>
                {products.length === 0 ? <Empty title="この期間に売れた商品はありません"><p>期間かカテゴリを変えてください。注文は、少し遅れてここに反映されます。</p></Empty> : (
                  <section className="panel">
                    <h2>{category ? `「${category.name}」の売れ筋` : "全店舗の売れ筋"}</h2>
                    <Products products={products} categories={categories} />
                    <More query={ranking} />
                  </section>
                )}
                {!category && <Categories sales={d.pages[0]?.categories ?? []} categories={categories} onChoose={(id) => { choose("category", id); window.scrollTo({ top: 0 }); }} />}
                <p className="sub">売上は、送料を除き、店舗の値引きを引いた額です。取り消しと返品は引いていません。</p>
              </>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}

const nameOf = (categories: Category[], id: string) => categories.find((c) => c.id === id)?.name ?? "分からない";

/** すぐ前の、同じ長さの期間との差。 */
function Change({ now, before }: { now: bigint; before: bigint }) {
  if (before === 0n) return <span className="sub">前の期間は0円</span>;
  if (now === before) return <>同じ</>;
  return <>{now > before ? "+" : "−"}{yen(now > before ? now - before : before - now)}</>;
}

function Products({ products, categories }: { products: RankedProduct[]; categories: Category[] }) {
  return (
    <table className="table ranking">
      <thead><tr><th>順位</th><th>商品</th><th className="num">売上</th><th className="num">前の期間との差</th><th className="num">売れた数</th><th className="num">買った人</th></tr></thead>
      <tbody>
        {products.map((p) => (
          <tr key={p.productId}>
            <td className="rank">{count(p.rank)}</td>
            <td>
              <Link to={`/shops/${p.shopId}/products/${p.productId}`}>{p.productName}</Link>
              <span className="sub block"><Link to={`/shops/${p.shopId}`}>{p.shopName}</Link>　{nameOf(categories, p.categoryId)}</span>
            </td>
            <td className="num" data-label="売上"><b>{yen(p.salesYen)}</b></td>
            <td className="num" data-label="前より"><Change now={p.salesYen} before={p.previousSalesYen} /></td>
            <td className="num" data-label="売れた数">{count(p.units)}点</td>
            <td className="num" data-label="買った人">{count(p.buyers)}人</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Categories({ sales, categories, onChoose }: { sales: CategorySales[]; categories: Category[]; onChoose: (id: string) => void }) {
  if (sales.length === 0) return null;
  const top = Math.max(1, ...sales.map((s) => Number(s.salesYen)));
  return (
    <section className="panel">
      <h2>カテゴリごとの売上</h2>
      <table className="table">
        <thead><tr><th>カテゴリ</th><th>売上</th><th className="num">前の期間との差</th><th className="num">売れた数</th><th className="num">売れた商品</th></tr></thead>
        <tbody>
          {sales.map((s) => (
            <tr key={s.categoryId}>
              <td>{categories.some((c) => c.id === s.categoryId) ? <button type="button" className="link" onClick={() => onChoose(s.categoryId)}>{nameOf(categories, s.categoryId)}</button> : nameOf(categories, s.categoryId)}</td>
              <td className="meter-cell"><span className="meter" aria-hidden="true"><i style={{ width: `${(Number(s.salesYen) / top) * 100}%` }} /></span><span className="keep">{yen(s.salesYen)}</span></td>
              <td className="num" data-label="前より"><Change now={s.salesYen} before={s.previousSalesYen} /></td>
              <td className="num" data-label="売れた数">{count(s.units)}点</td>
              <td className="num" data-label="売れた商品">{count(s.products)}種類</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
