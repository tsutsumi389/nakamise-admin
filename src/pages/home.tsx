import { useQuery } from "@connectrpc/connect-query";
import { CatalogService } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService, ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { Link } from "react-router";
import { reviewPageSize, useMe } from "../app.tsx";
import { dateLabel } from "../shared/format.ts";
import { Head, Loaded, ProductImage } from "../shared/ui.tsx";

const shown = 8;

export function HomePage() {
  const { can } = useMe();
  const shops = useQuery(SellerService.method.listShops, { status: ShopStatus.APPLIED, pageSize: reviewPageSize });
  const products = useQuery(CatalogService.method.listProductsForReview, { pageSize: reviewPageSize }, { enabled: can("product_reviewer") });
  return (
    <>
      <Head title="審査待ち" />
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
            <h2>商品</h2>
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
      </div>
    </>
  );
}
