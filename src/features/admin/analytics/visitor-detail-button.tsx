"use client";

import { useState, useTransition } from "react";
import { getVisitorDetailAction } from "./actions";
import type { VisitorDetail } from "@/lib/analytics/dashboard";

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function sourceText(item: { sourceName: string; referrerHost: string | null; searchQuery: string | null }) {
  const parts = [item.sourceName];
  if (item.referrerHost && item.referrerHost !== item.sourceName) parts.push(item.referrerHost);
  if (item.searchQuery) parts.push(`키워드: ${item.searchQuery}`);
  return parts.filter(Boolean).join(" / ");
}

export function VisitorDetailButton({
  visitorKey,
  children,
  className,
}: {
  visitorKey: string;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<VisitorDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function show() {
    setOpen(true);
    if (detail) return;
    setFailed(false);
    startTransition(async () => {
      const result = await getVisitorDetailAction(visitorKey);
      if (result) setDetail(result);
      else setFailed(true);
    });
  }

  return (
    <>
      <button type="button" onClick={show} className={className ?? "font-black text-brand-accent underline-offset-2 hover:underline"}>
        {children}
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" onClick={() => setOpen(false)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-black">익명 방문자 {visitorKey.slice(0, 6).toUpperCase()} 열람 내역</h3>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-1.5 text-sm font-black text-stone-500 hover:bg-stone-100">닫기</button>
            </div>
            <p className="mt-1 text-xs text-stone-400">최근 90일 기준 · 매물 상세 열람 기록</p>
            {pending && !detail ? <p className="mt-6 text-sm text-stone-500">불러오는 중...</p> : null}
            {failed ? <p className="mt-6 text-sm text-red-600">열람 내역을 불러오지 못했습니다.</p> : null}
            {detail ? (
              <>
                {detail.views.length ? (
                  <table className="mt-4 w-full text-left text-sm">
                    <thead className="text-xs text-stone-400">
                      <tr><th className="py-2 pr-2">매물번호</th><th className="py-2 pr-2">횟수</th><th className="py-2 pr-2">마지막 열람</th><th className="py-2">유입</th></tr>
                    </thead>
                    <tbody>
                      {detail.views.map((view) => (
                        <tr key={view.propertyNumber} className="border-t border-stone-100 align-top">
                          <td className="py-2 pr-2 font-black">{view.propertyNumber}</td>
                          <td className="py-2 pr-2">{view.viewCount}회</td>
                          <td className="py-2 pr-2 whitespace-nowrap">{formatTime(view.lastViewedAt)}</td>
                          <td className="py-2 text-xs text-stone-500">{sourceText(view)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="mt-6 text-sm text-stone-400">기록된 매물 열람이 없습니다.</p>
                )}
                {detail.sources.length ? (
                  <div className="mt-5 border-t border-stone-100 pt-4">
                    <h4 className="text-sm font-black">최근 유입 경로</h4>
                    <ul className="mt-2 space-y-1 text-xs text-stone-500">
                      {detail.sources.map((source, index) => (
                        <li key={index}>{sourceText(source)} · {source.visitCount}회 · {formatTime(source.lastSeen)}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
