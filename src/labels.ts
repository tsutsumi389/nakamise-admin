import { ProductStatus, TaxCategory } from "@nakamise/contracts/catalog/v1/catalog_service";
import { MessageStatus } from "@nakamise/contracts/notification/v1/notification_service";
import { ShopStatus } from "@nakamise/contracts/seller/v1/seller_service";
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
  { id: "shop_reviewer", text: "出店審査", detail: "出店の承認、店舗の休止と再開" },
  { id: "product_reviewer", text: "商品審査", detail: "商品の承認、販売の停止、カテゴリ" },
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
