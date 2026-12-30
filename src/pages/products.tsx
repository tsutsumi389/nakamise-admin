import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { CatalogService, ProductStatus } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService } from "@nakamise/contracts/seller/v1/seller_service";
import { useState } from "react";
import { Link, useParams } from "react-router";
import { reviewPageSize, useMe } from "../app.tsx";
import { productLabels, taxLabels } from "../labels.ts";
import { yen } from "../shared/format.ts";
import { OptionList } from "../shared/options.tsx";
import { Ask, Careful, Empty, Field, Head, Icon, Loaded, More, Next, Problem, ProductImage, State, text } from "../shared/ui.tsx";

export function ProductsPage() {
  const products = useInfiniteQuery(CatalogService.method.listProductsForReview, { pageSize: reviewPageSize, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  return (
    <>
      <Head title="商品の審査" />
      <Loaded query={products}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.products);
          if (list.length === 0) return <Empty title="審査を待つ商品はありません"><p>公開中の商品の販売を止めるときは、「店舗」から商品を開いてください。</p></Empty>;
          return (
            <>
              <table className="table">
                <thead><tr><th>商品</th><th className="num">種類</th><th>状態</th></tr></thead>
                <tbody>
                  {list.map((p) => (
                    <tr key={p.id}>
                      <td><span className="with-image"><ProductImage src={p.content?.imageUrls[0]} name={p.content?.name ?? ""} /><Link className="row" to={`/shops/${p.shopId}/products/${p.id}`}>{p.content?.name}</Link></span></td>
                      <td className="num" data-label="種類">{p.skus.filter((s) => s.active).length}</td>
                      <td><State label={productLabels[p.status]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <More query={products} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

/** 続けて審査できるよう、次の商品へ進める。 */
function NextReview() {
  const waiting = useQuery(CatalogService.method.listProductsForReview, { pageSize: reviewPageSize });
  const [next] = waiting.data?.products ?? [];
  if (!waiting.data || waiting.isFetching) return null;
  if (!next) return <p className="calm"><Icon name="check" />審査を待つ商品は、もうありません。</p>;
  return (
    <Next title={`次は「${next.content?.name}」を審査する`} actions={<Link className="button" to={`/shops/${next.shopId}/products/${next.id}`}>次の商品を開く</Link>}>
      <p className="sub">あと{waiting.data.products.length}{waiting.data.nextPageToken ? "件以上" : "件"}あります。</p>
    </Next>
  );
}

export function ProductPage() {
  const { shopId = "", productId = "" } = useParams();
  return <ProductDetail key={productId} shopId={shopId} productId={productId} />;
}

function ProductDetail({ shopId, productId }: { shopId: string; productId: string }) {
  const { can } = useMe();
  const key = { shopId, productId };
  const product = useQuery(CatalogService.method.getProduct, key);
  const shop = useQuery(SellerService.method.getShop, { shopId });
  const categories = useQuery(CatalogService.method.listCategories, {});
  const approve = useMutation(CatalogService.method.approveProduct, { meta: { done: "承認し、公開しました" } });
  const release = useMutation(CatalogService.method.releaseProduct, { meta: { done: "停止を解きました" } });
  const reject = useMutation(CatalogService.method.rejectProduct, { meta: { done: "差し戻しました" } });
  const stop = useMutation(CatalogService.method.stopProduct, { meta: { done: "販売を止めました" } });
  const [asking, setAsking] = useState<"reject" | "stop">();
  const close = { onSuccess: () => setAsking(undefined) };
  const reason = <Field label="理由" hint="店舗に見えます">{(p) => <textarea {...p} name="reason" required maxLength={500} />}</Field>;
  return (
    <Loaded query={product}>
      {({ product: p }) => {
        if (!p) return null;
        const c = p.content;
        return (
          <>
            <Head title={c?.name} back={{ to: `/shops/${shopId}`, text: shop.data?.shop?.profile?.name ?? "店舗" }}>
              <State label={productLabels[p.status]} />
              {can("product_reviewer") && p.status === ProductStatus.STOPPED && <button className="button" disabled={release.isPending} onClick={() => release.mutate(key)}>停止を解いて下書きに戻す</button>}
            </Head>
            <div className="stack">
              {can("product_reviewer") && p.status === ProductStatus.IN_REVIEW && (
                <Next title="公開してよいか決める" actions={<>
                  <button className="button" disabled={approve.isPending} onClick={() => approve.mutate(key)}>承認して公開する</button>
                  <button className="button quiet" onClick={() => setAsking("reject")}>差し戻す</button>
                </>}>
                  <p className="sub">写真、説明、価格を確かめてください。差し戻すと、理由を店舗に伝えます。</p>
                </Next>
              )}
              {(approve.isSuccess || reject.isSuccess) && p.status !== ProductStatus.IN_REVIEW && <NextReview />}
              {p.statusReason && <p className="notice warn">理由: {p.statusReason}</p>}
              <Problem error={approve.error ?? release.error} />
              <section className="panel stack">
                <div className="photos">{c?.imageUrls.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer" aria-label="写真を大きく見る"><ProductImage src={url} name="" /></a>)}</div>
                {c?.imageUrls.length === 0 && <p className="sub">写真はありません。</p>}
                <p className="text">{c?.description || "説明はありません。"}</p>
                <dl className="pairs">
                  <div><dt>カテゴリ</dt><dd>{categories.data?.categories.find((x) => x.id === c?.categoryId)?.name}</dd></div>
                  <div><dt>消費税</dt><dd>{c && taxLabels[c.taxCategory]}</dd></div>
                </dl>
              </section>
              <section className="panel">
                <h2>種類と価格</h2>
                <table className="table">
                  <thead><tr><th>種類</th><th>管理番号</th><th className="num">価格（税込）</th></tr></thead>
                  <tbody>{p.skus.filter((s) => s.active).map((s) => <tr key={s.id}><td>{s.name || "（呼び名なし）"}</td><td>{s.code}</td><td className="num">{yen(s.priceYen)}</td></tr>)}</tbody>
                </table>
              </section>
              {c && c.options.length > 0 && <section className="panel"><h2>注文のときに選ぶこと</h2><OptionList options={c.options} /></section>}
              {can("product_reviewer") && p.status === ProductStatus.PUBLISHED && <Careful items={[{ text: "問題のある商品を、お客さまの画面から消します。", action: "販売を止める", onClick: () => setAsking("stop") }]} />}
            </div>
            {asking === "reject" && (
              <Ask title="この商品を差し戻しますか？" action="差し戻す" danger pending={reject.isPending} error={reject.error} onClose={() => setAsking(undefined)} onSubmit={(f) => reject.mutate({ ...key, reason: text(f, "reason") }, close)}>
                {reason}
              </Ask>
            )}
            {asking === "stop" && (
              <Ask title="この商品の販売を止めますか？" action="販売を止める" danger pending={stop.isPending} error={stop.error} onClose={() => setAsking(undefined)} onSubmit={(f) => stop.mutate({ ...key, reason: text(f, "reason") }, close)}>
                <p>お客さまの画面から消えます。店舗は、運営が停止を解くまで変更できません。</p>
                {reason}
              </Ask>
            )}
          </>
        );
      }}
    </Loaded>
  );
}
