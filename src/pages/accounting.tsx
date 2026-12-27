import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { Account, AccountingService } from "@nakamise/contracts/accounting/v1/accounting_service";
import { useSearchParams } from "react-router";
import { accountLabels, discrepancyLabels, journalLabels } from "../labels.ts";
import { recentMonths } from "../months.ts";
import { dateLabel, yen } from "../shared/format.ts";
import { Empty, Figures, Head, Loaded, More, Problem } from "../shared/ui.tsx";
import { ShopName } from "./shop-name.tsx";

export function AccountingPage() {
  const balances = useQuery(AccountingService.method.getBalances, {}, { refetchInterval: 30_000 });
  return (
    <div className="stack">
      <Head title="会計" />
      <Loaded query={balances}>
        {(b) => (
          <Figures items={[
            { label: accountLabels[Account.PROVIDER_RECEIVABLE], value: yen(b.providerReceivableYen), note: "決済代行会社が持っているお金" },
            { label: accountLabels[Account.SHOP_DEPOSIT], value: yen(b.shopDepositYen), note: "これから出店者に渡すお金" },
            { label: accountLabels[Account.COMMISSION_REVENUE], value: yen(b.commissionRevenueYen), note: "モールの収入（税抜き）" },
            { label: accountLabels[Account.CONSUMPTION_TAX], value: yen(b.consumptionTaxYen), note: "手数料に含まれる消費税" },
            { label: accountLabels[Account.PROMOTION_EXPENSE], value: yen(b.promotionExpenseYen), note: "モールのクーポンとポイントの負担" },
          ]} />
        )}
      </Loaded>
      <Discrepancies />
      <Journal />
      <Loaded query={balances}>
        {(b) => (
          <section className="panel">
            <h2>店舗ごとの預り金</h2>
            {b.shops.length === 0 ? <p className="sub">預かっているお金はありません。</p> : (
              <table className="table">
                <thead><tr><th>店舗</th><th className="num">預り金</th></tr></thead>
                <tbody>{b.shops.map((s) => <tr key={s.shopId}><td><ShopName id={s.shopId} /></td><td className="num">{yen(s.depositYen)}</td></tr>)}</tbody>
              </table>
            )}
          </section>
        )}
      </Loaded>
    </div>
  );
}

function Discrepancies() {
  const found = useQuery(AccountingService.method.listDiscrepancies, {}, { refetchInterval: 30_000 });
  return (
    <section className="panel">
      <h2>お金の突き合わせ</h2>
      <Loaded query={found}>
        {(d) => {
          if (!d.checkedAt) return <p className="sub">まだ突き合わせていません。</p>;
          const checked = <p className="sub">{dateLabel(d.checkedAt)}に、直近7日の入金、返金、送金を、決済代行会社の記録と会計の記録で確かめました。</p>;
          if (d.discrepancies.length === 0) return <><p><b>違いはありません。</b></p>{checked}</>;
          return (
            <>
              <p className="notice warn banner">{d.discrepancies.length}件の違いがあります。</p>
              <table className="table">
                <thead><tr><th>違い</th><th>取引</th><th>日時</th><th className="num">nakamise の記録</th><th className="num">相手の記録</th></tr></thead>
                <tbody>
                  {d.discrepancies.map((x) => (
                    <tr key={`${x.kind}-${x.reference}`}>
                      <td><b>{discrepancyLabels[x.kind]}</b></td>
                      <td className="sub">{x.reference}</td>
                      <td>{dateLabel(x.occurredAt)}</td>
                      <td className="num" data-label="nakamise">{x.recordedYen ? yen(x.recordedYen) : "なし"}</td>
                      <td className="num" data-label="相手">{x.otherYen ? yen(x.otherYen) : "なし"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {checked}
            </>
          );
        }}
      </Loaded>
    </section>
  );
}

function Journal() {
  const months = recentMonths(new Date());
  const [search, setSearch] = useSearchParams();
  const month = months.find((m) => m.value === search.get("month"))?.value ?? months[0]?.value ?? "";
  const journal = useInfiniteQuery(AccountingService.method.listJournal, { month, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  const save = useMutation(AccountingService.method.exportJournal, { onSuccess: (d) => download(d.csv, `nakamise-journal-${month}.csv`) });
  return (
    <section className="panel">
      <header className="head">
        <h2>仕訳</h2>
        <div className="actions">
          <select className="month" aria-label="月" value={month} onChange={(e) => setSearch({ month: e.target.value })}>
            {months.map((m) => <option key={m.value} value={m.value}>{m.text}</option>)}
          </select>
          <button className="button quiet" disabled={save.isPending} onClick={() => save.mutate({ month })}>CSV で保存する</button>
        </div>
      </header>
      <Problem error={save.error} />
      <Loaded query={journal}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.entries);
          if (list.length === 0) return <Empty title="この月の仕訳はありません" />;
          return (
            <>
              <table className="table">
                <thead><tr><th>種類</th><th>日時</th><th>借方</th><th>貸方</th><th>店舗</th><th className="num">金額</th></tr></thead>
                <tbody>
                  {list.map((e) => (
                    <tr key={e.id}>
                      <td className="keep"><b>{journalLabels[e.kind]}</b></td>
                      <td>{dateLabel(e.occurredAt)}</td>
                      <td className="keep" data-label="借方">{accountLabels[e.debit]}</td>
                      <td className="keep" data-label="貸方">{accountLabels[e.credit]}</td>
                      <td><ShopName id={e.shopId} /></td>
                      <td className="num">{yen(e.amountYen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <More query={journal} />
            </>
          );
        }}
      </Loaded>
    </section>
  );
}

/** 表計算ソフトが日本語を読めるよう、先頭に UTF-8 の印を付ける。 */
function download(csv: string, name: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
