import "server-only";

import {
  createAnalyticsClient,
  getAnalyticsSharedSecret,
} from "@/lib/supabase/analytics";

export type AnalyticsRangeDays = 7 | 30 | 90;

export interface AnalyticsCountItem {
  label: string;
  count: number;
}

export interface AnalyticsClickItem extends AnalyticsCountItem {
  rate: number;
}

export interface RepeatVisitorItem extends AnalyticsCountItem {
  visitorKey: string;
  lastSeen: string;
  visitDays: number;
}

export interface AdminAnalyticsData {
  available: boolean;
  rangeDays: AnalyticsRangeDays;
  todayVisitors: number;
  totalVisitors: number;
  topProperties: AnalyticsClickItem[];
  sources: AnalyticsCountItem[];
  searches: AnalyticsCountItem[];
  repeatVisitors14: RepeatVisitorItem[];
  repeatVisitors28: RepeatVisitorItem[];
  repeatLoginAttempts: RepeatVisitorItem[];
}

interface DashboardRpcResult {
  today_visitors?: number;
  total_visitors?: number;
  top_properties?: Array<{ label: string; count: number; rate: number }>;
  sources?: Array<{ label: string; count: number }>;
  searches?: Array<{ label: string; count: number }>;
  repeat_visitors_14?: Array<{ visitor_hash: string; count: number; visit_days: number; last_seen: string }>;
  repeat_visitors_28?: Array<{ visitor_hash: string; count: number; visit_days: number; last_seen: string }>;
  repeat_logins?: Array<{ visitor_hash: string; count: number; visit_days: number; last_seen: string }>;
}

function repeatItems(
  items: DashboardRpcResult["repeat_visitors_14"] = [],
): RepeatVisitorItem[] {
  return (items ?? []).map((item) => ({
    visitorKey: item.visitor_hash,
    label: `익명 방문자 ${item.visitor_hash.slice(0, 6).toUpperCase()}`,
    count: item.count,
    visitDays: item.visit_days,
    lastSeen: item.last_seen,
  }));
}

function emptyData(rangeDays: AnalyticsRangeDays): AdminAnalyticsData {
  return {
    available: false,
    rangeDays,
    todayVisitors: 0,
    totalVisitors: 0,
    topProperties: [],
    sources: [],
    searches: [],
    repeatVisitors14: [],
    repeatVisitors28: [],
    repeatLoginAttempts: [],
  };
}

export async function getAdminAnalytics(
  rangeDays: AnalyticsRangeDays,
): Promise<AdminAnalyticsData> {
  try {
    const { data, error } = await createAnalyticsClient().rpc(
      "get_analytics_dashboard",
      {
        p_secret: getAnalyticsSharedSecret(),
        p_range_days: rangeDays,
      },
    );
    if (error) {
      console.error("Admin analytics query failed:", { code: error.code });
      return emptyData(rangeDays);
    }

    const result = (data ?? {}) as DashboardRpcResult;
    return {
      available: true,
      rangeDays,
      todayVisitors: Number(result.today_visitors ?? 0),
      totalVisitors: Number(result.total_visitors ?? 0),
      topProperties: result.top_properties ?? [],
      sources: result.sources ?? [],
      searches: result.searches ?? [],
      repeatVisitors14: repeatItems(result.repeat_visitors_14),
      repeatVisitors28: repeatItems(result.repeat_visitors_28),
      repeatLoginAttempts: repeatItems(result.repeat_logins),
    };
  } catch (error) {
    console.error("Admin analytics unavailable:", {
      code: error instanceof Error ? error.name : "UNKNOWN",
    });
    return emptyData(rangeDays);
  }
}

export type AccessRequestStatus = "pending" | "free" | "blocked";

export interface AccessRequestItem {
  id: number;
  visitorKey: string;
  visitorCode: string;
  name: string;
  phone: string;
  status: AccessRequestStatus;
  viewedCount: number;
  requestedAt: string;
  source: string;
}

export interface VisitorViewItem {
  propertyNumber: string;
  viewCount: number;
  lastViewedAt: string;
  sourceName: string;
  referrerHost: string | null;
  searchQuery: string | null;
}

export interface VisitorSourceItem {
  sourceName: string;
  referrerHost: string | null;
  searchQuery: string | null;
  visitCount: number;
  lastSeen: string;
}

export interface VisitorDetail {
  visitorCode: string;
  views: VisitorViewItem[];
  sources: VisitorSourceItem[];
}

export async function getAccessRequests(): Promise<AccessRequestItem[]> {
  try {
    const { data, error } = await createAnalyticsClient().rpc("list_access_requests", {
      p_secret: getAnalyticsSharedSecret(),
    });
    if (error || !Array.isArray(data)) return [];
    return (data as Array<Record<string, unknown>>).map((row) => {
      const key = String(row.visitor_key ?? "");
      const sourceName = row.source_name ? String(row.source_name) : "";
      const query = row.search_query ? String(row.search_query) : "";
      return {
        id: Number(row.id),
        visitorKey: key,
        visitorCode: key.slice(0, 6).toUpperCase(),
        name: String(row.name ?? ""),
        phone: String(row.phone ?? ""),
        status: row.status as AccessRequestStatus,
        viewedCount: Number(row.viewed_count ?? 0),
        requestedAt: String(row.requested_at ?? ""),
        source: [sourceName, query].filter(Boolean).join(" · ") || "-",
      };
    });
  } catch {
    return [];
  }
}

export async function getVisitorDetail(
  visitorKey: string,
  days = 90,
): Promise<VisitorDetail | null> {
  try {
    const { data, error } = await createAnalyticsClient().rpc("get_visitor_views", {
      p_secret: getAnalyticsSharedSecret(),
      p_visitor_key: visitorKey,
      p_days: days,
    });
    if (error || !data) return null;
    const result = data as {
      views?: Array<Record<string, unknown>>;
      sources?: Array<Record<string, unknown>>;
    };
    return {
      visitorCode: visitorKey.slice(0, 6).toUpperCase(),
      views: (result.views ?? []).map((row) => ({
        propertyNumber: String(row.property_number ?? ""),
        viewCount: Number(row.view_count ?? 0),
        lastViewedAt: String(row.last_viewed_at ?? ""),
        sourceName: String(row.source_name ?? ""),
        referrerHost: row.referrer_host ? String(row.referrer_host) : null,
        searchQuery: row.search_query ? String(row.search_query) : null,
      })),
      sources: (result.sources ?? []).map((row) => ({
        sourceName: String(row.source_name ?? ""),
        referrerHost: row.referrer_host ? String(row.referrer_host) : null,
        searchQuery: row.search_query ? String(row.search_query) : null,
        visitCount: Number(row.visit_count ?? 0),
        lastSeen: String(row.last_seen ?? ""),
      })),
    };
  } catch {
    return null;
  }
}
