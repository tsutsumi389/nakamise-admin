import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { type Feature, FeatureService, FeatureState } from "@nakamise/contracts/catalog/v1/feature_service";
import { SearchService } from "@nakamise/contracts/search/v1/search_service";
import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { type FeatureValues, isOpen, type ItemRow, moveUp, newSection, readFeature, type SectionRow, sectionsOf, toInput } from "../feature-input.ts";
import { featureLabels } from "../labels.ts";
import { dateLabel, yen } from "../shared/format.ts";
import { Ask, Careful, Empty, Field, Head, Loaded, More, Next, Problem, ProductImage, State, text } from "../shared/ui.tsx";
import { Unsaved } from "../shared/unsaved.tsx";

const filters = [
  { state: FeatureState.UNSPECIFIED, text: "すべて" },
  ...[FeatureState.RUNNING, FeatureState.SCHEDULED, FeatureState.DRAFT, FeatureState.ENDED].map((state) => ({ state, text: featureLabels[state].text })),
];

const hiddenCount = (f: Feature) => f.products.filter((p) => !p.visible).length;

function Period({ feature: { content: c } }: { feature: Feature }) {
  if (!c?.startsAt && !c?.endsAt) return <>期間は決めていない</>;
  return <>{c.startsAt ? `${dateLabel(c.startsAt)}から` : "公開してから"}<br />{c.endsAt ? `${dateLabel(c.endsAt)}まで` : "終わりは決めていない"}</>;
}

export function FeaturesPage() {
  const [search] = useSearchParams();
  const state = Number(search.get("state") ?? 0) as FeatureState;
  const features = useInfiniteQuery(FeatureService.method.listFeatures, { state, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  return (
    <>
      <Head title="特集"><Link className="button" to="/features/new">特集を作る</Link></Head>
      <nav className="tabs" aria-label="状態で絞る">
        {filters.map((f) => <Link key={f.state} to={f.state ? `?state=${f.state}` : "?"} aria-current={state === f.state ? "page" : undefined}>{f.text}</Link>)}
      </nav>
      <Loaded query={features}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.features);
          if (list.length === 0) return <Empty title="特集はありません"><p>目的や季節に合う商品を選んで、購入画面のトップに出せます。AIに頼んで作ることもできます。</p></Empty>;
          return (
            <>
              <table className="table">
                <thead><tr><th>特集</th><th>期間</th><th className="num">商品</th><th>状態</th></tr></thead>
                <tbody>
                  {list.map((f) => (
                    <tr key={f.id}>
                      <td><span className="with-image"><ProductImage src={f.content?.imageUrl || f.products[0]?.imageUrl || undefined} name={f.content?.title ?? ""} /><Link className="row" to={`/features/${f.id}`}>{f.content?.title}</Link></span></td>
                      <td className="sub"><Period feature={f} /></td>
                      <td className="num" data-label="商品">{f.products.length}点{hiddenCount(f) > 0 && <span className="error block">{hiddenCount(f)}点は出ていない</span>}</td>
                      <td><State label={featureLabels[f.state]} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <More query={features} />
            </>
          );
        }}
      </Loaded>
    </>
  );
}

export function NewFeaturePage() {
  const navigate = useNavigate();
  const [key] = useState(() => crypto.randomUUID());
  const create = useMutation(FeatureService.method.createFeature, { meta: { done: "下書きを作りました" } });
  // 送った入力が残っている間に移ると、保存していない入力とみなされて止まる。フォームを消してから移る。
  if (create.data?.feature) return <Navigate replace to={`/features/${create.data.feature.id}`} />;
  return (
    <>
      <Head title="特集を作る" back={{ to: "/features", text: "特集" }} />
      <FeatureForm pending={create.isPending} error={create.error} saved={create.isSuccess} action="下書きを作る" onClose={() => void navigate("/features")}
        onSave={(content) => create.mutate({ content, idempotencyKey: key })} />
    </>
  );
}

export function FeaturePage() {
  const { featureId = "" } = useParams();
  const feature = useQuery(FeatureService.method.getFeature, { featureId });
  return <Loaded query={feature}>{(d) => d.feature && <Detail key={featureId} feature={d.feature} />}</Loaded>;
}

function Detail({ feature: f }: { feature: Feature }) {
  const navigate = useNavigate();
  // 直している間に届いた新しい内容で、入力を上書きしない。保存するときに、サービスが違いを見つける。
  const [editing, setEditing] = useState<Feature>();
  const [asking, setAsking] = useState<"unpublish" | "delete">();
  const [now] = useState(() => Date.now());
  const key = { featureId: f.id };
  const update = useMutation(FeatureService.method.updateFeature, { meta: { done: "特集を変えました" } });
  const publish = useMutation(FeatureService.method.publishFeature, { meta: { done: "公開しました" } });
  const unpublish = useMutation(FeatureService.method.unpublishFeature, { meta: { done: "公開をやめました" } });
  const remove = useMutation(FeatureService.method.deleteFeature, { meta: { done: "下書きを消しました" } });
  const c = f.content;
  const hidden = hiddenCount(f);
  const back = { to: "/features", text: "特集" };
  if (editing) {
    return (
      <>
        <Head title="特集を直す" back={back} />
        <div className="stack">
        {isOpen(f.state) && <p className="notice form">公開しているので、保存するとお客さまの画面もすぐに変わります。</p>}
        <FeatureForm feature={editing} pending={update.isPending} error={update.error} saved={update.isSuccess} action="保存する" onClose={() => { update.reset(); setEditing(undefined); }}
          onSave={(content) => update.mutate({ ...key, content, revision: editing.revision }, { onSuccess: () => { update.reset(); setEditing(undefined); } })} />
        </div>
      </>
    );
  }
  return (
    <>
      <Head title={c?.title} back={back}>
        <State label={featureLabels[f.state]} />
        <button className="button quiet" onClick={() => setEditing(f)}>直す</button>
      </Head>
      <div className="stack">
        {f.state === FeatureState.DRAFT && (
          <Next title="内容を確かめて公開する" actions={<button className="button" disabled={publish.isPending} onClick={() => publish.mutate(key)}>公開する</button>}>
            <p className="sub">{c?.startsAt && Number(c.startsAt.seconds) * 1000 > now ? `${dateLabel(c.startsAt)}から、` : "公開すると、"}購入画面のトップと特集の一覧に出ます。</p>
          </Next>
        )}
        <Problem error={publish.error} />
        {hidden > 0 && <p className="notice warn">{hidden}点の商品は、いま販売していないので、お客さまには見えません。販売が戻ると再び出ます。</p>}
        <section className="panel stack">
          <p className="text">{c?.lead}</p>
          <dl className="pairs">
            <div><dt>期間</dt><dd><Period feature={f} /></dd></div>
            <div><dt>優先度</dt><dd>{c?.priority}</dd></div>
            <div><dt>最後に変えた時刻</dt><dd>{dateLabel(f.updatedAt)}</dd></div>
          </dl>
        </section>
        {sectionsOf(f).map((s) => (
          <section className="panel stack" key={s.key}>
            {s.heading && <h2>{s.heading}</h2>}
            {s.text && <p className="text">{s.text}</p>}
            <ul className="picks">{s.items.map((i) => <li key={i.productId}><Item item={i} shopId={f.products.find((p) => p.productId === i.productId)?.shopId} /></li>)}</ul>
          </section>
        ))}
        <Careful items={[
          ...(f.state === FeatureState.DRAFT ? [{ text: "この下書きを消します。元に戻せません。", action: "下書きを消す", onClick: () => setAsking("delete") }] : []),
          ...(f.state !== FeatureState.DRAFT ? [{ text: "お客さまの画面から消し、下書きに戻します。", action: "公開をやめる", onClick: () => setAsking("unpublish") }] : []),
        ]} />
      </div>
      {asking === "unpublish" && (
        <Ask title="公開をやめますか？" action="公開をやめる" danger pending={unpublish.isPending} error={unpublish.error} onClose={() => setAsking(undefined)} onSubmit={() => unpublish.mutate(key, { onSuccess: () => setAsking(undefined) })}>
          <p>下書きに戻ります。もう一度公開できます。</p>
        </Ask>
      )}
      {asking === "delete" && (
        <Ask title={`「${c?.title}」を消しますか？`} action="消す" danger pending={remove.isPending} error={remove.error} onClose={() => setAsking(undefined)} onSubmit={() => remove.mutate(key, { onSuccess: () => void navigate("/features") })}>
          <p>元に戻せません。</p>
        </Ask>
      )}
    </>
  );
}

function Item({ item: i, shopId }: { item: ItemRow; shopId?: string | undefined }) {
  return (
    <span className="with-image">
      <ProductImage src={i.imageUrl || undefined} name={i.name} />
      <span>
        {shopId ? <Link to={`/shops/${shopId}/products/${i.productId}`}><b>{i.name}</b></Link> : <b>{i.name}</b>}
        {!i.visible && <span className="error block">いまは販売していない</span>}
        {i.comment && <span className="sub block">{i.comment}</span>}
      </span>
    </span>
  );
}

type Content = Exclude<ReturnType<typeof readFeature>, string>;
type FormProps = { feature?: Feature; pending: boolean; error: unknown; saved: boolean; action: string; onSave: (content: Content) => void; onClose: () => void };

function FeatureForm({ feature, pending, error, saved, action, onSave, onClose }: FormProps) {
  const c = feature?.content;
  const [sections, setSections] = useState(() => sectionsOf(feature));
  const [dirty, setDirty] = useState(false);
  const [problem, setProblem] = useState<string>();
  const change = (list: SectionRow[]) => { setSections(list); setDirty(true); };
  const set = (key: string, part: Partial<SectionRow>) => change(sections.map((s) => (s.key === key ? { ...s, ...part } : s)));
  const used = new Set(sections.flatMap((s) => s.items.map((i) => i.productId)));
  const submit = (f: FormData) => {
    const get = (name: keyof FeatureValues) => text(f, name);
    const content = readFeature({ title: get("title"), lead: get("lead"), imageUrl: get("imageUrl"), from: get("from"), to: get("to"), priority: get("priority") }, sections);
    if (typeof content === "string") return setProblem(content);
    setProblem(undefined);
    onSave(content);
  };
  return (
    <form className="form" onChange={() => setDirty(true)} onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
      <Unsaved when={dirty && !saved} />
      <fieldset className="panel" disabled={pending}>
        <legend>特集の紹介</legend>
        <div className="fields">
          <div className="wide"><Field label="題" hint="40文字まで">{(p) => <input {...p} name="title" required maxLength={40} defaultValue={c?.title} />}</Field></div>
          <div className="wide"><Field label="紹介" hint="120文字まで。トップの入口にも出ます">{(p) => <textarea {...p} name="lead" required maxLength={120} defaultValue={c?.lead} />}</Field></div>
          <Field label="始まり" hint="空なら公開してすぐ">{(p) => <input {...p} name="from" type="datetime-local" defaultValue={toInput(c?.startsAt)} />}</Field>
          <Field label="終わり" hint="空なら決めない">{(p) => <input {...p} name="to" type="datetime-local" defaultValue={toInput(c?.endsAt)} />}</Field>
          <Field label="画像のURL" hint="空なら商品の写真">{(p) => <input {...p} name="imageUrl" type="url" pattern="https://.*" defaultValue={c?.imageUrl} />}</Field>
          <Field label="優先度" hint="0から100。大きいほど先">{(p) => <input {...p} name="priority" inputMode="numeric" defaultValue={c?.priority ?? 0} />}</Field>
        </div>
      </fieldset>
      {sections.map((s, n) => (
        <fieldset className="panel" disabled={pending} key={s.key}>
          <legend>段{n + 1}</legend>
          <div className="stack">
            <Field label="見出し" hint="60文字まで">{(p) => <input {...p} maxLength={60} value={s.heading} onChange={(e) => set(s.key, { heading: e.target.value })} />}</Field>
            <Field label="文" hint="任意。1000文字まで">{(p) => <textarea {...p} maxLength={1000} value={s.text} onChange={(e) => set(s.key, { text: e.target.value })} />}</Field>
            <ul className="picks">
              {s.items.map((i, at) => (
                <li key={i.productId}>
                  <Item item={{ ...i, comment: "" }} />
                  <Field label="勧める理由" hint="任意。100文字まで">{(p) => <input {...p} maxLength={100} value={i.comment} onChange={(e) => set(s.key, { items: s.items.map((x) => (x.productId === i.productId ? { ...x, comment: e.target.value } : x)) })} />}</Field>
                  <div className="actions">
                    {at > 0 && <button type="button" className="button quiet small" aria-label={`${i.name}を上へ`} onClick={() => set(s.key, { items: moveUp(s.items, at) })}>上へ</button>}
                    <button type="button" className="button quiet small" aria-label={`${i.name}を外す`} onClick={() => set(s.key, { items: s.items.filter((x) => x.productId !== i.productId) })}>外す</button>
                  </div>
                </li>
              ))}
            </ul>
            {s.items.length < 20 && <Picker used={used} onPick={(item) => set(s.key, { items: [...s.items, item] })} />}
            {sections.length > 1 && (
              <div className="actions">
                {n > 0 && <button type="button" className="button quiet small" onClick={() => change(moveUp(sections, n))}>この段を上へ</button>}
                <button type="button" className="button quiet small" onClick={() => change(sections.filter((x) => x.key !== s.key))}>この段を外す</button>
              </div>
            )}
          </div>
        </fieldset>
      ))}
      {sections.length < 10 && <div><button type="button" className="button quiet" onClick={() => change([...sections, newSection()])}>段を足す</button></div>}
      <div className="savebar">
        <button className="button" disabled={pending}>{action}</button>
        <button type="button" className="button quiet" onClick={onClose}>やめる</button>
        {problem && <span className="error" role="alert">{problem}</span>}
        <Problem error={error} />
      </div>
    </form>
  );
}

/** 全店舗の、いま販売している商品から選ぶ。 */
function Picker({ used, onPick }: { used: Set<string>; onPick: (item: ItemRow) => void }) {
  const [word, setWord] = useState("");
  const [query, setQuery] = useState("");
  const found = useQuery(SearchService.method.searchProducts, { query, pageSize: 12 }, { enabled: query !== "" });
  const search = () => setQuery(word.trim());
  return (
    <div className="stack">
      <div className="inline-form">
        <Field label="商品を探して足す" hint="商品名、店舗、カテゴリ">
          {(p) => <input {...p} type="search" maxLength={100} value={word} onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); search(); } }} />}
        </Field>
        <button type="button" className="button quiet" onClick={search}>探す</button>
      </div>
      {query && (
        <Loaded query={found}>
          {(d) => d.products.length === 0 ? <p className="sub">合う商品がありません。</p> : (
            <ul className="picks found">
              {d.products.map((p) => (
                <li key={p.productId}>
                  <span className="with-image">
                    <ProductImage src={p.imageUrl || undefined} name={p.name} />
                    <span><b>{p.name}</b><span className="sub block">{p.shopName}　{yen(p.minPriceYen)}{p.minPriceYen !== p.maxPriceYen && "から"}{!p.inStock && "　売り切れ"}</span></span>
                  </span>
                  <button type="button" className="button quiet small" disabled={used.has(p.productId)} aria-label={`${p.name}を足す`} onClick={() => onPick({ productId: p.productId, comment: "", name: p.name, imageUrl: p.imageUrl, visible: true })}>{used.has(p.productId) ? "入っています" : "足す"}</button>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      )}
    </div>
  );
}
