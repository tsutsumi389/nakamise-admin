import { useQuery } from "@connectrpc/connect-query";
import { AccountingService } from "@nakamise/contracts/accounting/v1/accounting_service";
import { CatalogService } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService, ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { SettlementService, SettlementStatus } from "@nakamise/contracts/settlement/v1/settlement_service";
import { createBrowserRouter, Link, NavLink, Outlet, useOutletContext } from "react-router";
import { SupportService, ThreadStatus } from "@nakamise/contracts/support/v1/support_service";
import type { Role } from "./labels.ts";
import { AccountingPage } from "./pages/accounting.tsx";
import { AnalyticsPage } from "./pages/analytics.tsx";
import { CategoriesPage } from "./pages/categories.tsx";
import { ConsultationPage, ConsultationsPage } from "./pages/consultations.tsx";
import { CouponsPage } from "./pages/coupons.tsx";
import { HomePage } from "./pages/home.tsx";
import { MailPage } from "./pages/mail.tsx";
import { PayoutPage, PayoutsPage } from "./pages/payouts.tsx";
import { ProductPage, ProductsPage } from "./pages/products.tsx";
import { ReportsPage } from "./pages/reports.tsx";
import { ReviewsPage } from "./pages/reviews.tsx";
import { ShopPage, ShopsPage } from "./pages/shops.tsx";
import { StaffPage } from "./pages/staff.tsx";
import { useSession, type Viewer } from "./shared/session.ts";
import { Account, Empty, Gate, Icon, type IconName, Lantern, Loaded, Menu } from "./shared/ui.tsx";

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
  const toApprove = useQuery(SettlementService.method.listSettlements, { status: SettlementStatus.CLOSED, pageSize: reviewPageSize }, { enabled: can("accountant"), refetchInterval: 30_000 });
  const refused = useQuery(SettlementService.method.listSettlements, { status: SettlementStatus.FAILED, pageSize: reviewPageSize }, { enabled: can("accountant"), refetchInterval: 30_000 });
  const found = useQuery(AccountingService.method.listDiscrepancies, {}, { enabled: can("accountant"), refetchInterval: 30_000 });
  const consultations = useQuery(SupportService.method.listThreads, { status: ThreadStatus.ESCALATED, pageSize: reviewPageSize }, { enabled: can("support"), refetchInterval: 30_000 });
  const reports = useQuery(SupportService.method.listReports, { pageSize: reviewPageSize }, { enabled: can("support", "product_reviewer"), refetchInterval: 30_000 });
  const payouts = (toApprove.data?.settlements.length ?? 0) + (refused.data?.settlements.length ?? 0);
  const menu: { to: string; text: string; icon: IconName; count?: number | undefined; show: boolean }[] = [
    { to: "/", text: "ホーム", icon: "home", show: true },
    { to: "/shops", text: "店舗", icon: "shop", count: shops.data?.shops.length, show: true },
    { to: "/products", text: "商品の審査", icon: "products", count: products.data?.products.length, show: can("product_reviewer") },
    { to: "/categories", text: "カテゴリ", icon: "category", show: can("product_reviewer") },
    { to: "/consultations", text: "相談", icon: "chat", count: consultations.data?.threads.length, show: can("support") },
    { to: "/reports", text: "通報", icon: "flag", count: reports.data?.reports.length, show: can("support", "product_reviewer") },
    { to: "/reviews", text: "レビュー", icon: "star", show: can("support") },
    { to: "/coupons", text: "クーポン", icon: "ticket", show: can() },
    { to: "/analytics", text: "分析", icon: "chart", show: true },
    { to: "/payouts", text: "支払い", icon: "money", count: payouts, show: can("accountant") },
    { to: "/accounting", text: "会計", icon: "ledger", count: found.data?.discrepancies.length, show: can("accountant") },
    { to: "/mail", text: "メールの記録", icon: "mail", show: true },
    { to: "/staff", text: "スタッフ", icon: "people", show: can() },
  ];
  return (
    <div className="app">
      <div className="side">
        <Link className="logo" to="/"><Lantern /><span>nakamise<small>運営</small></span></Link>
        <Menu>
          {menu.filter((m) => m.show).map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === "/"}><Icon name={m.icon} />{m.text}{!!m.count && <span className="count" aria-label={`対応待ち ${m.count}件`}>{m.count >= reviewPageSize ? `${reviewPageSize}+` : m.count}</span>}</NavLink>
          ))}
        </Menu>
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
      { path: "consultations", Component: ConsultationsPage },
      { path: "consultations/:threadId", Component: ConsultationPage },
      { path: "reports", Component: ReportsPage },
      { path: "reviews", Component: ReviewsPage },
      { path: "coupons", Component: CouponsPage },
      { path: "analytics", Component: AnalyticsPage },
      { path: "payouts", Component: PayoutsPage },
      { path: "payouts/:shopId/:settlementId", Component: PayoutPage },
      { path: "accounting", Component: AccountingPage },
      { path: "mail", Component: MailPage },
      { path: "staff", Component: StaffPage },
      { path: "*", Component: Missing },
    ],
  },
]);
