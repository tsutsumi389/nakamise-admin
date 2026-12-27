import { useQuery } from "@connectrpc/connect-query";
import { SellerService } from "@nakamise/contracts/seller/v1/seller_service";

/** 店舗のIDから名前を出す。同じ店舗は1回だけ取りに行く。 */
export function ShopName({ id }: { id: string }) {
  const shop = useQuery(SellerService.method.getShop, { shopId: id }, { staleTime: 300_000 });
  return shop.data?.shop?.profile?.name ?? (shop.error ? "名前を取れない店舗" : "…");
}
