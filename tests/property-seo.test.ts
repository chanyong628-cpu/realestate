import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildPropertySeo, siteDescription } from "../src/lib/seo";
import type { Property } from "../src/types/database";

const base = {
  property_number: "CY-0342",
  title: "가락동 158 2층전체",
  category: "office",
  public_address: "서울특별시 송파구 가락동 158",
  deposit: 1000,
  monthly_rent: 80,
  maintenance_fee: null,
  exclusive_area: 49.58,
  floor: "2층",
  move_in_date: null,
} as unknown as Property;

describe("매물 상세 SEO title", () => {
  test("지역·면적·유형 → 월세·보증금 → 매물번호 순서", () => {
    const { title } = buildPropertySeo(base);
    assert.match(title, /^송파구 가락동 실\d+(\.\d+)?평 사무실 임대 \| /);
    assert.match(title, / \| 월세 80만원 보증금 1,000만원 \| CY-0342$/);
  });

  test("면적이 없으면 면적 표기를 빼고 나머지 순서는 유지한다", () => {
    const { title } = buildPropertySeo({ ...base, exclusive_area: null });
    assert.equal(
      title,
      "송파구 가락동 사무실 임대 | 월세 80만원 보증금 1,000만원 | CY-0342",
    );
  });
});

describe("사이트 대표 설명", () => {
  test("검색·공유용 설명에 전문분야와 연락처가 모두 들어간다", () => {
    assert.match(siteDescription, /송파구 사무실·상가·통임대 전문/);
    assert.match(siteDescription, /02-6425-8090/);
  });
});
