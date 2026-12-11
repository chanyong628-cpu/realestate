import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { propertyFormSchema } from "../src/features/admin/properties/schema";
import { buildBulkPropertyValues } from "../src/lib/properties/bulk-values";
import { parseBulkPropertyRows } from "../src/lib/properties/smart-import";

const folderName = "가락동 158 2층전체 1000-80-5 15평 R2 E유";
const advertisement = [
  "위치 : 송파구 가락동",
  "층수 : 2층 (총 5층)",
  "금액 : 1000 / 80 / 5",
  "면적 : 실 15평",
].join("\n");

describe("EXCEL 일괄등록 값 검증", () => {
  test("엑셀 한 줄이 매물 등록 스키마를 그대로 통과한다", () => {
    const values = buildBulkPropertyValues(folderName, advertisement);
    const parsed = propertyFormSchema.safeParse(values);
    assert.equal(
      parsed.success,
      true,
      parsed.success ? "" : JSON.stringify(parsed.error.issues),
    );
  });

  test("문서(PDF/PPT)는 없는 상태(null)로 등록한다", () => {
    const values = buildBulkPropertyValues(folderName, advertisement);
    assert.equal(values.document_url, null);
    assert.equal(values.document_name, null);
    const parsed = propertyFormSchema.parse(values);
    assert.equal(parsed.document_url, null);
    assert.equal(parsed.document_name, null);
  });

  test("엑셀 등록은 비노출(비공개)로 올라가고 사진은 비어 있다", () => {
    const values = buildBulkPropertyValues(folderName, advertisement);
    assert.equal(values.is_published, false);
    assert.deepEqual(values.image_urls, []);
    const parsed = propertyFormSchema.parse(values);
    assert.equal(parsed.is_published, false);
  });

  test("붙여넣은 여러 줄이 전부 검증을 통과한다", () => {
    const text = [
      "사진폴더명\t광고문",
      `${folderName}\t"${advertisement.replace(/"/g, '""')}"`,
      `가락동 159 3층전체 2000-150-10 20평 R2 E유\t"${advertisement.replace(/"/g, '""')}"`,
    ].join("\n");
    const rows = parseBulkPropertyRows(text);
    assert.equal(rows.length, 2);
    for (const row of rows) {
      const parsed = propertyFormSchema.safeParse(
        buildBulkPropertyValues(row.folderName, row.advertisement),
      );
      assert.equal(parsed.success, true);
    }
  });

  test("스키마의 필수 문서 항목을 빠뜨리면 예전처럼 실패한다(회귀 감시)", () => {
    const { document_url: _url, document_name: _name, ...withoutDocument } =
      buildBulkPropertyValues(folderName, advertisement);
    void _url;
    void _name;
    assert.equal(propertyFormSchema.safeParse(withoutDocument).success, false);
  });
});
