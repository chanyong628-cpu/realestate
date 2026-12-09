import { setAccessStatusAction } from "./actions";
import { VisitorDetailButton } from "./visitor-detail-button";
import { formatKstDateTime } from "@/lib/format/kst";
import type { AccessRequestItem, AccessRequestStatus } from "@/lib/analytics/dashboard";

const statusLabel: Record<AccessRequestStatus, string> = {
  pending: "승인 대기",
  free: "허용",
  blocked: "차단",
};
const statusStyle: Record<AccessRequestStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  free: "bg-emerald-100 text-emerald-800",
  blocked: "bg-red-100 text-red-700",
};

function ActionButton({ id, status, label, tone }: { id: number; status: AccessRequestStatus; label: string; tone: string }) {
  return (
    <form action={setAccessStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className={`rounded-lg px-3 py-1.5 text-xs font-black ${tone}`}>{label}</button>
    </form>
  );
}

export function AccessRequestsSection({ items }: { items: AccessRequestItem[] }) {
  const pendingCount = items.filter((item) => item.status === "pending").length;
  return (
    <div className="mt-5 rounded-2xl border border-stone-200 p-5">
      <h3 className="font-black">이용자 허락 <span className="ml-1 text-sm font-bold text-stone-400">승인 대기 {pendingCount}건</span></h3>
      <p className="mt-1 text-xs leading-5 text-stone-500">24시간 안에 매물 상세를 20건 이상 열람해 성함·연락처를 남긴 방문자입니다. 허용하면 이후 제한 없이 열람하고, 차단하면 사이트 열람이 막힙니다.</p>
      {items.length ? (
        <ul className="mt-4 divide-y divide-stone-100">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <VisitorDetailButton visitorKey={item.visitorKey}>{item.visitorCode}</VisitorDetailButton>
                  <b>{item.name}</b>
                  <a href={`tel:${item.phone}`} className="text-stone-600">{item.phone}</a>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-black ${statusStyle[item.status]}`}>{statusLabel[item.status]}</span>
                </p>
                <p className="mt-1 text-xs text-stone-400">{formatKstDateTime(item.requestedAt)} 요청 · 당시 열람 {item.viewedCount}건 · 최근 유입 {item.source}</p>
              </div>
              <div className="flex gap-2">
                {item.status !== "free" ? <ActionButton id={item.id} status="free" label={item.status === "blocked" ? "차단 해제(허용)" : "허용"} tone="bg-emerald-600 text-white" /> : null}
                {item.status !== "blocked" ? <ActionButton id={item.id} status="blocked" label={item.status === "free" ? "허용 취소(차단)" : "차단"} tone="bg-red-600 text-white" /> : null}
                {item.status !== "pending" ? <ActionButton id={item.id} status="pending" label="대기로 되돌리기" tone="bg-stone-200 text-stone-700" /> : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-stone-400">아직 접수된 요청이 없습니다.</p>
      )}
    </div>
  );
}
