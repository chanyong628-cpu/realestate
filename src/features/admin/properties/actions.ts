"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAdminSession } from "@/lib/auth/session";
import { PROPERTY_DOCUMENT_BUCKET } from "@/lib/properties/document";
import { archivePropertyById, updatePropertyDatabaseFields } from "@/lib/properties/archive";
import {
  bulkDuplicateKey,
  partitionBulkDuplicates,
} from "@/lib/properties/bulk-duplicates";
import { buildBulkPropertyValues } from "@/lib/properties/bulk-values";
import { DriveImageApiError } from "@/lib/cy-property-api/drive-image-handler";
import { importGoogleDrivePropertyImages } from "@/lib/cy-property-api/drive-image-import";
import { supabasePropertyRepository } from "@/lib/cy-property-api/repository";
import { revalidatePublicPropertyPages } from "@/lib/properties/revalidate";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseBulkPropertyRows } from "@/lib/properties/smart-import";
import type { Database } from "@/types/database";
import {
  propertyFormDataToValues,
  propertyFormSchema,
} from "./schema";

export interface PropertyActionState {
  error?: string;
  /** 중복 의심으로 멈췄을 때 true. 화면에 [그래도 등록] 버튼을 띄운다. */
  duplicate?: boolean;
}

export interface BulkSkippedRow {
  rowNumber: number;
  folderName: string;
  title: string;
  /** 사람이 읽는 중복 사유 */
  reason: string;
}

export interface BulkCreatedRow {
  id: string;
  propertyNumber: string;
  folderName: string;
  title: string;
}

export interface BulkPropertyActionState {
  error?: string;
  createdCount?: number;
  /** 이번에 비공개로 등록된 매물(사진은 이어서 한 건씩 가져온다) */
  created?: BulkCreatedRow[];
  /** 중복 의심으로 등록하지 않은 줄 */
  skipped?: BulkSkippedRow[];
}

export interface BulkPhotoResult {
  ok: boolean;
  count?: number;
  error?: string;
}

export interface BulkPropertyManageResult {
  success: boolean;
  message: string;
  affectedCount: number;
}

const bulkPropertyManageSchema = z
  .object({
    ids: z.array(z.string().uuid()).min(1).max(200),
    action: z.enum(["hide", "delete", "favorite"]),
    customerBlockId: z.string().uuid().optional(),
  })
  .strict();

type PropertyInsert = Database["public"]["Tables"]["properties"]["Insert"];

async function requireAdmin() {
  if (!(await getAdminSession())) redirect("/admin/login");
}

function revalidatePropertyPages() {
  revalidatePublicPropertyPages();
}

function getStoredImagePath(url: string) {
  try {
    const pathname = new URL(url).pathname;
    const marker = "/storage/v1/object/public/property-images/";
    const index = pathname.indexOf(marker);
    return index === -1
      ? null
      : decodeURIComponent(pathname.slice(index + marker.length));
  } catch {
    return null;
  }
}

async function removeStoredImages(urls: string[]) {
  const paths = urls
    .map(getStoredImagePath)
    .filter((path): path is string => Boolean(path));
  if (!paths.length) return;

  const { error } = await createAdminClient()
    .storage.from("property-images")
    .remove(paths);
  if (error) console.error("Property image cleanup failed:", error.message);
}

// 문서를 바꾸거나 지웠을 때 예전 파일을 저장소에서 치운다(우리 저장소 파일일 때만).
async function removeStoredDocument(url: string | null | undefined) {
  if (!url) return;
  const marker = `/storage/v1/object/public/${PROPERTY_DOCUMENT_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index < 0) return;
  const path = decodeURIComponent(url.slice(index + marker.length).split(/[?#]/)[0] ?? "");
  if (!path) return;
  const { error } = await createAdminClient()
    .storage.from(PROPERTY_DOCUMENT_BUCKET)
    .remove([path]);
  if (error) console.error("Property document cleanup failed:", error.message);
}

function friendlyDatabaseError(message: string) {
  if (message.includes("duplicate key")) {
    return "중복된 값이 있어 저장하지 못했습니다.";
  }
  return "저장 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.";
}

export async function createPropertyAction(
  _previousState: PropertyActionState,
  formData: FormData,
): Promise<PropertyActionState> {
  await requireAdmin();
  const parsed = propertyFormSchema.safeParse(
    propertyFormDataToValues(formData),
  );

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." };
  }

  // 같은 주소·층·보증금·월세 매물이 있으면 한 번 멈춘다(엑셀·광고프로그램 전송과 같은 기준).
  const duplicateKey = bulkDuplicateKey(parsed.data);
  if (duplicateKey && formData.get("allow_duplicate") !== "true") {
    try {
      const found = await supabasePropertyRepository.findDuplicates(
        duplicateKey.address,
        duplicateKey.floor,
        duplicateKey.deposit,
        duplicateKey.monthlyRent,
      );
      if (found.length) {
        return {
          duplicate: true,
          error: `같은 주소·층·보증금·월세의 매물이 이미 있습니다: ${found
            .map((item) => item.property_number)
            .join(", ")}`,
        };
      }
    } catch (duplicateError) {
      console.error("Duplicate check failed:", duplicateError);
      return {
        error: "중복 확인 중 문제가 발생해 등록하지 않았습니다. 잠시 후 다시 시도해 주세요.",
      };
    }
  }

  const { error } = await createAdminClient()
    .from("properties")
    .insert(parsed.data);

  if (error) {
    console.error("Property creation failed:", error.message);
    return { error: friendlyDatabaseError(error.message) };
  }

  revalidatePropertyPages();
  revalidatePath("/admin/property-db");
  const returnTo = String(formData.get("return_to") ?? "");
  redirect(
    returnTo === "/admin/property-db"
      ? "/admin/property-db?created=1"
      : "/admin/properties?created=1",
  );
}

export async function bulkCreatePropertiesAction(
  _previousState: BulkPropertyActionState,
  formData: FormData,
): Promise<BulkPropertyActionState> {
  await requireAdmin();
  const excelRows = String(formData.get("excel_rows") ?? "");
  const rows = parseBulkPropertyRows(excelRows);

  if (!rows.length) {
    return {
      error:
        "등록할 행을 찾지 못했습니다. 엑셀에서 '사진폴더명'과 '광고문' 두 컬럼을 복사해 붙여넣어 주세요.",
    };
  }

  if (rows.length > 50) {
    return {
      error:
        "한 번에 최대 50개까지 등록할 수 있습니다. 나눠서 등록해 주세요.",
    };
  }

  const values = rows.map((row) =>
    buildBulkPropertyValues(row.folderName, row.advertisement),
  );

  const parsedValues: PropertyInsert[] = [];
  for (let index = 0; index < values.length; index += 1) {
    const parsed = propertyFormSchema.safeParse(values[index]);
    if (!parsed.success) {
      return {
        error: `${rows[index].rowNumber}번째 줄을 확인해 주세요. ${
          parsed.error.issues[0]?.message ?? "입력값이 올바르지 않습니다."
        }`,
      };
    }
    parsedValues.push(parsed.data);
  }

  // 중복 의심(같은 주소·층·보증금·월세)은 등록하지 않고 따로 모은다.
  let keepIndexes: number[];
  let skipped: BulkSkippedRow[];
  try {
    const result = await partitionBulkDuplicates(
      parsedValues.map((value) => bulkDuplicateKey(value)),
      async (key) =>
        (
          await supabasePropertyRepository.findDuplicates(
            key.address,
            key.floor,
            key.deposit,
            key.monthlyRent,
          )
        ).map((candidate) => candidate.property_number),
    );
    keepIndexes = result.keep;
    skipped = result.skipped.map((item) => ({
      rowNumber: rows[item.index].rowNumber,
      folderName: rows[item.index].folderName,
      title: parsedValues[item.index].title,
      reason:
        item.reason === "file"
          ? `같은 파일의 ${rows[item.firstIndex].rowNumber}번째 줄과 같은 매물입니다.`
          : `이미 등록된 ${item.propertyNumbers.join(", ")}와 같은 매물입니다.`,
    }));
  } catch (duplicateError) {
    console.error("Bulk duplicate check failed:", duplicateError);
    return {
      error:
        "중복 확인 중 문제가 발생해 등록하지 않았습니다. 잠시 후 다시 시도해 주세요.",
    };
  }

  if (!keepIndexes.length) {
    return { createdCount: 0, skipped };
  }

  const { data: inserted, error } = await createAdminClient()
    .from("properties")
    .insert(keepIndexes.map((index) => parsedValues[index]))
    .select("id,property_number");

  if (error) {
    console.error("Bulk property creation failed:", error.message);
    return { error: `저장 실패: ${friendlyDatabaseError(error.message)}` };
  }

  revalidatePropertyPages();
  revalidatePath("/admin/properties");

  // 입력한 순서대로 돌려받은 id로 사진 가져오기 대상을 만든다.
  const created: BulkCreatedRow[] =
    inserted && inserted.length === keepIndexes.length
      ? keepIndexes.map((rowIndex, position) => ({
          id: inserted[position].id,
          propertyNumber: inserted[position].property_number,
          folderName: rows[rowIndex].folderName,
          title: parsedValues[rowIndex].title ?? "",
        }))
      : [];
  return { createdCount: keepIndexes.length, created, skipped };
}

/**
 * 엑셀로 등록한 매물 한 건의 사진을 Google Drive 같은 이름 폴더에서 가져와 저장한다.
 * 광고프로그램의 [C.Y홈페이지 전송]과 같은 가져오기 기능을 쓴다(WebP 변환, 최대 40장).
 * 시간이 오래 걸릴 수 있어 화면에서 매물마다 한 번씩 순서대로 부른다.
 */
export async function attachBulkPropertyPhotosAction(
  propertyId: string,
  folderName: string,
): Promise<BulkPhotoResult> {
  await requireAdmin();
  const parsed = z
    .object({
      propertyId: z.string().uuid(),
      folderName: z.string().trim().min(1).max(200),
    })
    .strict()
    .safeParse({ propertyId, folderName });
  if (!parsed.success) {
    return { ok: false, error: "매물 또는 사진폴더명을 확인해 주세요." };
  }

  const client = createAdminClient();
  const { data: property, error: readError } = await client
    .from("properties")
    .select("id,image_urls")
    .eq("id", parsed.data.propertyId)
    .maybeSingle();
  if (readError || !property) {
    return { ok: false, error: "매물을 찾지 못했습니다." };
  }

  // 이미 사진이 있으면 덮어쓰지 않는다(같은 매물을 다시 시도해도 안전).
  const existing = Array.isArray(property.image_urls) ? property.image_urls : [];
  if (existing.length) return { ok: true, count: existing.length };

  try {
    const oidcToken =
      (await headers()).get("x-vercel-oidc-token") ??
      process.env.VERCEL_OIDC_TOKEN ??
      undefined;
    const result = await importGoogleDrivePropertyImages(
      parsed.data.folderName,
      oidcToken,
    );
    const { error: updateError } = await client
      .from("properties")
      .update({ image_urls: result.imageUrls })
      .eq("id", parsed.data.propertyId);
    if (updateError) {
      console.error("Bulk photo save failed:", updateError.message);
      return { ok: false, error: "사진은 가져왔지만 매물에 저장하지 못했습니다." };
    }
    revalidatePath("/admin/properties");
    revalidatePath("/admin/property-db");
    return { ok: true, count: result.count };
  } catch (error) {
    if (error instanceof DriveImageApiError) {
      return { ok: false, error: error.message };
    }
    console.error("Bulk photo import failed:", error);
    return { ok: false, error: "사진을 가져오지 못했습니다. 잠시 후 다시 시도해 주세요." };
  }
}

export async function updatePropertyAction(
  id: string,
  _previousState: PropertyActionState,
  formData: FormData,
): Promise<PropertyActionState> {
  await requireAdmin();
  const parsed = propertyFormSchema.safeParse(
    propertyFormDataToValues(formData),
  );

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." };
  }

  const supabase = createAdminClient();
  const { data: previous } = await supabase
    .from("properties")
    .select("image_urls,document_url")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase
    .from("properties")
    .update(parsed.data)
    .eq("id", id);

  if (error) {
    console.error("Property update failed:", error.message);
    return { error: friendlyDatabaseError(error.message) };
  }

  const previousUrls = Array.isArray(previous?.image_urls)
    ? (previous.image_urls as string[])
    : [];
  await removeStoredImages(
    previousUrls.filter((url) => !parsed.data.image_urls.includes(url)),
  );
  if (previous?.document_url && previous.document_url !== parsed.data.document_url) {
    await removeStoredDocument(previous.document_url);
  }

  revalidatePropertyPages();
  revalidatePath("/admin/property-db");
  revalidatePath(`/admin/property-db/${id}`);
  redirect("/admin/properties?updated=1");
}

export async function deletePropertyAction(id: string) {
  await requireAdmin();
  await archivePropertyById(id);
  revalidatePropertyPages();
  revalidatePath("/admin/property-db");
  revalidatePath(`/admin/property-db/${id}`);
}

// 노출 ON/OFF(비노출)는 사이트에서 숨기기만 한다. 영구 삭제는 deletePropertyAction.
export async function setPropertyPublishedAction(
  id: string,
  isPublished: boolean,
) {
  await requireAdmin();
  const { error } = await createAdminClient()
    .from("properties")
    .update({ is_published: isPublished })
    .eq("id", id);

  if (error) throw new Error("노출 상태를 변경하지 못했습니다.");
  revalidatePropertyPages();
  revalidatePath("/admin/property-db");
  revalidatePath(`/admin/property-db/${id}`);
}

const propertyDatabaseEditSchema = z.object({
  private_address: z.string().trim().min(1, "주소를 입력해 주세요.").max(300),
  building_name: z.string().trim().max(100),
  deposit: z.coerce.number().nonnegative().nullable(),
  monthly_rent: z.coerce.number().nonnegative().nullable(),
  maintenance_fee: z.coerce.number().nonnegative().nullable(),
  exclusive_area_pyeong: z.coerce.number().int().nonnegative().nullable(),
  supply_area: z.coerce.number().nonnegative().nullable(),
  floor: z.string().trim().max(30),
  total_floor: z.string().trim().max(30),
  room_count: z.coerce.number().nonnegative().nullable(),
  restroom_count: z.coerce.number().nonnegative().nullable(),
  total_parking_count: z.coerce.number().nonnegative().nullable(),
  available_parking_count: z.coerce.number().nonnegative().nullable(),
  building_use: z.string().trim().max(100),
  approval_date: z.string().nullable(),
  building_direction: z.string().trim().max(50),
  air_conditioner_type: z
    .enum(["유", "무", "시스템", "스탠드", "벽걸이"])
    .nullable(),
  parking_available: z.boolean(),
  elevator_available: z.boolean(),
  is_violating_building: z.boolean(),
});

function nullableFormNumber(formData: FormData, name: string) {
  const value = String(formData.get(name) ?? "").trim();
  return value === "" ? null : Number(value);
}

export async function updatePropertyDatabaseAction(
  id: string,
  formData: FormData,
) {
  await requireAdmin();
  const airConditionerType = String(
    formData.get("air_conditioner_type") ?? "",
  );
  const approvalDate = String(formData.get("approval_date") ?? "").trim();
  const parsed = propertyDatabaseEditSchema.safeParse({
    private_address: formData.get("private_address"),
    building_name: formData.get("building_name"),
    deposit: nullableFormNumber(formData, "deposit"),
    monthly_rent: nullableFormNumber(formData, "monthly_rent"),
    maintenance_fee: nullableFormNumber(formData, "maintenance_fee"),
    exclusive_area_pyeong: nullableFormNumber(formData, "exclusive_area_pyeong"),
    supply_area: nullableFormNumber(formData, "supply_area"),
    floor: formData.get("floor"),
    total_floor: formData.get("total_floor"),
    room_count: nullableFormNumber(formData, "room_count"),
    restroom_count: nullableFormNumber(formData, "restroom_count"),
    total_parking_count: nullableFormNumber(formData, "total_parking_count"),
    available_parking_count: nullableFormNumber(
      formData,
      "available_parking_count",
    ),
    building_use: formData.get("building_use"),
    approval_date: approvalDate || null,
    building_direction: formData.get("building_direction"),
    air_conditioner_type: airConditionerType || null,
    parking_available: formData.get("parking_available") === "on",
    elevator_available: formData.get("elevator_available") === "on",
    is_violating_building:
      formData.get("is_violating_building") === "on",
  });

  if (!parsed.success) {
    redirect(
      `/admin/property-db/${id}?edit=1&error=${encodeURIComponent(
        parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요.",
      )}`,
    );
  }

  const supabase = createAdminClient();
  const { data: previous } = await supabase
    .from("properties")
    .select("private_memo")
    .eq("id", id)
    .maybeSingle()
    .then(async (live) =>
      live.data
        ? live
        : supabase
            .from("property_archive")
            .select("private_memo")
            .eq("id", id)
            .maybeSingle(),
    );
  const folderLine = metadataMemoLine(previous?.private_memo, "Google Drive 폴더명:");
  const memoBody = managerMemoBody(previous?.private_memo);
  const { building_name, exclusive_area_pyeong, ...databaseFields } = parsed.data;
  const buildingLine = building_name ? `건물명: ${building_name}` : undefined;
  const updateFields = {
    ...databaseFields,
    exclusive_area:
      exclusive_area_pyeong === null
        ? null
        : Number((exclusive_area_pyeong * 3.3058).toFixed(2)),
    private_memo: [folderLine, buildingLine, memoBody].filter(Boolean).join("\n"),
  };

  const error = await updatePropertyDatabaseFields(id, updateFields);
  if (error) throw new Error("매물장 정보를 저장하지 못했습니다.");

  revalidatePropertyPages();
  revalidatePath("/admin/property-db");
  revalidatePath(`/admin/property-db/${id}`);
  redirect(`/admin/property-db/${id}?saved=1`);
}

function metadataMemoLine(value: string | null | undefined, prefix: string) {
  return (value ?? "")
    .split(/\r?\n/)
    .find((line) => line.trim().startsWith(prefix))
    ?.trim();
}

function managerMemoBody(value: string | null | undefined) {
  return (value ?? "")
    .split(/\r?\n/)
    .filter((line) => {
      const trimmed = line.trim();
      return !trimmed.startsWith("Google Drive 폴더명:") && !trimmed.startsWith("건물명:");
    })
    .join("\n")
    .trim();
}

export async function savePropertyPrivateMemoAction(
  id: string,
  formData: FormData,
) {
  await requireAdmin();
  const memo = String(formData.get("private_memo") ?? "").trim().slice(0, 5000);
  const supabase = createAdminClient();
  const { data: previous } = await supabase
    .from("properties")
    .select("private_memo")
    .eq("id", id)
    .maybeSingle()
    .then(async (live) =>
      live.data
        ? live
        : supabase
            .from("property_archive")
            .select("private_memo")
            .eq("id", id)
            .maybeSingle(),
    );
  const folderLine = metadataMemoLine(previous?.private_memo, "Google Drive 폴더명:");
  const buildingLine = metadataMemoLine(previous?.private_memo, "건물명:");
  const privateMemo = [folderLine, buildingLine, memo].filter(Boolean).join("\n");
  const error = await updatePropertyDatabaseFields(id, {
    private_memo: privateMemo,
  });
  if (error) throw new Error("관리자 메모를 저장하지 못했습니다.");

  revalidatePath("/admin/property-db");
  revalidatePath(`/admin/property-db/${id}`);
  redirect(`/admin/property-db/${id}?memoSaved=1`);
}

export async function setPropertyRecommendedAction(
  id: string,
  isRecommended: boolean,
) {
  await requireAdmin();
  const { error } = await createAdminClient()
    .from("properties")
    .update({ is_recommended: isRecommended })
    .eq("id", id);

  if (error) throw new Error("추천 상태를 변경하지 못했습니다.");
  revalidatePropertyPages();
  revalidatePath("/admin/properties");
}

export async function bulkManagePropertiesAction(
  input: unknown,
): Promise<BulkPropertyManageResult> {
  await requireAdmin();
  const parsed = bulkPropertyManageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "선택한 매물 정보를 확인해 주세요.",
      affectedCount: 0,
    };
  }

  const ids = [...new Set(parsed.data.ids)];
  const supabase = createAdminClient();
  const { data: selected, error: selectError } = await supabase
    .from("properties")
    .select("id,image_urls")
    .in("id", ids);
  if (selectError) {
    console.error("Bulk property selection failed:", selectError.message);
    return {
      success: false,
      message: "선택한 매물을 불러오지 못했습니다.",
      affectedCount: 0,
    };
  }

  const existing = selected ?? [];
  const existingIds = existing.map((property) => property.id as string);
  if (!existingIds.length) {
    return {
      success: false,
      message: "처리할 매물을 찾지 못했습니다.",
      affectedCount: 0,
    };
  }

  if (parsed.data.action === "hide") {
    const { error } = await supabase
      .from("properties")
      .update({ is_published: false })
      .in("id", existingIds);
    if (error) {
      console.error("Bulk property hide failed:", error.message);
      return {
        success: false,
        message: "선택 매물을 비노출로 바꾸지 못했습니다.",
        affectedCount: 0,
      };
    }
    revalidatePropertyPages();
    return {
      success: true,
      message: `${existingIds.length}개 매물을 비노출로 변경했습니다. (삭제되지 않았습니다)`,
      affectedCount: existingIds.length,
    };
  }

  if (parsed.data.action === "favorite") {
    if (parsed.data.customerBlockId) {
      const { data: block, error: blockError } = await supabase
        .from("customer_blocks")
        .select("id,customer_name,shared_slug")
        .eq("id", parsed.data.customerBlockId)
        .maybeSingle();
      if (blockError || !block) {
        console.error("Bulk customer block lookup failed:", blockError?.message);
        return {
          success: false,
          message: "선택한 고객 블록을 찾지 못했습니다.",
          affectedCount: 0,
        };
      }

      const { error } = await supabase.from("customer_block_properties").upsert(
        existingIds.map((propertyId) => ({
          customer_block_id: block.id,
          property_id: propertyId,
        })),
        { onConflict: "customer_block_id,property_id" },
      );
      if (error) {
        console.error("Bulk customer block favorite failed:", error.message);
        return {
          success: false,
          message: "선택 매물을 고객 블록에 저장하지 못했습니다.",
          affectedCount: 0,
        };
      }

      revalidatePath(`/admin/customer-blocks/${block.id}/edit`);
      revalidatePath(`/share/customer-block/${block.shared_slug}`);
      return {
        success: true,
        message: `${existingIds.length}개 매물을 ${block.customer_name} 고객 블록에 저장했습니다.`,
        affectedCount: existingIds.length,
      };
    }

    const { error } = await supabase
      .from("admin_favorite_properties")
      .upsert(
        existingIds.map((propertyId) => ({ property_id: propertyId })),
        { onConflict: "property_id" },
      );
    if (error) {
      console.error("Bulk property favorite failed:", error.message);
      return {
        success: false,
        message: "선택 매물을 즐겨찾기에 저장하지 못했습니다.",
        affectedCount: 0,
      };
    }
    revalidatePropertyPages();
    return {
      success: true,
      message: `${existingIds.length}개 매물을 나의 즐겨찾기에 저장했습니다.`,
      affectedCount: existingIds.length,
    };
  }

  try {
    for (const propertyId of existingIds) await archivePropertyById(propertyId);
  } catch (deleteError) {
    console.error("Bulk property delete failed:", deleteError);
    return {
      success: false,
      message: "선택 매물을 사이트에서 내리지 못했습니다.",
      affectedCount: 0,
    };
  }
  revalidatePropertyPages();
  return {
    success: true,
    message: `${existingIds.length}개 매물을 사이트에서 영구 삭제하고 매물장에 OFF로 보존했습니다.`,
    affectedCount: existingIds.length,
  };
}

export async function updatePropertyCoordinatesAction(
  id: string,
  latitude: number,
  longitude: number,
) {
  await requireAdmin();
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < 37.45 ||
    latitude > 37.58 ||
    longitude < 127.05 ||
    longitude > 127.18
  ) {
    throw new Error("송파구 범위를 벗어난 좌표입니다.");
  }

  const { error } = await createAdminClient()
    .from("properties")
    .update({ latitude, longitude })
    .eq("id", id);
  if (error) throw new Error("매물 위치를 저장하지 못했습니다.");

  revalidatePropertyPages();
  revalidatePath("/admin/properties");
}
