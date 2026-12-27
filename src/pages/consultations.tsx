import { useMutation } from "@connectrpc/connect-query";
import { Party, SupportService, type Thread, ThreadStatus } from "@nakamise/contracts/support/v1/support_service";
import { useState } from "react";
import { useParams } from "react-router";
import { ThreadList, ThreadView } from "../shared/threads.tsx";
import { Ask, Field, text } from "../shared/ui.tsx";

const filters = [
  { status: ThreadStatus.ESCALATED, text: "対応待ち" },
  { status: ThreadStatus.RESOLVED, text: "対応済み" },
];

export const ConsultationsPage = () => <ThreadList title="お客さまと店舗の相談" filters={filters} empty="相談はありません" />;

// 運営の画面に注文の内容はないので、注文についての相談では店舗を開く。
const about = (t: Thread) => (t.productId ? `/shops/${t.shopId}/products/${t.productId}` : `/shops/${t.shopId}`);

export function ConsultationPage() {
  const { threadId = "" } = useParams();
  const [asking, setAsking] = useState(false);
  const resolve = useMutation(SupportService.method.resolveThread, { meta: { done: "対応を終えました" } });
  return (
    <>
      <ThreadView
        id={threadId} me={Party.STAFF} back={{ to: "/consultations", text: "相談の一覧" }} about={about}
        actions={(t) => t.status === ThreadStatus.ESCALATED && <button className="button" onClick={() => setAsking(true)}>対応を終える</button>}
      />
      {asking && (
        <Ask title="対応を終えますか？" action="伝えて終える" pending={resolve.isPending} error={resolve.error} onClose={() => setAsking(false)}
          onSubmit={(f) => resolve.mutate({ threadId, body: text(f, "body") }, { onSuccess: () => setAsking(false) })}>
          <p>お客さまと店舗は、この後も連絡を続けられます。もう一度相談することもできます。</p>
          <Field label="運営の判断" hint="お客さまと店舗に見えます">{(p) => <textarea {...p} name="body" required maxLength={2000} />}</Field>
        </Ask>
      )}
    </>
  );
}
