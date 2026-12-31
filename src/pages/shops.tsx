import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { CatalogService } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService, type Shop, type ShopDesign, ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useMe } from "../app.tsx";
import { productLabels, shopLabels } from "../labels.ts";
import { dateLabel, parsePercent, percent, yen } from "../shared/format.ts";
import { Ask, Careful, Empty, Field, Head, Loaded, More, Next, Problem, ProductImage, State, text } from "../shared/ui.tsx";

const filters = [
  { status: ShopStatus.UNSPECIFIED, text: "すべて" },
  ...[ShopStatus.APPLIED, ShopStatus.ACTIVE, ShopStatus.SUSPENDED, ShopStatus.REJECTED, ShopStatus.CLOSED].map((status) => ({ status, text: shopLabels[status].text })),
];

export function ShopsPage() {
  const [search] = useSearchParams();
  const status = Number(search.get("status") ?? 0) as ShopStatus;
  const shops = useInfiniteQuery(SellerService.method.listShops, { status, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  return (
    <>
      <Head title="店舗" />
      <nav className="tabs" aria-label="状態で絞る">
        {filters.map((f) => <Link key={f.status} to={f.status ? `?status=${f.status}` : "?"} aria-current={status === f.status ? "page" : undefined}>{f.text}</Link>)}
      </nav>
      <Loaded query={shops}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.shops);
          if (list.length === 0) return <Empty title="店舗はありません" />;
          return (
            <>
              <table className="table">
                <thead><tr><th>店舗</th><th>販売業者</th><th>申込日時</th><th className="num">手数料</th><th>状態</th></tr></thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <td><Link className="row" to={s.id}>{s.profile?.name}</Link></td>
                      <td>{s.profile?.legalName}</td>
                      <td>{dateLabel(s.createdAt)}</td>
                      <td className="num" data-label="手数料">{s.status === ShopStatus.APPLIED || s.status === ShopStatus.REJECTED ? "未定" : percent(s.commissionRateBps)}</td>
                      <td><State label={shopLabels[s.status]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <More query={shops} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

type Asking = "rate" | "approve" | "reject" | "suspend" | "close";

export function ShopPage() {
  const { shopId = "" } = useParams();
  const { can } = useMe();
  const shop = useQuery(SellerService.method.getShop, { shopId });
  const resume = useMutation(SellerService.method.resumeShop, { meta: { done: "営業を再開しました" } });
  const [asking, setAsking] = useState<Asking>();
  return (
    <Loaded query={shop}>
      {({ shop: s }) => {
        if (!s) return null;
        const p = s.profile;
        const open = s.status === ShopStatus.ACTIVE || s.status === ShopStatus.SUSPENDED;
        return (
          <>
            <Head title={p?.name} back={{ to: "/shops", text: "店舗の一覧" }}>
              <State label={shopLabels[s.status]} />
              {can("shop_reviewer") && s.status === ShopStatus.SUSPENDED && <button className="button" disabled={resume.isPending} onClick={() => resume.mutate({ shopId })}>営業を再開する</button>}
            </Head>
            <div className="stack">
              {can("shop_reviewer") && s.status === ShopStatus.APPLIED && (
                <Next title="出店を認めるか決める" actions={<>
                  <button className="button" onClick={() => setAsking("approve")}>承認する</button>
                  <button className="button quiet" onClick={() => setAsking("reject")}>承認しない</button>
                </>}>
                  <p className="sub">下の販売業者の情報を確かめてください。承認すると、店舗が商品を登録できます。</p>
                </Next>
              )}
              {s.statusReason && <p className="notice warn">理由: {s.statusReason}</p>}
              <Problem error={resume.error} />
              <section className="panel">
                <h2>店舗の情報</h2>
                <dl className="pairs">
                  <div><dt>説明</dt><dd className="text">{p?.description || "なし"}</dd></div>
                  <div><dt>販売業者</dt><dd>{p?.legalName}</dd></div>
                  <div><dt>住所</dt><dd>{p?.address}</dd></div>
                  <div><dt>電話番号</dt><dd>{p?.phone}</dd></div>
                  <div><dt>メールアドレス</dt><dd>{p?.email}</dd></div>
                  <div><dt>登録番号</dt><dd>{p?.invoiceRegistrationNumber || "未登録"}</dd></div>
                  <div><dt>申込日時</dt><dd>{dateLabel(s.createdAt)}</dd></div>
                  {open && <div><dt>販売手数料</dt><dd className="with-action">{percent(s.commissionRateBps)}{can("shop_reviewer") && <button className="button quiet small" onClick={() => setAsking("rate")}>変える</button>}</dd></div>}
                  {open && <div><dt>送料</dt><dd>{yen(s.shippingRule?.flatFeeYen ?? 0n)}{!!s.shippingRule?.freeThresholdYen && `（${yen(s.shippingRule.freeThresholdYen)}以上で無料）`}</dd></div>}
                </dl>
              </section>
              <ShopDesignView design={s.design} />
              {s.status !== ShopStatus.APPLIED && s.status !== ShopStatus.REJECTED && <ShopProducts shopId={shopId} />}
              {can("shop_reviewer") && open && (
                <Careful items={[
                  ...(s.status === ShopStatus.ACTIVE ? [{ text: "お客さまの画面から商品が消えます。後から再開できます。", action: "休止させる", onClick: () => setAsking("suspend") }] : []),
                  { text: "すべての商品の販売を終えます。元に戻せません。", action: "退店させる", onClick: () => setAsking("close") },
                ]} />
              )}
            </div>
            {asking && <Decide shop={s} asking={asking} onClose={() => setAsking(undefined)} />}
          </>
        );
      }}
    </Loaded>
  );
}

/** 店舗が決めた、店舗のページの中身。審査をしないので、運営が後から確かめられるようにする。 */
function ShopDesignView({ design: d }: { design: ShopDesign | undefined }) {
  if (!d) return null;
  const images = [d.logoUrl, d.coverImageUrl, ...d.sections.map((s) => s.imageUrl)].filter((u) => u !== "");
  const texts = [d.tagline, d.announcement, ...d.sections.flatMap((s) => [s.heading, s.text])].filter((t) => t !== "");
  if (images.length + texts.length === 0) return null;
  return (
    <section className="panel stack">
      <div>
        <h2>店舗のページの写真と文</h2>
        <p className="sub">店舗が自由に決めたもので、審査はしていません。問題があれば、店舗に直してもらうか、休止させてください。</p>
      </div>
      {images.length > 0 && <div className="photos">{images.map((u, i) => <a key={i} href={u} target="_blank" rel="noreferrer" aria-label={`${i + 1}枚目の写真を開く`}><ProductImage src={u} name="" /></a>)}</div>}
      {texts.map((t, i) => <p key={i} className="text">{t}</p>)}
    </section>
  );
}

function Decide({ shop, asking, onClose }: { shop: Shop; asking: Asking; onClose: () => void }) {
  const approve = useMutation(SellerService.method.approveShop, { meta: { done: "出店を承認しました" } });
  const setRate = useMutation(SellerService.method.setCommissionRate, { meta: { done: "手数料率を変えました" } });
  const reject = useMutation(SellerService.method.rejectShop, { meta: { done: "承認しないことを伝えました" } });
  const suspend = useMutation(SellerService.method.suspendShop, { meta: { done: "休止させました" } });
  const close = useMutation(SellerService.method.closeShop, { meta: { done: "退店させました" } });
  const [problem, setProblem] = useState<string>();
  const shopId = shop.id;
  const done = { onSuccess: onClose };
  const name = `「${shop.profile?.name}」`;
  const reason = (hint: string) => <Field label="理由" hint={hint}>{(p) => <textarea {...p} name="reason" required maxLength={500} />}</Field>;
  const rateField = (bps: number) => <Field label="販売手数料（%）" error={problem}>{(p) => <input {...p} name="rate" inputMode="decimal" defaultValue={String(bps / 100)} />}</Field>;
  const withRate = (f: FormData, apply: (commissionRateBps: number) => void) => {
    const rate = parsePercent(text(f, "rate"));
    if (rate === undefined) return setProblem("0から100までの数を、小数2桁までで入力してください");
    apply(rate);
  };
  switch (asking) {
    case "rate":
      return (
        <Ask title={`${name}の手数料率を変えますか？`} action="変える" pending={setRate.isPending} error={setRate.error} onClose={onClose} onSubmit={(f) => withRate(f, (commissionRateBps) => setRate.mutate({ shopId, commissionRateBps }, done))}>
          <p>これから成立する注文に使います。成立した注文の手数料は変わりません。</p>
          {rateField(shop.commissionRateBps)}
        </Ask>
      );
    case "approve":
      return (
        <Ask title={`${name}を承認しますか？`} action="承認する" pending={approve.isPending} error={approve.error} onClose={onClose} onSubmit={(f) => withRate(f, (commissionRateBps) => approve.mutate({ shopId, commissionRateBps }, done))}>
          {rateField(1000)}
        </Ask>
      );
    case "reject":
      return (
        <Ask title={`${name}を承認しませんか？`} action="承認しない" danger pending={reject.isPending} error={reject.error} onClose={onClose} onSubmit={(f) => reject.mutate({ shopId, reason: text(f, "reason") }, done)}>
          {reason("申し込んだ人に見えます")}
        </Ask>
      );
    case "suspend":
      return (
        <Ask title={`${name}を休止させますか？`} action="休止させる" danger pending={suspend.isPending} error={suspend.error} onClose={onClose} onSubmit={(f) => suspend.mutate({ shopId, reason: text(f, "reason") }, done)}>
          <p>お客さまの画面から商品が消えます。再開は、運営だけができます。</p>
          {reason("店舗に見えます")}
        </Ask>
      );
    case "close":
      return (
        <Ask title={`${name}を退店させますか？`} action="退店させる" danger pending={close.isPending} error={close.error} onClose={onClose} onSubmit={() => close.mutate({ shopId }, done)}>
          <p>すべての商品の販売を終えます。<b>元に戻せません。</b></p>
        </Ask>
      );
  }
}

function ShopProducts({ shopId }: { shopId: string }) {
  const products = useInfiniteQuery(CatalogService.method.listProducts, { shopId, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  return (
    <section className="panel">
      <h2>商品</h2>
      <Loaded query={products}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.products);
          if (list.length === 0) return <p className="sub">商品はまだありません。</p>;
          return (
            <>
              <table className="table">
                <thead><tr><th>商品</th><th>状態</th></tr></thead>
                <tbody>
                  {list.map((p) => (
                    <tr key={p.id}>
                      <td><span className="with-image"><ProductImage src={p.content?.imageUrls[0]} name={p.content?.name ?? ""} /><Link className="row" to={`products/${p.id}`}>{p.content?.name}</Link></span></td>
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
    </section>
  );
}
