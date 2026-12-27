import { useMutation, useQuery } from "@connectrpc/connect-query";
import { CatalogService, type Category } from "@nakamise/contracts/catalog/v1/catalog_service";
import { Field, Head, Loaded, Problem, text } from "../shared/ui.tsx";

/** 親の後に、その子を並べる。 */
function tree(all: Category[], parent = "", depth = 0): { category: Category; depth: number }[] {
  return all.filter((c) => c.parentId === parent).flatMap((category) => [{ category, depth }, ...tree(all, category.id, depth + 1)]);
}

export function CategoriesPage() {
  const categories = useQuery(CatalogService.method.listCategories, {});
  const create = useMutation(CatalogService.method.createCategory, { meta: { done: "カテゴリを加えました" } });
  return (
    <>
      <Head title="カテゴリ" />
      <Loaded query={categories}>
        {(d) => (
          <div className="stack">
            <form className="panel inline-form" onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const f = new FormData(form);
              create.mutate({ name: text(f, "name"), parentId: text(f, "parent") }, { onSuccess: () => form.reset() });
            }}>
              <Field label="新しいカテゴリの名前">{(p) => <input {...p} name="name" required maxLength={100} />}</Field>
              <Field label="親のカテゴリ">
                {(p) => <select {...p} name="parent"><option value="">なし</option>{tree(d.categories).map(({ category: c, depth }) => <option key={c.id} value={c.id}>{"　".repeat(depth)}{c.name}</option>)}</select>}
              </Field>
              <button className="button" disabled={create.isPending}>加える</button>
              <Problem error={create.error} />
            </form>
            <table className="table">
              <thead><tr><th>名前</th></tr></thead>
              <tbody>{tree(d.categories).map(({ category: c, depth }) => <tr key={c.id}><td>{"　".repeat(depth)}{c.name}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Loaded>
    </>
  );
}
