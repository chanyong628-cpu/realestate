export const kstTimeZone = "Asia/Seoul";

/**
 * 서버(Vercel UTC)와 브라우저 시간대에 상관없이 한국시간으로 날짜·시간을 표시합니다.
 * `options`에 dateStyle/timeStyle 또는 year·month·day·hour 등을 넘길 수 있습니다.
 */
export function formatKstDateTime(
  value: string | number | Date,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  },
) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: kstTimeZone,
    ...options,
  }).format(date);
}
