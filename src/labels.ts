import { Account, DiscrepancyKind, JournalKind } from "@nakamise/contracts/accounting/v1/accounting_service";
import { ProductStatus, TaxCategory } from "@nakamise/contracts/catalog/v1/catalog_service";
import { MessageStatus } from "@nakamise/contracts/notification/v1/notification_service";
import { ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
import { SettlementStatus } from "@nakamise/contracts/settlement/v1/settlement_service";
import { ReportReason } from "@nakamise/contracts/support/v1/support_service";
import type { Label } from "./shared/ui.tsx";

export const shopLabels: Record<ShopStatus, Label> = {
  [ShopStatus.UNSPECIFIED]: { text: "不明", tone: "off" },
  [ShopStatus.APPLIED]: { text: "審査待ち", tone: "wait" },
  [ShopStatus.ACTIVE]: { text: "営業中", tone: "good" },
  [ShopStatus.SUSPENDED]: { text: "休止中", tone: "bad" },
  [ShopStatus.CLOSED]: { text: "退店", tone: "off" },
  [ShopStatus.REJECTED]: { text: "不承認", tone: "off" },
};

export const productLabels: Record<ProductStatus, Label> = {
  [ProductStatus.UNSPECIFIED]: { text: "不明", tone: "off" },
  [ProductStatus.DRAFT]: { text: "下書き", tone: "off" },
  [ProductStatus.IN_REVIEW]: { text: "審査待ち", tone: "wait" },
  [ProductStatus.PUBLISHED]: { text: "公開中", tone: "good" },
  [ProductStatus.STOPPED]: { text: "販売停止", tone: "bad" },
  [ProductStatus.ARCHIVED]: { text: "販売終了", tone: "off" },
};

export const taxLabels: Record<TaxCategory, string> = {
  [TaxCategory.UNSPECIFIED]: "",
  [TaxCategory.STANDARD]: "標準税率（10%）",
  [TaxCategory.REDUCED]: "軽減税率（8%）",
};

export const roles = [
  { id: "admin", text: "管理者", detail: "すべての操作と、スタッフの登録" },
  { id: "shop_reviewer", text: "出店審査", detail: "出店の承認、店舗の休止と再開、手数料率の変更" },
  { id: "product_reviewer", text: "商品審査", detail: "商品の承認、販売の停止、カテゴリ" },
  { id: "support", text: "顧客対応", detail: "お客さまと店舗の相談、商品の通報、レビュー" },
  { id: "accountant", text: "経理", detail: "売上の締め、出店者への支払い、会計の記録" },
] as const;

export type Role = (typeof roles)[number]["id"];
export const roleText = (id: string) => roles.find((r) => r.id === id)?.text ?? id;

export const mailLabels: Record<MessageStatus, Label> = {
  [MessageStatus.UNSPECIFIED]: { text: "不明", tone: "off" },
  [MessageStatus.PENDING]: { text: "送信待ち", tone: "wait" },
  [MessageStatus.SENT]: { text: "送信済み", tone: "good" },
  [MessageStatus.FAILED]: { text: "送れず", tone: "bad" },
  [MessageStatus.SKIPPED]: { text: "送らず", tone: "off" },
};

export const settlementLabels: Record<SettlementStatus, Label> = {
  [SettlementStatus.UNSPECIFIED]: { text: "不明", tone: "off" },
  [SettlementStatus.CLOSED]: { text: "承認待ち", tone: "wait" },
  [SettlementStatus.PAYING]: { text: "送金中", tone: "wait" },
  [SettlementStatus.PAID]: { text: "支払い済み", tone: "good" },
  [SettlementStatus.FAILED]: { text: "送金できず", tone: "bad" },
  [SettlementStatus.CARRIED_OVER]: { text: "支払いなし", tone: "off" },
};

export const accountLabels: Record<Account, string> = {
  [Account.UNSPECIFIED]: "不明",
  [Account.PROVIDER_RECEIVABLE]: "未収入金",
  [Account.SHOP_DEPOSIT]: "預り金",
  [Account.COMMISSION_REVENUE]: "販売手数料",
  [Account.CONSUMPTION_TAX]: "仮受消費税",
  [Account.PROMOTION_EXPENSE]: "販売促進費",
};

export const journalLabels: Record<JournalKind, string> = {
  [JournalKind.UNSPECIFIED]: "不明",
  [JournalKind.SALE]: "売上",
  [JournalKind.REFUND]: "返金",
  [JournalKind.COMMISSION]: "手数料",
  [JournalKind.PAYOUT]: "支払い",
  [JournalKind.PROMOTION]: "販促の負担",
  [JournalKind.PROMOTION_REVERSAL]: "販促の負担の戻し",
};

export const discrepancyLabels: Record<DiscrepancyKind, string> = {
  [DiscrepancyKind.UNSPECIFIED]: "不明な違い",
  [DiscrepancyKind.MISSING_AT_PROVIDER]: "決済代行会社に記録がない",
  [DiscrepancyKind.UNKNOWN_AT_PROVIDER]: "決済代行会社にだけ記録がある",
  [DiscrepancyKind.PROVIDER_AMOUNT]: "決済代行会社と額が違う",
  [DiscrepancyKind.NOT_IN_JOURNAL]: "会計の記録がない",
  [DiscrepancyKind.JOURNAL_AMOUNT]: "会計の記録と額が違う",
  [DiscrepancyKind.ONLY_IN_JOURNAL]: "会計にだけ記録がある",
};

export const reportReasons: Record<ReportReason, string> = {
  [ReportReason.UNSPECIFIED]: "不明",
  [ReportReason.DANGEROUS]: "危険な商品、売ってはいけない商品",
  [ReportReason.COUNTERFEIT]: "偽物や、権利を侵している疑い",
  [ReportReason.MISLEADING]: "説明が事実と違う",
  [ReportReason.OTHER]: "そのほか",
};
