import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { buildPropertyJsonLd, buildPropertySeo, siteDescription } from "../src/lib/seo";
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

describe("공개 SEO·JSON-LD에 호실 번호를 내보내지 않는다", () => {
  for (const [floor, expected] of [
    ["201호", "2층"],
    ["405호", "4층"],
    ["B101호", "지하1층"],
    ["201·202호", "2층"],
  ] as const) {
    test(`floor "${floor}"는 "${expected}"로만 보인다`, () => {
      const property = { ...base, floor } as unknown as Property;
      const seo = buildPropertySeo(property);
      const jsonLd = buildPropertyJsonLd(property, property.public_address ?? "");
      const serialized = JSON.stringify(jsonLd);

      assert.ok(seo.description.includes(`${expected} 매물`));
      assert.doesNotMatch(seo.description, /\d{3,}\s*호/);
      assert.doesNotMatch(seo.keywords.join(" "), /\d{3,}\s*호/);
      assert.ok(jsonLd.description.includes(expected));
      const floorValue = jsonLd.additionalProperty.find(
        (item) => item.name === "층수",
      )?.value;
      assert.equal(floorValue, expected);
      assert.doesNotMatch(serialized, /\d{3,}\s*호/);
    });
  }

  test("층 정보가 비어 있으면 기존처럼 층수를 빼고 JSON-LD는 -로 둠", () => {
    const property = { ...base, floor: null } as unknown as Property;
    const seo = buildPropertySeo(property);
    const jsonLd = buildPropertyJsonLd(property, property.public_address ?? "");
    assert.ok(!seo.description.includes(" 매물"));
    const floorValue = jsonLd.additionalProperty.find(
      (item) => item.name === "층수",
    )?.value;
    assert.equal(floorValue, "-");
  });
});

describe("사이트 대표 설명", () => {
  test("검색·공유용 설명에 전문분야와 연락처가 모두 들어간다", () => {
    assert.match(siteDescription, /송파구 사무실·상가·통임대 전문/);
    assert.match(siteDescription, /02-6425-8090/);
  });
});
