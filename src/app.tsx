import { useQuery } from "@connectrpc/connect-query";
import { CatalogService } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService, ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { createBrowserRouter, Link, NavLink, Outlet, useOutletContext } from "react-router";
import type { Role } from "./labels.ts";
import { CategoriesPage } from "./pages/categories.tsx";
import { HomePage } from "./pages/home.tsx";
import { MailPage } from "./pages/mail.tsx";
import { ProductPage, ProductsPage } from "./pages/products.tsx";
import { ShopPage, ShopsPage } from "./pages/shops.tsx";
import { StaffPage } from "./pages/staff.tsx";
import { useSession, type Viewer } from "./shared/session.ts";
import { Account, Empty, Gate, Icon, type IconName, Lantern, Loaded } from "./shared/ui.tsx";

export const reviewPageSize = 100;

export type Me = { viewer: Viewer; can: (...roles: Role[]) => boolean };
export const useMe = () => useOutletContext<Me>();

function Root() {
  const session = useSession();
  return (
    <Loaded query={session}>
      {(viewer) => viewer ? <Layout viewer={viewer} /> : <Gate title="運営の画面">登録された運営スタッフだけが使えます。</Gate>}
    </Loaded>
  );
}

function Layout({ viewer }: { viewer: Viewer }) {
  // 管理者は、すべての操作ができる。
  const can = (...roles: Role[]) => ["admin", ...roles].some((r) => viewer.roles.includes(r));
  const shops = useQuery(SellerService.method.listShops, { status: ShopStatus.APPLIED, pageSize: reviewPageSize }, { refetchInterval: 30_000 });
  const products = useQuery(CatalogService.method.listProductsForReview, { pageSize: reviewPageSize }, { enabled: can("product_reviewer"), refetchInterval: 30_000 });
  const menu: { to: string; text: string; icon: IconName; count?: number | undefined; show: boolean }[] = [
    { to: "/", text: "ホーム", icon: "home", show: true },
    { to: "/shops", text: "店舗", icon: "shop", count: shops.data?.shops.length, show: true },
    { to: "/products", text: "商品の審査", icon: "products", count: products.data?.products.length, show: can("product_reviewer") },
    { to: "/categories", text: "カテゴリ", icon: "category", show: can("product_reviewer") },
    { to: "/mail", text: "メールの記録", icon: "mail", show: true },
    { to: "/staff", text: "スタッフ", icon: "people", show: can() },
  ];
  return (
    <div className="app">
      <div className="side">
        <Link className="logo" to="/"><Lantern /><span>nakamise<small>運営</small></span></Link>
        <nav className="nav" aria-label="メニュー">
          {menu.filter((m) => m.show).map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === "/"}><Icon name={m.icon} />{m.text}{!!m.count && <span className="count" aria-label={`審査待ち ${m.count}件`}>{m.count >= reviewPageSize ? `${reviewPageSize}+` : m.count}</span>}</NavLink>
          ))}
        </nav>
        <Account name={viewer.name} email={viewer.email} />
      </div>
      <main className="main"><Outlet context={{ viewer, can } satisfies Me} /></main>
    </div>
  );
}

const Missing = () => <Empty title="ページが見つかりません"><Link className="button" to="/">最初の画面へ</Link></Empty>;

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: HomePage },
      { path: "shops", Component: ShopsPage },
      { path: "shops/:shopId", Component: ShopPage },
      { path: "products", Component: ProductsPage },
      { path: "shops/:shopId/products/:productId", Component: ProductPage },
      { path: "categories", Component: CategoriesPage },
      { path: "mail", Component: MailPage },
      { path: "staff", Component: StaffPage },
      { path: "*", Component: Missing },
    ],
  },
]);
