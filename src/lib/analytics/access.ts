import "server-only";

import { cookies, headers } from "next/headers";
import {
  hashNetworkAddress,
  hashVisitorId,
  isLikelyBot,
  VISITOR_COOKIE_NAME,
} from "@/lib/analytics/visit";
import { getAdminSession, isInternalAnalyticsVisitor } from "@/lib/auth/session";
import {
  createAnalyticsClient,
  getAnalyticsSharedSecret,
} from "@/lib/supabase/analytics";

export type ViewAccessStatus = "ok" | "limited" | "pending" | "blocked";

export const PHONE_PATTERN = /^[0-9]{2,3}-?[0-9]{3,4}-?[0-9]{4}$/;

export interface VisitorIdentity {
  visitorHash: string | null;
  networkHash: string | null;
}

// 관리자·내부 방문·검색엔진 봇은 열람 제어와 차단 대상에서 제외합니다.
export async function isExemptFromAccessControl() {
  const headerList = await headers();
  if (isLikelyBot(headerList.get("user-agent") ?? "")) return true;
  if (await getAdminSession()) return true;
  return isInternalAnalyticsVisitor();
}

export async function getVisitorIdentity(): Promise<VisitorIdentity> {
  const cookieStore = await cookies();
  const headerList = await headers();
  const visitorId = cookieStore.get(VISITOR_COOKIE_NAME)?.value;
  return {
    visitorHash: visitorId ? hashVisitorId(visitorId) : null,
    networkHash: hashNetworkAddress(headerList),
  };
}

// 통계 DB 오류가 사이트 열람을 막지 않도록, 확인에 실패하면 허용(ok)으로 처리합니다.
export async function checkViewAccess(
  propertyNumber: string | null,
): Promise<ViewAccessStatus> {
  try {
    if (await isExemptFromAccessControl()) return "ok";
    const identity = await getVisitorIdentity();
    if (!identity.visitorHash && !identity.networkHash) return "ok";
    const { data, error } = await createAnalyticsClient().rpc("check_view_access", {
      p_secret: getAnalyticsSharedSecret(),
      p_visitor_hash: identity.visitorHash,
      p_network_hash: identity.networkHash,
      p_property_number: propertyNumber,
    });
    if (error || !data) return "ok";
    const status = (data as { status?: string }).status;
    return status === "limited" || status === "pending" || status === "blocked"
      ? status
      : "ok";
  } catch {
    return "ok";
  }
}

export async function submitAccessRequest(input: {
  propertyNumber: string | null;
  name: string;
  phone: string;
}): Promise<ViewAccessStatus> {
  if (await isExemptFromAccessControl()) return "ok";
  const identity = await getVisitorIdentity();
  if (!identity.visitorHash && !identity.networkHash) return "ok";
  const { data, error } = await createAnalyticsClient().rpc("submit_access_request", {
    p_secret: getAnalyticsSharedSecret(),
    p_visitor_hash: identity.visitorHash,
    p_network_hash: identity.networkHash,
    p_property_number: input.propertyNumber,
    p_name: input.name,
    p_phone: input.phone,
  });
  if (error) throw new Error("access request failed");
  const status = (data as { status?: string } | null)?.status;
  return status === "limited" || status === "pending" || status === "blocked"
    ? status
    : "ok";
}
