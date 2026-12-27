import { useQuery } from "@connectrpc/connect-query";
import { CatalogService } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService, ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { SettlementService, SettlementStatus } from "@nakamise/contracts/settlement/v1/settlement_service";
import { SupportService, ThreadStatus } from "@nakamise/contracts/support/v1/support_service";
import { Link } from "react-router";
import { reviewPageSize, useMe } from "../app.tsx";
import { reportReasons } from "../labels.ts";
import { dateLabel, yen } from "../shared/format.ts";
import { Head, Loaded, ProductImage } from "../shared/ui.tsx";
import { ShopName } from "./shop-name.tsx";

const shown = 8;

export function HomePage() {
  const { can } = useMe();
  const shops = useQuery(SellerService.method.listShops, { status: ShopStatus.APPLIED, pageSize: reviewPageSize });
  const products = useQuery(CatalogService.method.listProductsForReview, { pageSize: reviewPageSize }, { enabled: can("product_reviewer") });
  const payouts = useQuery(SettlementService.method.listSettlements, { status: SettlementStatus.CLOSED, pageSize: reviewPageSize }, { enabled: can("accountant") });
  const consultations = useQuery(SupportService.method.listThreads, { status: ThreadStatus.ESCALATED, pageSize: reviewPageSize }, { enabled: can("support") });
  const reports = useQuery(SupportService.method.listReports, { pageSize: reviewPageSize }, { enabled: can("support", "product_reviewer") });
  return (
    <>
      <Head title="対応待ち" />
      <div className="columns">
        <section className="panel">
          <h2>出店の申込</h2>
          <Loaded query={shops}>
            {(d) => d.shops.length === 0 ? <p className="sub">審査を待つ申込はありません。</p> : (
              <ul className="queue">
                {d.shops.slice(0, shown).map((s) => <li key={s.id}><Link to={`/shops/${s.id}`}><b>{s.profile?.name}</b><span className="sub">{dateLabel(s.createdAt)}</span></Link></li>)}
                {d.shops.length > shown && <li><Link to={`/shops?status=${ShopStatus.APPLIED}`}>すべて見る</Link></li>}
              </ul>
            )}
          </Loaded>
        </section>
        {can("product_reviewer") && (
          <section className="panel">
            <h2>商品の審査</h2>
            <Loaded query={products}>
              {(d) => d.products.length === 0 ? <p className="sub">審査を待つ商品はありません。</p> : (
                <ul className="queue">
                  {d.products.slice(0, shown).map((p) => <li key={p.id}><Link to={`/shops/${p.shopId}/products/${p.id}`}><span className="with-image"><ProductImage src={p.content?.imageUrls[0]} name={p.content?.name ?? ""} /><b>{p.content?.name}</b></span></Link></li>)}
                  {d.products.length > shown && <li><Link to="/products">すべて見る</Link></li>}
                </ul>
              )}
            </Loaded>
          </section>
        )}
        {can("support") && (
          <section className="panel">
            <h2>お客さまと店舗の相談</h2>
            <Loaded query={consultations}>
              {(d) => d.threads.length === 0 ? <p className="sub">対応を待つ相談はありません。</p> : (
                <ul className="queue">
                  {d.threads.slice(0, shown).map((t) => <li key={t.id}><Link to={`/consultations/${t.id}`}><b>{t.subject}</b><span className="sub">{t.shopName}</span></Link></li>)}
                  {d.threads.length > shown && <li><Link to="/consultations">すべて見る</Link></li>}
                </ul>
              )}
            </Loaded>
          </section>
        )}
        {can("support", "product_reviewer") && (
          <section className="panel">
            <h2>商品の通報</h2>
            <Loaded query={reports}>
              {(d) => d.reports.length === 0 ? <p className="sub">対応を待つ通報はありません。</p> : (
                <ul className="queue">
                  {d.reports.slice(0, shown).map((r) => <li key={r.id}><Link to="/reports"><b>{r.productName}</b><span className="sub">{reportReasons[r.reason]}</span></Link></li>)}
                  {d.reports.length > shown && <li><Link to="/reports">すべて見る</Link></li>}
                </ul>
              )}
            </Loaded>
          </section>
        )}
        {can("accountant") && (
          <section className="panel">
            <h2>支払いの承認</h2>
            <Loaded query={payouts}>
              {(d) => d.settlements.length === 0 ? <p className="sub">承認を待つ支払いはありません。</p> : (
                <ul className="queue">
                  {d.settlements.slice(0, shown).map((s) => <li key={s.id}><Link to={`/payouts/${s.shopId}/${s.id}`}><b><ShopName id={s.shopId} /></b><span>{yen(s.payoutYen)}</span></Link></li>)}
                  {d.settlements.length > shown && <li><Link to={`/payouts?status=${SettlementStatus.CLOSED}`}>すべて見る</Link></li>}
                </ul>
              )}
            </Loaded>
          </section>
        )}
      </div>
    </>
  );
}
