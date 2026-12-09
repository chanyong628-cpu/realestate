"use client";

import { useEffect, useState } from "react";
import { AccessBlockedNotice } from "./access-request-form";

// 차단된 이용자에게 목록·검색 화면도 보이지 않도록 덮습니다. (정적 페이지 캐시를 유지하기 위해 클라이언트에서 확인)
export function AccessGuard() {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/access/status", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { blocked?: boolean } | null) => {
        if (!cancelled && data?.blocked) setBlocked(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!blocked) return null;
  return (
    <div className="fixed inset-0 z-[100] overflow-auto bg-white">
      <AccessBlockedNotice />
    </div>
  );
}
