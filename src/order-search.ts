import type { SellerOrderStatus } from "@nakamise/contracts/order/v1/order_service";
import { OrderStatus } from "@nakamise/contracts/order/v1/order_service";

/** 注文番号か電話番号。注文番号は「ABCDE-12345」の形で、間のハイフンはなくてもよい。 */
export function wordOf(input: string): { orderNumber?: string; phoneNumber?: string } {
  const s = input.normalize("NFKC").replaceAll(/[\s\-‐‑–—―−ー]/g, "").toUpperCase();
  if (!s) return {};
  if (/^0\d{9,10}$/.test(s)) return { phoneNumber: s };
  return { orderNumber: /^[A-Z0-9]{10}$/.test(s) ? `${s.slice(0, 5)}-${s.slice(5)}` : input.trim() };
}

/** 状態の選び方。注文が成立していないものは「o」、店舗別注文の状態は「s」を番号の前に付ける。 */
export function statusOf(value: string): { status?: OrderStatus; sellerOrderStatus?: SellerOrderStatus } {
  const n = Number(value.slice(1));
  if (!Number.isInteger(n) || n <= 0) return {};
  if (value.startsWith("o")) return { status: n };
  return value.startsWith("s") ? { status: OrderStatus.CONFIRMED, sellerOrderStatus: n } : {};
}
