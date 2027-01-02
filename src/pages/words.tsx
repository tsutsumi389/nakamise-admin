import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { type SearchedWord, type Synonym, WordService } from "@nakamise/contracts/search/v1/word_service";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { count, dateLabel } from "../shared/format.ts";
import { Ask, Empty, Field, Head, Loaded, More, State, text } from "../shared/ui.tsx";
import { readSynonym } from "../synonym-input.ts";

const views = [
  { id: "missed", text: "見つからなかった言葉" },
  { id: "all", text: "すべての言葉" },
  { id: "synonyms", text: "言い換え" },
];
const spans = [7, 30, 90];

/** 編集の対象。言葉から足すときは word に入れる。 */
type Target = { synonym?: Synonym; word?: string };

export function WordsPage() {
  const [search, setSearch] = useSearchParams();
  const view = views.find((v) => v.id === search.get("view"))?.id ?? "missed";
  const days = spans.find((d) => String(d) === search.get("days")) ?? 30;
  const [target, setTarget] = useState<Target>();
  const set = (key: string, value: string) => setSearch((s) => { s.set(key, value); return s; }, { replace: true });
  return (
    <>
      <Head title="探された言葉">{view === "synonyms" && <button className="button" onClick={() => setTarget({})}>言い換えを足す</button>}</Head>
      <div className="tabs" role="group" aria-label="見るもの">
        {views.map((v) => <button key={v.id} type="button" aria-pressed={v.id === view} onClick={() => set("view", v.id)}>{v.text}</button>)}
      </div>
      {view === "synonyms" ? <Synonyms onEdit={(synonym) => setTarget({ synonym })} /> : (
        <div className="stack">
          <div className="inline-form">
            <Field label="期間">
              {(p) => <select {...p} value={days} onChange={(e) => set("days", e.target.value)}>{spans.map((d) => <option key={d} value={d}>{d}日間</option>)}</select>}
            </Field>
          </div>
          <Words key={`${view}-${days}`} missedOnly={view === "missed"} days={days} onAdd={(word) => setTarget({ word })} />
        </div>
      )}
      {target && <Edit target={target} onClose={() => setTarget(undefined)} />}
    </>
  );
}

function Words({ missedOnly, days, onAdd }: { missedOnly: boolean; days: number; onAdd: (word: string) => void }) {
  const words = useInfiniteQuery(WordService.method.listSearchedWords, { days, missedOnly, pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  return (
    <Loaded query={words}>
      {(d) => {
        const list = d.pages.flatMap((p) => p.words);
        if (list.length === 0) return <Empty title={missedOnly ? "見つからなかった言葉はありません" : "探された言葉はまだありません"}><p>お客さまが購入画面で探すと、ここに出ます。</p></Empty>;
        return (
          <div>
            <table className="table words">
              <thead><tr><th>言葉</th><th className="num">探された回数</th><th className="num">見つからなかった回数</th><th>いま探すと</th><th><span className="hidden">操作</span></th></tr></thead>
              <tbody>{list.map((w) => <Word key={w.query} word={w} onAdd={onAdd} />)}</tbody>
            </table>
            <More query={words} />
            <p className="sub below">回数だけを数え、だれが探したかは残していません。90日で消えます。お客さまが入れた言葉なので、名前などが含まれることがあります。外に出さないでください。</p>
          </div>
        );
      }}
    </Loaded>
  );
}

function Word({ word: w, onAdd }: { word: SearchedWord; onAdd: (word: string) => void }) {
  const found = w.productsNow > 0n;
  return (
    <tr>
      <td><b>{w.query}</b></td>
      <td className="num" data-label="探された">{count(w.searches)}回</td>
      <td className="num" data-label="見つからない">{count(w.misses)}回</td>
      <td><State label={found ? { text: w.productsNow >= 100n ? "100件以上" : `${count(w.productsNow)}件見つかる`, tone: "good" } : { text: "見つからない", tone: "bad" }} /></td>
      <td>
        {w.missingTerms.map((t) => <button key={t} className="button quiet small" aria-label={`「${t}」の言い換えを足す`} onClick={() => onAdd(t)}>{t === w.query ? "言い換えを足す" : `「${t}」の言い換えを足す`}</button>)}
        {!found && w.missingTerms.length === 0 && <span className="sub">1つずつなら見つかる組み合わせ</span>}
      </td>
    </tr>
  );
}

const joined = (words: string[] | undefined) => (words ?? []).join("、");

function Synonyms({ onEdit }: { onEdit: (s: Synonym) => void }) {
  const synonyms = useQuery(WordService.method.listSynonyms, {});
  const [removing, setRemoving] = useState<Synonym>();
  const remove = useMutation(WordService.method.deleteSynonym, { meta: { done: "言い換えを消しました" } });
  return (
    <Loaded query={synonyms}>
      {(d) => {
        const added = d.synonyms.filter((s) => !s.builtIn);
        const builtIn = d.synonyms.filter((s) => s.builtIn);
        return (
          <div className="stack">
            {added.length === 0 ? <Empty title="足した言い換えはまだありません"><p>言葉の違いで見つからない商品を、見つかるようにします。</p></Empty> : (
              <table className="table">
                <thead><tr><th>同じ意味の言葉</th><th>その中に含まれるもの</th><th>変えた日</th><th><span className="hidden">操作</span></th></tr></thead>
                <tbody>
                  {added.map((s) => (
                    <tr key={s.id}>
                      <td><b>{joined(s.content?.words)}</b></td>
                      <td>{joined(s.content?.narrower)}</td>
                      <td className="keep">{dateLabel(s.updatedAt)}</td>
                      <td>
                        <span className="with-action">
                          <button className="button quiet small" onClick={() => onEdit(s)}>変更</button>
                          <button className="button quiet small" onClick={() => setRemoving(s)}>消す</button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <details className="panel">
              <summary>はじめから入っている言い換え（{builtIn.length}組）</summary>
              <table className="table">
                <thead><tr><th>同じ意味の言葉</th><th>その中に含まれるもの</th></tr></thead>
                <tbody>{builtIn.map((s) => <tr key={joined(s.content?.words)}><td>{joined(s.content?.words)}</td><td>{joined(s.content?.narrower)}</td></tr>)}</tbody>
              </table>
            </details>
            {removing && (
              <Ask title={`「${joined(removing.content?.words)}」の言い換えを消しますか？`} action="消す" danger pending={remove.isPending} error={remove.error} onClose={() => { remove.reset(); setRemoving(undefined); }}
                onSubmit={() => remove.mutate({ id: removing.id }, { onSuccess: () => setRemoving(undefined) })}>
                <p>この言い換えで見つかっていた商品が、見つからなくなります。同じ内容で足し直せます。</p>
              </Ask>
            )}
          </div>
        );
      }}
    </Loaded>
  );
}

function Edit({ target: { synonym, word }, onClose }: { target: Target; onClose: () => void }) {
  const create = useMutation(WordService.method.createSynonym, { meta: { done: "言い換えを足しました" } });
  const update = useMutation(WordService.method.updateSynonym, { meta: { done: "言い換えを変えました" } });
  const [problem, setProblem] = useState<string>();
  const submit = (f: FormData) => {
    const content = readSynonym(text(f, "same"), text(f, "narrower"));
    if (typeof content === "string") return setProblem(content);
    setProblem(undefined);
    if (synonym) update.mutate({ id: synonym.id, content }, { onSuccess: onClose });
    else create.mutate({ content }, { onSuccess: onClose });
  };
  return (
    <Ask title={synonym ? "言い換えを変える" : word ? `「${word}」の言い換えを足す` : "言い換えを足す"} action="保存する" pending={create.isPending || update.isPending} error={create.error ?? update.error} onClose={onClose} onSubmit={submit}>
      <Field label="同じ意味の言葉" hint="どれで探しても、ほかの言葉の商品が見つかります。例: 皿、プレート">
        {(p) => <input {...p} name="same" required autoFocus={!word} defaultValue={synonym ? joined(synonym.content?.words) : word ? `${word}、` : ""} />}
      </Field>
      <Field label="その中に含まれるもの" hint="上の言葉で探すと見つかりますが、逆は見つかりません。例: 上が「甘いもの」なら、金平糖、羊羹">
        {(p) => <input {...p} name="narrower" autoFocus={!!word} defaultValue={joined(synonym?.content?.narrower)} />}
      </Field>
      {problem && <p className="error" role="alert">{problem}</p>}
      <p className="sub">どちらか片方だけでも構いません。「、」か空白で区切ります。漢字、かな、ローマ字の違いは自動で合わせるので、入れなくて構いません。お客さまの検索には、1分以内に反映します。</p>
    </Ask>
  );
}
