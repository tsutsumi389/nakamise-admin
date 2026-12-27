import { useQuery } from "@connectrpc/connect-query";
import { AnalyticsService } from "@nakamise/contracts/analytics/v1/analytics_service";
import { Link } from "react-router";
import { count, yen } from "../shared/format.ts";
import { Report, usePeriod } from "../shared/report.tsx";
import { Head, Loaded } from "../shared/ui.tsx";

export function AnalyticsPage() {
  const { period, tabs } = usePeriod();
  const report = useQuery(AnalyticsService.method.getMallReport, { period });
  return (
    <>
      <Head title="分析" />
      {tabs}
      <Loaded query={report}>
        {(d) => (
          <Report {...d} mall product={(p) => <Link to={`/shops/${p.shopId}/products/${p.productId}`}>{p.productName}</Link>}>
            {d.shops.length > 0 && (
              <section className="panel">
                <h2>店舗ごとの売上</h2>
                <table className="table">
                  <thead><tr><th>店舗</th><th className="num">注文</th><th className="num">売上</th><th className="num">取消と返品</th></tr></thead>
                  <tbody>
                    {d.shops.map((s) => (
                      <tr key={s.shopId}>
                        <td><Link to={`/shops/${s.shopId}`}>{s.shopName}</Link></td>
                        <td className="num" data-label="注文">{count(s.orders)}</td>
                        <td className="num" data-label="売上">{yen(s.salesYen)}</td>
                        <td className="num" data-label="取消と返品">{yen(s.refundYen)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </Report>
        )}
      </Loaded>
    </>
  );
}
