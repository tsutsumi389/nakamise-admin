const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Asia/Tokyo" });

/** 日本時間の今月から、12か月前までの月。新しい順。 */
export function recentMonths(now: Date): { value: string; text: string }[] {
  const get = (type: string) => Number(parts.formatToParts(now).find((p) => p.type === type)?.value);
  const current = get("year") * 12 + get("month") - 1;
  return Array.from({ length: 13 }, (_, i) => {
    const year = Math.floor((current - i) / 12);
    const month = ((current - i) % 12) + 1;
    return { value: `${year}-${String(month).padStart(2, "0")}`, text: `${year}年${month}月` };
  });
}
