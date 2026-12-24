import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type {
  Property,
  PropertyCategory,
  PropertyListingTag,
} from "@/types/database";
import {
  isStoredAddressHidden,
  resolvePublicAddress,
} from "./address";

const publicColumns = [
  "id",
  "property_number",
  "title",
  "category",
  "listing_tags",
  "deposit",
  "monthly_rent",
  "maintenance_fee",
  "public_address",
  "latitude",
  "longitude",
  "exclusive_area",
  "supply_area",
  "floor",
  "total_floor",
  "parking_available",
  "elevator_available",
  "total_parking_count",
  "available_parking_count",
  "building_use",
  "approval_date",
  "building_direction",
  "room_count",
  "restroom_count",
  "air_conditioner_type",
  "is_violating_building",
  "restroom_type",
  "move_in_date",
  "is_recommended",
  "is_published",
  "image_urls",
  "document_url",
  "document_name",
  "description",
  "view_count",
  "created_at",
  "updated_at",
].join(",");

const privatePublicColumns = `${publicColumns},private_address`;
// 상세 페이지 전용: 수동등록 매물설명(HTML)은 목록에는 싣지 않는다.
const detailColumns = `${privatePublicColumns},registration_mode,description_html`;

function sanitizePublishedProperties(data: unknown[] | null) {
  return (data ?? []).map((row) => {
    const property = row as Property;
    const addressHidden = isStoredAddressHidden(property.public_address);

    return {
      ...property,
      public_address: resolvePublicAddress(
        property.public_address,
        property.private_address,
      ),
      private_address: null,
      address_hidden: addressHidden,
    } satisfies Property;
  });
}

export async function getPublishedProperties(category?: PropertyCategory) {
  const client = createAdminClient();
  let query = client
    .from("properties")
    .select(privatePublicColumns)
    .eq("is_published", true)
    .order("is_recommended", { ascending: false })
    .order("created_at", { ascending: false });

  if (category === "office" || category === "store") {
    query = query.contains("listing_tags", [category]);
  } else if (category) {
    query = query.eq("category", category);
  }
  const { data, error } = await query;

  if (error) {
    console.error("Published properties query failed:", error.message);
    return [];
  }

  return sanitizePublishedProperties(data);
}

export async function getPublishedPropertiesByListingTag(
  tag: PropertyListingTag,
) {
  const { data, error } = await createAdminClient()
    .from("properties")
    .select(privatePublicColumns)
    .eq("is_published", true)
    .contains("listing_tags", [tag])
    .order("is_recommended", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Published property tag query failed:", error.message);
    return [];
  }

  return sanitizePublishedProperties(data);
}

export async function getPublishedProperty(propertyNumber: string) {
  const client = createAdminClient();
  // 같은 매물번호 행이 둘 이상이어도(maybeSingle은 이때 오류를 내 404로 바뀐다)
  // 가장 최근 행 하나를 보여 준다.
  const { data, error } = await client
    .from("properties")
    .select(detailColumns)
    .eq("property_number", propertyNumber)
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    // 조회 실패(일시적 DB 오류 등)를 "없는 매물"(404)로 돌려보내면 검색엔진이
    // 정상 매물을 삭제된 페이지로 기록한다. 오류는 500으로 드러낸다.
    console.error("Published property query failed:", {
      propertyNumber,
      message: error.message,
    });
    throw new Error("매물을 불러오지 못했습니다.");
  }

  return sanitizePublishedProperties(data)[0] ?? null;
}

export async function getAdminProperty(propertyNumber: string) {
  const client = createAdminClient();
  const { data, error } = await client
    .from("properties")
    .select(detailColumns)
    .eq("property_number", propertyNumber)
    .maybeSingle();

  if (error) {
    console.error("Admin property query failed:", error.message);
    return null;
  }

  return sanitizePublishedProperties(data ? [data] : [])[0] ?? null;
}

export async function getPublishedPropertiesByIds(ids: string[]) {
  if (!ids.length) return [];

  const { data, error } = await createAdminClient()
    .from("properties")
    .select(privatePublicColumns)
    .in("id", ids)
    .eq("is_published", true);

  if (error) {
    console.error("Shared properties query failed:", error.message);
    return [];
  }

  return sanitizePublishedProperties(data);
}
