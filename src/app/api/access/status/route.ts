import { NextResponse } from "next/server";
import { checkViewAccess } from "@/lib/analytics/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 목록·검색 화면용: 차단 여부만 알려줍니다. (열람 개수는 매물 상세 화면에서만 판단)
export async function GET() {
  const status = await checkViewAccess(null);
  return NextResponse.json(
    { blocked: status === "blocked" },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
