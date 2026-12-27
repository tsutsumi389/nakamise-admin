import { useInfiniteQuery, useMutation } from "@connectrpc/connect-query";
import { type Report, SupportService } from "@nakamise/contracts/support/v1/support_service";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { reportReasons } from "../labels.ts";
import { dateLabel } from "../shared/format.ts";
import { Ask, Empty, Field, Head, Loaded, More, text } from "../shared/ui.tsx";
import { ShopName } from "./shop-name.tsx";

/** お客さまからの、問題のある商品の知らせ。 */
export function ReportsPage() {
  const [search] = useSearchParams();
  const resolved = search.has("resolved");
  const [target, setTarget] = useState<Report>();
  const resolve = useMutation(SupportService.method.resolveReport, { meta: { done: "対応済みにしました" } });
  const reports = useInfiniteQuery(SupportService.method.listReports, { resolved, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined, refetchInterval: 30_000,
  });
  return (
    <>
      <Head title="商品の通報" />
      <nav className="tabs" aria-label="状態で絞る">
        <Link to="?" aria-current={resolved ? undefined : "page"}>対応待ち</Link>
        <Link to="?resolved" aria-current={resolved ? "page" : undefined}>対応済み</Link>
      </nav>
      <Loaded query={reports}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.reports);
          if (list.length === 0) return <Empty title="通報はありません" />;
          return (
            <div className="stack">
              {list.map((r) => (
                <section className="panel" key={r.id}>
                  <h2><Link to={`/shops/${r.shopId}/products/${r.productId}`}>{r.productName}</Link></h2>
                  <dl className="pairs">
                    <div><dt>理由</dt><dd><b>{reportReasons[r.reason]}</b></dd></div>
                    <div><dt>くわしい内容</dt><dd className="text">{r.detail}</dd></div>
                    <div><dt>店舗</dt><dd><ShopName id={r.shopId} /></dd></div>
                    <div><dt>届いた日時</dt><dd>{dateLabel(r.reportedAt)}</dd></div>
                    {r.note && <div><dt>対応の記録</dt><dd className="text">{r.note}</dd></div>}
                  </dl>
                  {!r.resolved && <div className="actions report-actions"><button className="button quiet" onClick={() => setTarget(r)}>対応済みにする</button></div>}
                </section>
              ))}
              <More query={reports} />
            </div>
          );
        }}
      </Loaded>
      {target && (
        <Ask title="対応済みにしますか？" action="記録する" pending={resolve.isPending} error={resolve.error} onClose={() => { resolve.reset(); setTarget(undefined); }}
          onSubmit={(f) => resolve.mutate({ reportId: target.id, note: text(f, "note") }, { onSuccess: () => setTarget(undefined) })}>
          <p>販売を止めるときは、先に商品を開いて止めてください。この操作では止まりません。</p>
          <Field label="対応の記録" hint="運営だけが読めます">{(p) => <textarea {...p} name="note" required maxLength={1000} />}</Field>
        </Ask>
      )}
    </>
  );
}
