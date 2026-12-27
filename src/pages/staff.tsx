import { useMutation, useQuery } from "@connectrpc/connect-query";
import { type Staff, StaffService } from "@nakamise/contracts/identity/v1/staff_service";
import { useState } from "react";
import { useMe } from "../app.tsx";
import { roles, roleText } from "../labels.ts";
import { dateLabel } from "../shared/format.ts";
import { Ask, Field, Head, Loaded, text } from "../shared/ui.tsx";

export function StaffPage() {
  const { viewer } = useMe();
  const staff = useQuery(StaffService.method.listStaff, {});
  const [target, setTarget] = useState<Staff | "new">();
  return (
    <>
      <Head title="スタッフ"><button className="button" onClick={() => setTarget("new")}>スタッフを加える</button></Head>
      <Loaded query={staff}>
        {(d) => (
          <table className="table">
            <thead><tr><th>メールアドレス</th><th>名前</th><th>役割</th><th>最後のログイン</th><th><span className="hidden">操作</span></th></tr></thead>
            <tbody>
              {d.staff.map((s) => (
                <tr key={s.email}>
                  <td><b>{s.email}</b></td>
                  <td>{s.name}</td>
                  <td>{s.roles.map(roleText).join("、")}</td>
                  <td>{dateLabel(s.lastLoginAt) || "まだありません"}</td>
                  <td><button className="button quiet small" onClick={() => setTarget(s)}>変更</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Loaded>
      {target && <Edit staff={target === "new" ? undefined : target} self={target !== "new" && target.email === viewer.email} onClose={() => setTarget(undefined)} />}
    </>
  );
}

function Edit({ staff, self, onClose }: { staff: Staff | undefined; self: boolean; onClose: () => void }) {
  const save = useMutation(StaffService.method.setStaffRoles, { meta: { done: "スタッフの役割を保存しました" } });
  const [problem, setProblem] = useState<string>();
  const submit = (f: FormData) => {
    const chosen = f.getAll("role").map(String);
    if (!staff && chosen.length === 0) return setProblem("役割を1つ以上選んでください");
    save.mutate({ email: staff?.email ?? text(f, "email"), roles: chosen }, { onSuccess: onClose });
  };
  return (
    <Ask title={staff ? "役割を変える" : "スタッフを加える"} action="保存する" pending={save.isPending} error={save.error} onClose={onClose} onSubmit={submit}>
      {staff ? <p><b>{staff.email}</b></p> : <Field label="メールアドレス">{(p) => <input {...p} name="email" type="email" required autoFocus />}</Field>}
      <fieldset className="checks">
        <legend>役割</legend>
        {roles.map((r) => (
          <label className="check" key={r.id}>
            {/* 自分の管理者は外せない。選べない項目は送られないので、値を別に入れる。 */}
            {self && r.id === "admin" ? <><input type="checkbox" checked disabled /><input type="hidden" name="role" value="admin" /></> : <input type="checkbox" name="role" value={r.id} defaultChecked={staff?.roles.includes(r.id)} />}
            <span>{r.text}<br /><span className="sub">{r.detail}</span></span>
          </label>
        ))}
      </fieldset>
      {problem && <p className="error" role="alert">{problem}</p>}
      <p className="sub">{staff ? "すべて外すと、登録を消します。変更は5分以内に反映します。" : "このメールアドレスでログインすると、運営の画面を使えます。案内のメールは送られません。"}</p>
    </Ask>
  );
}
