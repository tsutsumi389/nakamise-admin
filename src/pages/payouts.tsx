import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { SellerService } from "@nakamise/contracts/seller/v1/seller_service";
import { SettlementService, SettlementStatus } from "@nakamise/contracts/settlement/v1/settlement_service";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useMe } from "../app.tsx";
import { settlementLabels } from "../labels.ts";
import { count, dayLabel, yen } from "../shared/format.ts";
import { Statement } from "../shared/statement.tsx";
import { Ask, Empty, Head, Loaded, More, Next, PrintButton, Problem, State } from "../shared/ui.tsx";
import { ShopName } from "./shop-name.tsx";

const filters = [
  { status: SettlementStatus.UNSPECIFIED, text: "すべて" },
  ...[SettlementStatus.CLOSED, SettlementStatus.FAILED, SettlementStatus.PAYING, SettlementStatus.PAID, SettlementStatus.CARRIED_OVER]
    .map((status) => ({ status, text: settlementLabels[status].text })),
];

export function PayoutsPage() {
  const { can } = useMe();
  const [search] = useSearchParams();
  const [closing, setClosing] = useState(false);
  const status = Number(search.get("status") ?? 0) as SettlementStatus;
  const close = useMutation(SettlementService.method.closeSettlements);
  const settlements = useInfiniteQuery(SettlementService.method.listSettlements, { status, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined, refetchInterval: 30_000,
  });
  return (
    <>
      <Head title="出店者への支払い">
        {can("accountant") && <button className="button quiet" onClick={() => { close.reset(); setClosing(true); }}>いま締める</button>}
      </Head>
      {close.data && <p className="notice banner" role="status">{close.data.closed ? `${count(close.data.closed)}店舗の売上を締めました。` : "締める売上はありませんでした。"}</p>}
      <nav className="tabs" aria-label="状態で絞る">
        {filters.map((f) => <Link key={f.status} to={f.status ? `?status=${f.status}` : "?"} aria-current={status === f.status ? "page" : undefined}>{f.text}</Link>)}
      </nav>
      <Loaded query={settlements}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.settlements);
          if (list.length === 0) return <Empty title="支払いはありません"><p>毎月1日に、前の月までの売上を店舗ごとに締めます。</p></Empty>;
          return (
            <>
              <table className="table">
                <thead><tr><th>店舗</th><th>締めた日</th><th className="num">売上</th><th className="num">返金</th><th className="num">手数料</th><th className="num">支払額</th><th>状態</th></tr></thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <td><Link className="row" to={`/payouts/${s.shopId}/${s.id}`}><ShopName id={s.shopId} /></Link></td>
                      <td className="keep">{dayLabel(s.cutoffAt)}</td>
                      <td className="num" data-label="売上">{yen(s.salesYen)}</td>
                      <td className="num" data-label="返金">{yen(-s.refundYen)}</td>
                      <td className="num" data-label="手数料">{yen(-s.commissionYen)}</td>
                      <td className="num" data-label="支払額"><b>{yen(s.payoutYen)}</b></td>
                      <td><State label={settlementLabels[s.status]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <More query={settlements} />
            </>
          );
        }}
      </Loaded>
      {closing && (
        <Ask title="いま、売上を締めますか？" action="締める" pending={close.isPending} error={close.error} onClose={() => setClosing(false)} onSubmit={() => close.mutate({}, { onSuccess: () => setClosing(false) })}>
          <p>配達から返品の期間が過ぎた売上を、すべての店舗で締めます。毎月1日を待たずに支払うときに使います。締めは取り消せません。</p>
        </Ask>
      )}
    </>
  );
}

export function PayoutPage() {
  const { shopId = "", settlementId = "" } = useParams();
  const { can } = useMe();
  const [asking, setAsking] = useState(false);
  const shop = useQuery(SellerService.method.getShop, { shopId });
  const approve = useMutation(SettlementService.method.approveSettlement, { meta: { done: "支払いを認めました" } });
  const retry = useMutation(SettlementService.method.retryPayout, { meta: { done: "もう一度送金を始めました" } });
  const settlement = useQuery(SettlementService.method.getSettlement, { shopId, settlementId }, {
    refetchInterval: (q) => (q.state.data?.settlement?.status === SettlementStatus.PAYING ? 2_000 : false),
  });
  const profile = shop.data?.shop?.profile;
  return (
    <Loaded query={settlement}>
      {(d) => {
        const s = d.settlement;
        if (!s) return null;
        return (
          <>
            <Head title={`${profile?.name ?? ""}　${dayLabel(s.cutoffAt)}の締め`} back={{ to: "/payouts", text: "出店者への支払い" }}>
              <State label={settlementLabels[s.status]} />
              {can("accountant") && s.status === SettlementStatus.FAILED && <button className="button" disabled={retry.isPending} onClick={() => retry.mutate({ shopId, settlementId })}>もう一度送金する</button>}
              <PrintButton />
            </Head>
            {can("accountant") && s.status === SettlementStatus.CLOSED && (
              <div className="banner"><Next title={`${yen(s.payoutYen)}の支払いを認める`} actions={<button className="button" onClick={() => setAsking(true)}>支払いを認める</button>}><p className="sub">下の明細を確かめてください。認めると、店舗へ送金します。</p></Next></div>
            )}
            {s.status === SettlementStatus.FAILED && <p className="notice warn banner">決済代行会社に送金を断られました。口座の登録と、送金できる最低の額を確かめてから、もう一度送金してください。</p>}
            <Problem error={retry.error} />
            <Statement data={d} to={profile?.legalName ?? ""} />
            {asking && (
              <Ask title={`${yen(s.payoutYen)}の支払いを認めますか？`} action="認めて送金する" pending={approve.isPending} error={approve.error} onClose={() => setAsking(false)} onSubmit={() => approve.mutate({ shopId, settlementId }, { onSuccess: () => setAsking(false) })}>
                <p>「{profile?.name}」へ送金します。送金は取り消せません。</p>
              </Ask>
            )}
          </>
        );
      }}
    </Loaded>
  );
}
