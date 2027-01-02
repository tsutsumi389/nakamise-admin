import { useQuery } from "@connectrpc/connect-query";
import { AccountingService } from "@nakamise/contracts/accounting/v1/accounting_service";
import { ExperimentService, ExperimentState } from "@nakamise/contracts/analytics/v1/experiment_service";
import { CatalogService } from "@nakamise/contracts/catalog/v1/catalog_service";
import { SellerService, ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { SettlementService, SettlementStatus } from "@nakamise/contracts/settlement/v1/settlement_service";
import { createBrowserRouter, Link, Outlet, useOutletContext } from "react-router";
import { SupportService, ThreadStatus } from "@nakamise/contracts/support/v1/support_service";
import type { Role } from "./labels.ts";
import { AccountingPage } from "./pages/accounting.tsx";
import { AnalyticsPage } from "./pages/analytics.tsx";
import { CategoriesPage } from "./pages/categories.tsx";
import { ConsultationPage, ConsultationsPage } from "./pages/consultations.tsx";
import { CouponsPage } from "./pages/coupons.tsx";
import { ExperimentPage, ExperimentsPage, NewExperimentPage } from "./pages/experiments.tsx";
import { FeaturePage, FeaturesPage, NewFeaturePage } from "./pages/features.tsx";
import { HomePage } from "./pages/home.tsx";
import { MailPage } from "./pages/mail.tsx";
import { OrderPage, OrdersPage } from "./pages/orders.tsx";
import { PayoutPage, PayoutsPage } from "./pages/payouts.tsx";
import { ProductPage, ProductsPage } from "./pages/products.tsx";
import { RankingPage } from "./pages/ranking.tsx";
import { ReportsPage } from "./pages/reports.tsx";
import { ReviewsPage } from "./pages/reviews.tsx";
import { ShopPage, ShopsPage } from "./pages/shops.tsx";
import { StaffPage } from "./pages/staff.tsx";
import { WordsPage } from "./pages/words.tsx";
import { type MenuGroup, type MenuItem, Side } from "./shared/menu.tsx";
import { useSession, type Viewer } from "./shared/session.ts";
import { Account, Empty, Gate, Lantern, Loaded, Toasts } from "./shared/ui.tsx";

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
  const experiments = useQuery(ExperimentService.method.listExperiments, { pageSize: reviewPageSize }, { enabled: can(), refetchInterval: 300_000 });
  const undecided = experiments.data?.experiments.filter((e) => e.state === ExperimentState.AWAITING_DECISION).length;
  const payouts = (toApprove.data?.settlements.length ?? 0) + (refused.data?.settlements.length ?? 0);
  const only = (items: (MenuItem & { show?: boolean })[]): MenuItem[] => items.filter((i) => i.show !== false).map(({ to, text, icon, count, end, main }) => ({ to, text, icon, count, end: !!end, main: !!main }));
  const groups: MenuGroup[] = [
    { items: only([{ to: "/", text: "ホーム", icon: "home", end: true, main: true }]) },
    { title: "審査と対応", items: only([
      { to: "/shops", text: "店舗", icon: "shop", count: shops.data?.shops.length, main: true },
      { to: "/products", text: "商品の審査", icon: "products", count: products.data?.products.length, show: can("product_reviewer"), main: true },
      { to: "/orders", text: "注文", icon: "orders", show: can("support") },
      { to: "/consultations", text: "相談", icon: "chat", count: consultations.data?.threads.length, show: can("support"), main: true },
      { to: "/reports", text: "通報", icon: "flag", count: reports.data?.reports.length, show: can("support", "product_reviewer") },
      { to: "/reviews", text: "レビュー", icon: "star", show: can("support") },
    ]) },
    { title: "お金", items: only([
      { to: "/payouts", text: "支払い", icon: "money", count: payouts, show: can("accountant") },
      { to: "/accounting", text: "会計", icon: "ledger", count: found.data?.discrepancies.length, show: can("accountant") },
      { to: "/analytics", text: "分析", icon: "chart" },
      { to: "/ranking", text: "売れ筋", icon: "star" },
    ]) },
    { title: "モールの管理", items: only([
      { to: "/features", text: "特集", icon: "ledger", show: can("product_reviewer") },
      { to: "/words", text: "探された言葉", icon: "chat", show: can("product_reviewer") },
      { to: "/experiments", text: "A/Bテスト", icon: "chart", count: undecided },
      { to: "/coupons", text: "クーポン", icon: "ticket", show: can() },
      { to: "/categories", text: "カテゴリ", icon: "category", show: can("product_reviewer") },
      { to: "/mail", text: "メールの記録", icon: "mail", show: can("support") },
      { to: "/staff", text: "スタッフ", icon: "people", show: can() },
    ]) },
  ];
  return (
    <div className="app">
      <Side groups={groups} account={<Account name={viewer.name} email={viewer.email} />} brand={<Link className="logo" to="/"><Lantern /><span>nakamise<small>運営</small></span></Link>} />
      <main className="main"><Outlet context={{ viewer, can } satisfies Me} /></main>
      <Toasts />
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
      { path: "orders", Component: OrdersPage },
      { path: "orders/:orderId", Component: OrderPage },
      { path: "categories", Component: CategoriesPage },
      { path: "consultations", Component: ConsultationsPage },
      { path: "consultations/:threadId", Component: ConsultationPage },
      { path: "reports", Component: ReportsPage },
      { path: "reviews", Component: ReviewsPage },
      { path: "features", Component: FeaturesPage },
      { path: "features/new", Component: NewFeaturePage },
      { path: "features/:featureId", Component: FeaturePage },
      { path: "experiments", Component: ExperimentsPage },
      { path: "experiments/new", Component: NewExperimentPage },
      { path: "experiments/:experimentId", Component: ExperimentPage },
      { path: "coupons", Component: CouponsPage },
      { path: "analytics", Component: AnalyticsPage },
      { path: "ranking", Component: RankingPage },
      { path: "payouts", Component: PayoutsPage },
      { path: "payouts/:shopId/:settlementId", Component: PayoutPage },
      { path: "accounting", Component: AccountingPage },
      { path: "mail", Component: MailPage },
      { path: "words", Component: WordsPage },
      { path: "staff", Component: StaffPage },
      { path: "*", Component: Missing },
    ],
  },
]);
