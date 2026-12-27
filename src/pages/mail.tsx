import { useInfiniteQuery } from "@connectrpc/connect-query";
import { MessageStatus, NotificationService, RecipientKind } from "@nakamise/contracts/notification/v1/notification_service";
import { Link, useSearchParams } from "react-router";
import { mailLabels } from "../labels.ts";
import { count, dateLabel } from "../shared/format.ts";
import { Empty, Head, Loaded, More, State } from "../shared/ui.tsx";

const filters = [
  { status: MessageStatus.UNSPECIFIED, text: "すべて" },
  { status: MessageStatus.FAILED, text: "送れなかった" },
  { status: MessageStatus.PENDING, text: "送信待ち" },
];

export function MailPage() {
  const [search] = useSearchParams();
  const status = Number(search.get("status") ?? 0) as MessageStatus;
  const messages = useInfiniteQuery(NotificationService.method.listMessages, { status, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined, refetchInterval: 30_000,
  });
  return (
    <>
      <Head title="メールの記録" />
      <nav className="tabs" aria-label="状態で絞る">
        {filters.map((f) => <Link key={f.status} to={f.status ? `?status=${f.status}` : "?"} aria-current={status === f.status ? "page" : undefined}>{f.text}</Link>)}
      </nav>
      <Loaded query={messages}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.messages);
          if (list.length === 0) return <Empty title="メールはありません" />;
          return (
            <>
              <table className="table">
                <thead><tr><th>内容</th><th>送り先</th><th>受け付けた日時</th><th className="num">試した回数</th><th>状態</th></tr></thead>
                <tbody>
                  {list.map((m) => (
                    <tr key={m.id}>
                      <td><b>{m.title}</b></td>
                      <td>{m.recipientKind === RecipientKind.SHOP ? <Link to={`/shops/${m.recipientId}`}>店舗</Link> : "お客さま"}</td>
                      <td>{dateLabel(m.createdAt)}</td>
                      <td className="num" data-label="試した回数">{count(m.attempts)}</td>
                      <td><State label={mailLabels[m.status]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <More query={messages} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}
