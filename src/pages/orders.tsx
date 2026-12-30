import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { type Order, OrderService, OrderStatus, type SellerOrder, SellerOrderStatus } from "@nakamise/contracts/order/v1/order_service";
import { PaymentService, RefundStatus } from "@nakamise/contracts/payment/v1/payment_service";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { useMe } from "../app.tsx";
import { failureLabels, orderLabels, paymentLabels, refundLabels, returnLabels, returnReasons, sellerOrderLabel, sellerOrderLabels } from "../labels.ts";
import { statusOf, wordOf } from "../order-search.ts";
import { count, dateLabel, yen } from "../shared/format.ts";
import { Customizations } from "../shared/options.tsx";
import { Ask, Careful, Empty, Field, Head, Loaded, More, ProductImage, State, text } from "../shared/ui.tsx";

const statuses = [
  { value: "", text: "すべて" },
  ...[SellerOrderStatus.CONFIRMED, SellerOrderStatus.PREPARING, SellerOrderStatus.SHIPPED, SellerOrderStatus.DELIVERED, SellerOrderStatus.CANCELED].map((s) => ({ value: `s${s}`, text: sellerOrderLabels[s].text })),
  { value: `o${OrderStatus.AWAITING_PAYMENT}`, text: "支払い待ち" },
  { value: `o${OrderStatus.FAILED}`, text: "成立せず" },
];

const summary = (o: Order) => {
  const lines = o.sellerOrders.flatMap((s) => s.lines);
  return { name: `${lines[0]?.productName ?? ""}${lines.length > 1 ? ` ほか${lines.length - 1}種類` : ""}`, image: lines[0]?.imageUrl };
};

export function OrdersPage() {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  // 電話番号を入れることがあるので、URLには出さず、この画面の履歴にだけ持つ。
  const { state } = useLocation() as { state: { word?: string } | null };
  const word = state?.word ?? "";
  const get = (key: string) => search.get(key) ?? "";
  const [status, from, to, shopId, buyer] = ["status", "from", "to", "shop", "buyer"].map(get) as [string, string, string, string, string];
  const orders = useInfiniteQuery(OrderService.method.searchOrders, {
    ...wordOf(word), ...statusOf(status), placedFrom: from, placedTo: to, shopId, buyerSubject: buyer, pageToken: "",
  }, { pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined });
  const submit = (f: FormData) => {
    const next = new URLSearchParams();
    for (const key of ["status", "from", "to"]) if (text(f, key)) next.set(key, text(f, key));
    if (shopId) next.set("shop", shopId);
    if (buyer) next.set("buyer", buyer);
    void navigate(`?${next}`, { state: { word: text(f, "word") } });
  };
  return (
    <>
      <Head title="注文" />
      <form className="panel fields order-search" key={`${search}${word}`} onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
        <Field label="注文番号か、届け先の電話番号">{(f) => <input {...f} name="word" type="search" defaultValue={word} maxLength={40} autoComplete="off" />}</Field>
        <Field label="状態">{(f) => <select {...f} name="status" defaultValue={status}>{statuses.map((s) => <option key={s.value} value={s.value}>{s.text}</option>)}</select>}</Field>
        <Field label="注文した日" hint="いつから">{(f) => <input {...f} name="from" type="date" defaultValue={from} />}</Field>
        <Field label="注文した日" hint="いつまで">{(f) => <input {...f} name="to" type="date" defaultValue={to} />}</Field>
        <div className="actions"><button className="button">探す</button>{(word || search.size > 0) && <Link className="button quiet" to="/orders">条件を消す</Link>}</div>
      </form>
      {(shopId || buyer) && <p className="notice">{buyer ? "1人のお客さまの注文" : "1つの店舗の注文"}だけを出しています。</p>}
      <Loaded query={orders}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.orders);
          if (list.length === 0) return <Empty title="合う注文はありません" />;
          return (
            <>
              <table className="table">
                <thead><tr><th>商品</th><th>注文番号</th><th>注文日時</th><th>店舗</th><th className="num">支払額</th><th>状態</th></tr></thead>
                <tbody>
                  {list.map((o) => {
                    const { name, image } = summary(o);
                    return (
                      <tr key={o.id}>
                        <td><span className="with-image"><ProductImage src={image} name={name} /><Link className="row" to={`/orders/${o.id}`}>{name}</Link></span></td>
                        <td className="keep" data-label="注文番号">{o.number}</td>
                        <td>{dateLabel(o.placedAt)}</td>
                        <td>{o.sellerOrders.map((s) => s.shopName).join("、")}</td>
                        <td className="num">{yen(o.totalYen)}</td>
                        <td><span className="states">{orderLabels(o).map((l) => <State key={l.text} label={l} />)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <More query={orders} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

const cancelable = (s: SellerOrder) => s.status === SellerOrderStatus.CONFIRMED || s.status === SellerOrderStatus.PREPARING;

export function OrderPage() {
  const { orderId = "" } = useParams();
  const { can } = useMe();
  const [target, setTarget] = useState<SellerOrder>();
  // 開くたびに、見たことが記録に残る。画面を行き来しただけでは取り直さない。
  const order = useQuery(OrderService.method.inspectOrder, { orderId }, { staleTime: 60_000, refetchOnWindowFocus: false });
  const cancel = useMutation(OrderService.method.cancelShopOrder, { meta: { done: "注文を取り消しました" } });
  const close = () => { setTarget(undefined); cancel.reset(); };
  return (
    <Loaded query={order}>
      {({ order: o, paymentId }) => {
        if (!o) return null;
        const a = o.shippingAddress;
        return (
          <>
            <Head title={`注文 ${o.number}`} back={{ to: "/orders", text: "注文を探す" }}><span className="states">{orderLabels(o).map((l) => <State key={l.text} label={l} />)}</span></Head>
            {o.status === OrderStatus.FAILED && <p className="notice warn banner">この注文は成立していません。理由: {failureLabels[o.failureReason]}</p>}
            <div className="split">
              <div className="stack">{o.sellerOrders.map((s) => <ShopPart key={s.id} order={s} />)}</div>
              <aside className="stack">
                <section className="panel">
                  <h2>お客さま</h2>
                  <dl className="pairs">
                    {a && <>
                      <div><dt>お名前</dt><dd>{a.recipientName} さま</dd></div>
                      <div><dt>お届け先</dt><dd>〒{a.postalCode.slice(0, 3)}-{a.postalCode.slice(3)}<br />{a.prefecture}{a.addressLine1}<br />{a.addressLine2}</dd></div>
                      <div><dt>電話番号</dt><dd>{a.phoneNumber}</dd></div>
                    </>}
                    <div><dt>注文日時</dt><dd>{dateLabel(o.placedAt)}</dd></div>
                  </dl>
                  <p className="below"><Link to={`/orders?buyer=${encodeURIComponent(o.buyerSubject)}`}>この人の注文をすべて見る</Link></p>
                </section>
                {paymentId && <PaymentPart id={paymentId} order={o} />}
              </aside>
            </div>
            {can() && <Careful items={o.sellerOrders.filter(cancelable).map((s) => ({ text: "店舗が発送できないときなどに使います。この店舗の分を返金します。", action: `${s.shopName}の分を取り消す`, onClick: () => setTarget(s) }))} />}
            {target && (
              <Ask title={`${target.shopName}の分を取り消しますか？`} action="取り消して返金する" danger pending={cancel.isPending} error={cancel.error} onClose={close}
                onSubmit={(f) => cancel.mutate({ shopId: target.shopId, sellerOrderId: target.id, reason: text(f, "reason") }, { onSuccess: close })}>
                <p>お客さまへ返金し、在庫を戻します。店舗とお客さまにはメールで知らせます。元に戻せません。</p>
                <Field label="理由" hint="お客さまにも見えます">{(p) => <textarea {...p} name="reason" required maxLength={200} />}</Field>
              </Ask>
            )}
          </>
        );
      }}
    </Loaded>
  );
}

/** 1つの店舗の分。 */
function ShopPart({ order: s }: { order: SellerOrder }) {
  const d = s.delivery;
  return (
    <section className="panel stack">
      <header className="head"><h2><Link to={`/shops/${s.shopId}`}>{s.shopName}</Link></h2><State label={sellerOrderLabel(s)} /></header>
      {s.cancelReason && <p className="notice">取り消した理由: {s.cancelReason}</p>}
      <table className="table">
        <thead><tr><th>商品</th><th className="num">単価</th><th className="num">数量</th><th className="num">小計</th></tr></thead>
        <tbody>
          {s.lines.map((l) => (
            <tr key={l.skuId}>
              <td>
                <span className="with-image"><ProductImage src={l.imageUrl} name={l.productName} /><span><Link to={`/shops/${s.shopId}/products/${l.productId}`}><b>{l.productName}</b></Link>{l.skuName && <><br /><span className="sub">{l.skuName}</span></>}</span></span>
                <Customizations line={l} />
              </td>
              <td className="num" data-label="単価">{yen(l.unitPriceYen)}</td>
              <td className="num" data-label="数量">{count(l.quantity)}</td>
              <td className="num" data-label="小計">{yen(l.amountYen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="pairs">
        <div><dt>送料</dt><dd>{yen(s.shippingFeeYen)}</dd></div>
        {s.discountYen > 0n && <div><dt>店舗のクーポン</dt><dd>{yen(-s.discountYen)}</dd></div>}
        <div className="sum"><dt>店舗の売上（税込）</dt><dd>{yen(s.totalYen)}</dd></div>
        {s.mallDiscountYen > 0n && <div><dt>モールのクーポン</dt><dd>{yen(-s.mallDiscountYen)}</dd></div>}
        {s.points > 0n && <div><dt>使ったポイント</dt><dd>{count(s.points)}</dd></div>}
        {s.refundedYen > 0n && <div><dt>返金した額</dt><dd>{yen(s.refundedYen)}</dd></div>}
        {s.shipBy && <div><dt>発送の期限</dt><dd>{s.shipBy.replaceAll("-", "/")}</dd></div>}
        {d && <div><dt>発送</dt><dd>{dateLabel(d.shippedAt)}<br />{d.carrierName} {d.trackingUrl ? <a href={d.trackingUrl} target="_blank" rel="noreferrer">{d.trackingNumber}</a> : d.trackingNumber || "追跡なし"}</dd></div>}
        {d?.deliveredAt && <div><dt>配達</dt><dd>{dateLabel(d.deliveredAt)}</dd></div>}
      </dl>
      {s.returns.map((r) => (
        <div key={r.id}>
          <h3>返品 <State label={returnLabels[r.status]} /></h3>
          <dl className="pairs">
            <div><dt>商品</dt><dd>{r.lines.map((l) => <span className="block" key={l.skuId}>{s.lines.find((v) => v.skuId === l.skuId)?.productName} {count(l.quantity)}点</span>)}</dd></div>
            <div><dt>理由</dt><dd>{returnReasons[r.reason]}<br /><span className="text">{r.detail}</span></dd></div>
            <div><dt>申し込み</dt><dd>{dateLabel(r.requestedAt)}</dd></div>
            {r.shopNote && <div><dt>店舗からの連絡</dt><dd className="text">{r.shopNote}</dd></div>}
            {r.refundYen > 0n && <div><dt>返金</dt><dd>{yen(r.refundYen)}</dd></div>}
            {r.refundPoints > 0n && <div><dt>戻したポイント</dt><dd>{count(r.refundPoints)}</dd></div>}
          </dl>
        </div>
      ))}
    </section>
  );
}

/** 決済と返金の記録。自動で返金できなかったものは、ここで見つける。 */
function PaymentPart({ id, order: o }: { id: string; order: Order }) {
  const payment = useQuery(PaymentService.method.getPayment, { paymentId: id }, {
    refetchInterval: (q) => (q.state.data?.payment?.refunds.some((r) => r.status === RefundStatus.PENDING) ? 5_000 : false),
  });
  return (
    <section className="panel">
      <h2>支払い</h2>
      <Loaded query={payment}>
        {({ payment: p }) => p && (
          <>
            <dl className="pairs">
              <div><dt>カード</dt><dd><State label={paymentLabels[p.status]} /></dd></div>
              <div className="sum"><dt>支払額</dt><dd>{yen(p.amountYen)}</dd></div>
              {o.couponName && <div><dt>クーポン</dt><dd>{o.couponName}</dd></div>}
              {p.refunds.map((r) => (
                <div key={r.id}>
                  <dt>{r.returnId ? "返品の返金" : "取消の返金"}<br /><span className="sub">{dateLabel(r.createdAt)}</span></dt>
                  <dd>{yen(r.amountYen)}<br /><State label={refundLabels[r.status]} /></dd>
                </div>
              ))}
            </dl>
            {p.refunds.some((r) => r.status === RefundStatus.FAILED) && <p className="error below" role="alert">自動で返金できなかったものがあります。決済代行会社の画面で確かめて、お客さまに連絡してください。</p>}
          </>
        )}
      </Loaded>
    </section>
  );
}
