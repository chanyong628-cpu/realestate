import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { toPublicProperty } from "../src/lib/properties/public-property";
import type { Property } from "../src/types/database";

const base = {
  id: "0b0f0e1c-4a5f-4d4e-9a35-3a4e5f6a7b8c",
  property_number: "CY-0337",
  title: "성내천 인근 엘베있는 4층 월세60만원, 실10평 사무실",
  category: "office",
  listing_tags: ["office"],
  deposit: 1000,
  monthly_rent: 60,
  maintenance_fee: 0,
  public_address: "서울특별시 송파구 오금동 145-2",
  private_address: "서울특별시 송파구 오금동 145-2",
  latitude: null,
  longitude: null,
  exclusive_area: 29.75,
  supply_area: 33,
  floor: "405호",
  total_floor: "5층",
  parking_available: true,
  elevator_available: false,
  total_parking_count: 0,
  available_parking_count: 0,
  building_use: "근린생활시설",
  approval_date: null,
  building_direction: null,
  room_count: 1,
  restroom_count: 1,
  air_conditioner_type: null,
  is_violating_building: false,
  restroom_type: "internal_private",
  move_in_date: null,
  is_recommended: false,
  is_published: true,
  image_urls: [],
  document_url: null,
  document_name: null,
  description: "화장실 : 외부분리",
  private_memo: null,
  view_count: 0,
  created_at: "2026-12-20T00:00:00.000Z",
  updated_at: "2026-12-20T00:00:00.000Z",
} as unknown as Property;

describe("공개 매물 행 정리", () => {
  test("호실 번호가 든 floor는 층 표기로만 내보낸다", () => {
    assert.equal(toPublicProperty(base).floor, "4층");
    assert.equal(toPublicProperty({ ...base, floor: "201호" }).floor, "2층");
    assert.equal(toPublicProperty({ ...base, floor: "B101호" }).floor, "지하1층");
    assert.equal(
      toPublicProperty({ ...base, floor: "201·202호" }).floor,
      "2층",
    );
  });

  test("일반 층 표기는 그대로 두고, 비어 있으면 비운 채 둔다", () => {
    assert.equal(toPublicProperty({ ...base, floor: "3층전체" }).floor, "3층");
    assert.equal(toPublicProperty({ ...base, floor: "3~4층" }).floor, "3~4층");
    assert.equal(toPublicProperty({ ...base, floor: null }).floor, null);
  });

  test("주소 숨김·개인 주소 제거는 기존대로 동작한다", () => {
    const hidden = toPublicProperty({
      ...base,
      public_address: "__CY_ADDRESS_HIDDEN__:송파구 오금동",
    });
    assert.equal(hidden.public_address, "송파구 오금동");
    assert.equal(hidden.address_hidden, true);
    assert.equal(hidden.private_address, null);

    const visible = toPublicProperty(base);
    assert.equal(visible.public_address, "서울특별시 송파구 오금동 145-2");
    assert.equal(visible.address_hidden, false);
  });
});
