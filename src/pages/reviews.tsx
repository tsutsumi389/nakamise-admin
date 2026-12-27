import { useMutation } from "@connectrpc/connect-query";
import { type Review, SupportService } from "@nakamise/contracts/support/v1/support_service";
import { useState } from "react";
import { Link } from "react-router";
import { ReviewList } from "../shared/reviews.tsx";
import { Ask, Field, Head, text } from "../shared/ui.tsx";
import { ShopName } from "./shop-name.tsx";

export function ReviewsPage() {
  const [target, setTarget] = useState<Review>();
  const hide = useMutation(SupportService.method.hideReview, { meta: { done: "レビューを隠しました" } });
  return (
    <>
      <Head title="レビュー" />
      <ReviewList
        about={(r) => <><Link to={`/shops/${r.shopId}/products/${r.productId}`}>{r.productName}</Link>　<span className="sub"><ShopName id={r.shopId} /></span></>}
        actions={(r) => <button className="button danger small" onClick={() => setTarget(r)}>隠す</button>}
      />
      {target && (
        <Ask title="このレビューを隠しますか？" action="隠す" danger pending={hide.isPending} error={hide.error} onClose={() => { hide.reset(); setTarget(undefined); }}
          onSubmit={(f) => hide.mutate({ reviewId: target.id, reason: text(f, "reason") }, { onSuccess: () => setTarget(undefined) })}>
          <p>商品の画面から消え、評価の平均にも入らなくなります。元に戻せません。評価が低いだけのレビューは隠さないでください。</p>
          <Field label="理由" hint="操作の記録に残します">{(p) => <input {...p} name="reason" required maxLength={200} />}</Field>
        </Ask>
      )}
    </>
  );
}
