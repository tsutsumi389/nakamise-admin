import { useQuery } from "@connectrpc/connect-query";
import { CatalogService } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService, ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { SettlementService, SettlementStatus } from "@nakamise/contracts/settlement/v1/settlement_service";
import { SupportService, ThreadStatus } from "@nakamise/contracts/support/v1/support_service";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { reviewPageSize, useMe } from "../app.tsx";
import { reportReasons } from "../labels.ts";
import { dateLabel, yen } from "../shared/format.ts";
import { Head, Icon, Loaded, ProductImage } from "../shared/ui.tsx";
import { ShopName } from "./shop-name.tsx";

const shown = 8;

type Row = { key: string; to: string; name: ReactNode; note: ReactNode; image?: { src: string | undefined; name: string } };
type Queue = { title: string; show: boolean; query: { data: unknown; error: unknown; refetch: () => unknown }; all: string; rows: Row[] | undefined };

export function HomePage() {
  const { can } = useMe();
  const shops = useQuery(SellerService.method.listShops, { status: ShopStatus.APPLIED, pageSize: reviewPageSize });
  const products = useQuery(CatalogService.method.listProductsForReview, { pageSize: reviewPageSize }, { enabled: can("product_reviewer") });
  const payouts = useQuery(SettlementService.method.listSettlements, { status: SettlementStatus.CLOSED, pageSize: reviewPageSize }, { enabled: can("accountant") });
  const consultations = useQuery(SupportService.method.listThreads, { status: ThreadStatus.ESCALATED, pageSize: reviewPageSize }, { enabled: can("support") });
  const reports = useQuery(SupportService.method.listReports, { pageSize: reviewPageSize }, { enabled: can("support", "product_reviewer") });
  const queues: Queue[] = [
    { title: "出店の申込", show: true, query: shops, all: `/shops?status=${ShopStatus.APPLIED}`, rows: shops.data?.shops.map((s) => ({ key: s.id, to: `/shops/${s.id}`, name: s.profile?.name, note: dateLabel(s.createdAt) })) },
    { title: "商品の審査", show: can("product_reviewer"), query: products, all: "/products", rows: products.data?.products.map((p) => ({ key: p.id, to: `/shops/${p.shopId}/products/${p.id}`, name: p.content?.name, image: { src: p.content?.imageUrls[0], name: p.content?.name ?? "" }, note: <ShopName id={p.shopId} /> })) },
    { title: "お客さまと店舗の相談", show: can("support"), query: consultations, all: "/consultations", rows: consultations.data?.threads.map((t) => ({ key: t.id, to: `/consultations/${t.id}`, name: t.subject, note: t.shopName })) },
    { title: "商品の通報", show: can("support", "product_reviewer"), query: reports, all: "/reports", rows: reports.data?.reports.map((r) => ({ key: r.id, to: "/reports", name: r.productName, note: reportReasons[r.reason] })) },
    { title: "支払いの承認", show: can("accountant"), query: payouts, all: `/payouts?status=${SettlementStatus.CLOSED}`, rows: payouts.data?.settlements.map((s) => ({ key: s.id, to: `/payouts/${s.shopId}/${s.id}`, name: <ShopName id={s.shopId} />, note: yen(s.payoutYen) })) },
  ];
  const mine = queues.filter((q) => q.show);
  const waiting = mine.filter((q) => !q.rows || q.rows.length > 0);
  const clear = mine.filter((q) => q.rows?.length === 0);
  return (
    <div className="stack">
      <Head title="対応待ち" />
      {waiting.length > 0 && (
        <div className="columns">
          {waiting.map((q) => (
            <section className="panel" key={q.title}>
              <h2>{q.title}{q.rows && <span className="tally">{q.rows.length >= reviewPageSize ? `${reviewPageSize}+` : q.rows.length}件</span>}</h2>
              <Loaded query={q.query}>
                {() => (
                  <ul className="queue">
                    {q.rows?.slice(0, shown).map((r) => (
                      <li key={r.key}><Link to={r.to}><span className="with-image">{r.image && <ProductImage {...r.image} />}<b>{r.name}</b></span><span className="sub">{r.note}</span><Icon name="arrow" /></Link></li>
                    ))}
                    {(q.rows?.length ?? 0) > shown && <li><Link to={q.all}>すべて見る<Icon name="arrow" /></Link></li>}
                  </ul>
                )}
              </Loaded>
            </section>
          ))}
        </div>
      )}
      {clear.length > 0 && <p className="calm"><Icon name="check" /><span>{waiting.length === 0 ? "対応を待っているものはありません。" : `${clear.map((q) => q.title).join("、")}は、対応待ちがありません。`}</span></p>}
    </div>
  );
}
