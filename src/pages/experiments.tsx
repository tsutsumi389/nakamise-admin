import { useInfiniteQuery, useMutation, useQuery } from "@connectrpc/connect-query";
import { type Experiment, type ExperimentResult, ExperimentService, ExperimentState, ExperimentTarget, type ExperimentTargetStatus, ExperimentVariant, ExperimentVerdict } from "@nakamise/contracts/analytics/v1/experiment_service";
import { useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { useMe } from "../app.tsx";
import { experimentLabels, letter, places, rowsOf, variantText, verdictText } from "../experiments.ts";
import { dateLabel, dayLabel } from "../shared/format.ts";
import { Ask, Careful, Empty, Field, Head, Loaded, More, Next, Problem, State, text } from "../shared/ui.tsx";
import { Unsaved } from "../shared/unsaved.tsx";

const variants = [ExperimentVariant.A, ExperimentVariant.B];
const lengths = [{ days: 7, text: "1週間" }, { days: 14, text: "2週間" }, { days: 28, text: "4週間" }, { days: 56, text: "8週間" }];

export function ExperimentsPage() {
  const targets = useQuery(ExperimentService.method.listExperimentTargets, {});
  const experiments = useInfiniteQuery(ExperimentService.method.listExperiments, { pageToken: "" }, {
    pageParamKey: "pageToken", getNextPageParam: (last) => last.nextPageToken || undefined,
  });
  return (
    <>
      <Head title="A/Bテスト" />
      <Loaded query={experiments}>
        {(d) => {
          const list = d.pages.flatMap((p) => p.experiments);
          return (
            <div className="stack">
              <Loaded query={targets}>{(t) => <Places targets={t.targets} open={list.filter((e) => e.state !== ExperimentState.FINISHED)} />}</Loaded>
              <section className="panel">
                <h2>これまでの実験</h2>
                {list.length === 0 ? <p className="sub">まだありません。</p> : (
                  <table className="table">
                    <thead><tr><th>名前</th><th>場所</th><th>期間</th><th>採ったほう</th><th>状態</th></tr></thead>
                    <tbody>
                      {list.map((e) => (
                        <tr key={e.id}>
                          <td><Link className="row" to={`/experiments/${e.id}`}>{e.name}</Link></td>
                          <td className="sub">{places[e.target]?.name}</td>
                          <td className="sub"><Period experiment={e} /></td>
                          <td className="sub">{variantText(e.target, e.adopted)}</td>
                          <td><State label={experimentLabels[e.state]} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <More query={experiments} />
              </section>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

const Period = ({ experiment: e }: { experiment: Experiment }) => <>{dayLabel(e.startedAt)}から{dayLabel(e.finishedAt ?? e.endsAt)}</>;

/** 比べられる場所ごとの、いまの見せ方と、できること。 */
function Places({ targets, open }: { targets: ExperimentTargetStatus[]; open: Experiment[] }) {
  const { can } = useMe();
  const [changing, setChanging] = useState<ExperimentTargetStatus>();
  const choose = useMutation(ExperimentService.method.chooseVariant, { meta: { done: "見せ方を変えました" } });
  const close = () => { choose.reset(); setChanging(undefined); };
  const other = changing?.current === ExperimentVariant.A ? ExperimentVariant.B : ExperimentVariant.A;
  return (
    <section className="panel">
      <h2>比べられる場所</h2>
      <ul className="places">
        {targets.map((t) => {
          const place = places[t.target];
          const e = open.find((x) => x.target === t.target);
          return place && (
            <li key={t.target}>
              <div>
                <h3>{place.name}</h3>
                <p className="sub">{e?.state === ExperimentState.RUNNING ? "AとBに分けて見せています" : `いまは全員に「${t.current === ExperimentVariant.A ? place.a : place.b}」`}</p>
                <p className="sub">A: {place.a}<br />B: {place.b}</p>
              </div>
              <div className="actions">
                {e ? <Link className={e.state === ExperimentState.RUNNING ? "button quiet small" : "button small"} to={`/experiments/${e.id}`}>{e.state === ExperimentState.RUNNING ? "途中の結果を見る" : "結果を見て決める"}</Link>
                  : can() && <><Link className="button small" to={`/experiments/new?target=${t.target}`}>実験を始める</Link><button className="button quiet small" onClick={() => setChanging(t)}>見せ方を変える</button></>}
              </div>
            </li>
          );
        })}
      </ul>
      {changing && (
        <Ask title={`${places[changing.target]?.name}を変えますか？`} action="変える" pending={choose.isPending} error={choose.error} onClose={close} onSubmit={() => choose.mutate({ target: changing.target, variant: other }, { onSuccess: close })}>
          <p>全員に「{variantText(changing.target, other)}」を見せます。お客さまの画面には、すぐに反映されます。どちらがよいか分からないときは、実験で比べられます。</p>
        </Ask>
      )}
    </section>
  );
}

export function NewExperimentPage() {
  const { can } = useMe();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [key] = useState(() => crypto.randomUUID());
  const [target, setTarget] = useState(() => Number(search.get("target") ?? 0) as ExperimentTarget);
  const [dirty, setDirty] = useState(false);
  const start = useMutation(ExperimentService.method.startExperiment, { meta: { done: "実験を始めました" } });
  const place = places[target];
  const back = { to: "/experiments", text: "A/Bテスト" };
  if (!can()) return <><Head title="実験を始める" back={back} /><Empty title="管理者だけが始められます" /></>;
  // 送った入力が残っている間に移ると、保存していない入力とみなされて止まる。フォームを消してから移る。
  if (start.data?.experiment) return <Navigate replace to={`/experiments/${start.data.experiment.id}`} />;
  return (
    <>
      <Head title="実験を始める" back={back} />
      <form className="form" onChange={() => setDirty(true)} onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        start.mutate({ target, name: text(f, "name"), hypothesis: text(f, "hypothesis"), bPercent: Number(text(f, "percent")), days: Number(text(f, "days")), idempotencyKey: key });
      }}>
        <Unsaved when={dirty} />
        <fieldset className="panel" disabled={start.isPending}>
          <legend>比べること</legend>
          <div className="fields">
            <div className="wide">
              <Field label="場所">
                {(p) => (
                  <select {...p} required value={target || ""} onChange={(e) => setTarget(Number(e.target.value) as ExperimentTarget)}>
                    <option value="">選んでください</option>
                    {Object.entries(places).map(([id, x]) => <option key={id} value={id}>{x.name}</option>)}
                  </select>
                )}
              </Field>
            </div>
            {place && (
              <dl className="pairs wide">
                <div><dt>A</dt><dd>{place.a}</dd></div>
                <div><dt>B</dt><dd>{place.b}</dd></div>
                <div><dt>数える人</dt><dd>{place.who}</dd></div>
              </dl>
            )}
            <div className="wide"><Field label="名前" hint="60文字まで">{(p) => <input {...p} name="name" required maxLength={60} />}</Field></div>
            <div className="wide"><Field label="確かめたいこと" hint="任意。500文字まで">{(p) => <textarea {...p} name="hypothesis" maxLength={500} />}</Field></div>
          </div>
        </fieldset>
        <fieldset className="panel" disabled={start.isPending}>
          <legend>分け方と期間</legend>
          <div className="stack">
            <div className="fields">
              <Field label="Bを見せる人の割合">{(p) => <select {...p} name="percent" defaultValue={50}>{[10, 20, 30, 40, 50, 60, 70, 80, 90].map((n) => <option key={n} value={n}>{n}%{n === 50 && "（半分ずつ）"}</option>)}</select>}</Field>
              <Field label="期間">{(p) => <select {...p} name="days" defaultValue={14}>{lengths.map((l) => <option key={l.days} value={l.days}>{l.text}</option>)}</select>}</Field>
            </div>
            <p className="sub">半分ずつにすると、いちばん早く差が分かります。曜日で買い方が違うので、週の単位で続けます。始めた後に、割合と期間は変えられません。</p>
          </div>
        </fieldset>
        <div className="savebar">
          <button className="button" disabled={start.isPending}>実験を始める</button>
          <button type="button" className="button quiet" onClick={() => void navigate("/experiments")}>やめる</button>
          <Problem error={start.error} />
        </div>
      </form>
    </>
  );
}

export function ExperimentPage() {
  const { experimentId = "" } = useParams();
  const query = useQuery(ExperimentService.method.getExperiment, { experimentId });
  return <Loaded query={query}>{(d) => d.experiment && d.result && <Detail experiment={d.experiment} result={d.result} />}</Loaded>;
}

function Detail({ experiment: e, result }: { experiment: Experiment; result: ExperimentResult }) {
  const { can } = useMe();
  const [asking, setAsking] = useState(false);
  const finish = useMutation(ExperimentService.method.finishExperiment, { meta: { done: "実験を終えました" } });
  const place = places[e.target];
  const running = e.state === ExperimentState.RUNNING;
  const finished = e.state === ExperimentState.FINISHED;
  const verdict = verdictText(result.verdict, finished);
  const better = { [ExperimentVerdict.A_BETTER]: ExperimentVariant.A, [ExperimentVerdict.B_BETTER]: ExperimentVariant.B }[result.verdict as number];
  return (
    <>
      <Head title={e.name} back={{ to: "/experiments", text: "A/Bテスト" }}><State label={experimentLabels[e.state]} /></Head>
      <div className="stack">
        {e.state === ExperimentState.AWAITING_DECISION && (
          <Next title="これから見せるほうを決める" actions={can() && <button className="button" onClick={() => setAsking(true)}>決めて終える</button>}>
            <p className="sub">{can() ? "期間が過ぎました。決めるまでは、始める前の見せ方に戻しています。" : "期間が過ぎました。管理者が決めます。"}</p>
          </Next>
        )}
        {finished && <p className="notice">{dateLabel(e.finishedAt)}に終え、「{variantText(e.target, e.adopted)}」を採りました。下の数字は、終えたときのものです。</p>}
        <section className="panel stack">
          <div className={verdict.warn ? "notice warn" : undefined}><h2>{verdict.title}</h2><p className={verdict.warn ? undefined : "sub"}>{verdict.text}</p></div>
          <table className="table results">
            <thead><tr><th /><th className="num">A</th><th className="num">B</th><th className="num">Aに対するBの差</th></tr></thead>
            <tbody>
              {rowsOf(result).map((r) => (
                <tr key={r.label}>
                  <td>{r.label}</td>
                  <td className="num" data-label="A">{r.a}</td>
                  <td className="num" data-label="B">{r.b}</td>
                  <td className="num" data-label={r.difference && "差"}>{r.difference && <>{r.difference.sure ? <b>{r.difference.value}</b> : r.difference.value}<span className="sub block">{r.difference.range}</span></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="sub">差の下の範囲は、本当の差が入っていると考えられる幅です（95%信頼区間）。0をまたぐときは、偶然かもしれません。人数はブラウザーの数です。取り消した注文は除き、返品は引いていません。</p>
        </section>
        <section className="panel">
          <dl className="pairs">
            <div><dt>場所</dt><dd>{place?.name}</dd></div>
            <div><dt>A（{100 - e.bPercent}%）</dt><dd>{place?.a}</dd></div>
            <div><dt>B（{e.bPercent}%）</dt><dd>{place?.b}</dd></div>
            <div><dt>数える人</dt><dd>{place?.who}</dd></div>
            <div><dt>期間</dt><dd>{dateLabel(e.startedAt)}から{dateLabel(e.endsAt)}</dd></div>
            {e.hypothesis && <div><dt>確かめたいこと</dt><dd className="text">{e.hypothesis}</dd></div>}
          </dl>
        </section>
        {running && can() && <Careful items={[{ text: "期間の途中で終えます。判定は出ません。", action: "途中で終える", onClick: () => setAsking(true) }]} />}
      </div>
      {asking && (
        <Ask title="実験を終えますか？" action="終える" danger={running} pending={finish.isPending} error={finish.error} onClose={() => { finish.reset(); setAsking(false); }}
          onSubmit={(f) => finish.mutate({ experimentId: e.id, adopt: Number(text(f, "adopt")) as ExperimentVariant }, { onSuccess: () => setAsking(false) })}>
          <fieldset className="checks">
            <legend>これから全員に見せるほう</legend>
            {variants.map((v) => <label className="check" key={v}><input type="radio" name="adopt" value={v} required defaultChecked={v === better} />{variantText(e.target, v)}{v === better && `（${letter(v)}がよかった）`}</label>)}
          </fieldset>
          <p className="sub">同じ実験は再開できません。結果の数字は残り、ブラウザーごとの記録は消えます。見せ方は、後からでも変えられます。</p>
        </Ask>
      )}
    </>
  );
}
