import { z } from "zod";
import { authorizePropertyApiRequest } from "../cy-property-api/auth";
import {
  errorResponse,
  PropertyApiHttpError,
  readLimitedJson,
  successResponse,
  zodErrorResponse,
} from "../cy-property-api/http";

/**
 * 2026-12-06 추가: 광고프로그램(cy_ad_program.py)이 매물별 플랫폼 상태를
 * 광고현황판(ad_status)에 자동으로 적는 창구.
 * - 매물 등록 API와 같은 비밀키(CY_PROPERTY_API_SECRET)를 쓴다.
 * - ad_status 한 표만 다룬다. 매물(properties)·사진은 건드리지 않는다.
 */

export const AD_STATUS_VALUES = [
  "pending",
  "written",
  "posted",
  "hold",
  "failed",
] as const;
export type AdStatusValue = (typeof AD_STATUS_VALUES)[number];

export type AdPlatformColumn =
  | "naver_status"
  | "cy_status"
  | "karrot_status"
  | "blog_status";

const PLATFORM_COLUMN: Record<string, AdPlatformColumn> = {
  naver: "naver_status",
  cy: "cy_status",
  homepage: "cy_status",
  daangn: "karrot_status",
  karrot: "karrot_status",
  blog: "blog_status",
};

// 광고프로그램이 쓰는 상태 이름 -> 현황판 상태. null 은 "현황판에 반영하지 않음".
const PROGRAM_STATE_TO_STATUS: Record<string, AdStatusValue | null> = {
  대기: "pending",
  자동화중: "written",
  광고문작성: "written",
  자동완료: "posted",
  수동완료: "posted",
  오류: "failed",
  보류: "hold",
  제외: null,
};

export function mapProgramState(state: string): AdStatusValue | null | undefined {
  if ((AD_STATUS_VALUES as readonly string[]).includes(state)) {
    return state as AdStatusValue;
  }
  return PROGRAM_STATE_TO_STATUS[state];
}

export interface AdStatusRecord {
  id: string;
  external_key: string | null;
  title: string;
  property_number: string | null;
  naver_status: AdStatusValue;
  cy_status: AdStatusValue;
  karrot_status: AdStatusValue;
  blog_status: AdStatusValue;
  naver_source: "manual" | "auto";
  cy_source: "manual" | "auto";
  karrot_source: "manual" | "auto";
  blog_source: "manual" | "auto";
}

export type AdStatusPatch = Record<string, string | null>;

const bodySchema = z.object({
  external_key: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(200),
  property_number: z.string().trim().max(50).optional().nullable(),
  platform: z.string().trim().min(1).max(20),
  state: z.string().trim().min(1).max(20),
});

/**
 * 프로그램이 보낸 상태를 기존 행에 반영할지 정한다.
 * - 직접(수동) 바꾼 칸은 프로그램이 덮어쓰지 않는다. 단, 아직 "대기"이면 덮어쓴다.
 * - 바꿀 게 없으면 null.
 */
export function buildAutoPatch(
  row: AdStatusRecord,
  column: AdPlatformColumn,
  status: AdStatusValue,
  propertyNumber?: string | null,
): AdStatusPatch | null {
  const sourceColumn = column.replace("_status", "_source");
  const currentStatus = row[column];
  const currentSource = (row as unknown as Record<string, string>)[sourceColumn];
  const patch: AdStatusPatch = {};

  const manualLocked = currentSource === "manual" && currentStatus !== "pending";
  if (!manualLocked && currentStatus !== status) {
    patch[column] = status;
    patch[sourceColumn] = "auto";
  }
  if (propertyNumber && !row.property_number) {
    patch.property_number = propertyNumber;
  }
  return Object.keys(patch).length ? patch : null;
}

export interface AdStatusRepository {
  findByExternalKey(externalKey: string): Promise<AdStatusRecord | null>;
  insert(values: Record<string, string | null>): Promise<AdStatusRecord>;
  update(id: string, patch: AdStatusPatch): Promise<AdStatusRecord>;
}

interface AdStatusHandlerDependencies {
  getSecret: () => string | undefined;
  repository: AdStatusRepository;
  revalidate?: () => void;
}

function summarize(row: AdStatusRecord) {
  return {
    id: row.id,
    external_key: row.external_key,
    naver_status: row.naver_status,
    cy_status: row.cy_status,
    karrot_status: row.karrot_status,
    blog_status: row.blog_status,
  };
}

export function createAdStatusHandler(deps: AdStatusHandlerDependencies) {
  return async function handle(request: Request): Promise<Response> {
    if (request.method !== "POST") {
      return errorResponse(405, "METHOD_NOT_ALLOWED", "POST만 사용할 수 있습니다.");
    }

    const auth = authorizePropertyApiRequest(request, deps.getSecret());
    if (auth === "misconfigured") {
      return errorResponse(503, "SERVER_MISCONFIGURED", "서버 설정을 확인해 주세요.");
    }
    if (auth === "unauthorized") {
      return errorResponse(401, "UNAUTHORIZED", "인증에 실패했습니다.");
    }

    try {
      const raw = await readLimitedJson(request);
      const parsed = bodySchema.safeParse(raw);
      if (!parsed.success) return zodErrorResponse(parsed.error);
      const body = parsed.data;

      const column = PLATFORM_COLUMN[body.platform.toLowerCase()];
      if (!column) {
        return errorResponse(400, "VALIDATION_ERROR", "알 수 없는 플랫폼입니다.", [
          { field: "platform", message: "naver, cy, daangn, blog 중 하나여야 합니다." },
        ]);
      }
      const status = mapProgramState(body.state);
      if (status === undefined) {
        return errorResponse(400, "VALIDATION_ERROR", "알 수 없는 상태입니다.", [
          { field: "state", message: "프로그램 상태 이름이 아닙니다." },
        ]);
      }

      const existing = await deps.repository.findByExternalKey(body.external_key);

      // 제외(null)는 새로 행을 만들지도, 바꾸지도 않는다.
      if (status === null) {
        return successResponse({ changed: false, row: existing ? summarize(existing) : null });
      }

      if (!existing) {
        const sourceColumn = column.replace("_status", "_source");
        const created = await deps.repository.insert({
          external_key: body.external_key,
          title: body.title,
          property_number: body.property_number || null,
          [column]: status,
          [sourceColumn]: "auto",
        });
        deps.revalidate?.();
        return successResponse({ changed: true, created: true, row: summarize(created) }, 201);
      }

      const patch = buildAutoPatch(existing, column, status, body.property_number);
      if (!patch) {
        return successResponse({ changed: false, row: summarize(existing) });
      }
      const updated = await deps.repository.update(existing.id, {
        ...patch,
        updated_at: new Date().toISOString(),
      });
      deps.revalidate?.();
      return successResponse({ changed: true, created: false, row: summarize(updated) });
    } catch (error) {
      if (error instanceof PropertyApiHttpError) {
        return errorResponse(error.status, error.code, error.message);
      }
      console.error("ad-status api error", error instanceof Error ? error.message : error);
      return errorResponse(500, "INTERNAL_ERROR", "처리 중 오류가 발생했습니다.");
    }
  };
}
