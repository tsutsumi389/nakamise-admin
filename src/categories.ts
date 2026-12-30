import type { Category } from "@nakamise/contracts/catalog/v1/catalog_service";

type Node = Pick<Category, "id" | "name" | "parentId">;

/** 親の後に、その子を並べる。 */
export function tree<T extends Node>(all: T[], parent = "", depth = 0): { category: T; depth: number }[] {
  return all.filter((c) => c.parentId === parent).flatMap((category) => [{ category, depth }, ...tree(all, category.id, depth + 1)]);
}

/** そのカテゴリと、その下にあるすべてのカテゴリのID。 */
export const under = (all: Node[], id: string): string[] => [id, ...tree(all, id).map((n) => n.category.id)];
