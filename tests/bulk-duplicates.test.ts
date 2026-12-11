import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  bulkDuplicateKey,
  partitionBulkDuplicates,
  type BulkDuplicateKey,
} from "../src/lib/properties/bulk-duplicates";
import { buildBulkPropertyValues } from "../src/lib/properties/bulk-values";

function key(
  address: string,
  floor: string | null,
  deposit: number | null,
  monthlyRent: number | null,
): BulkDuplicateKey {
  return { address, floor, deposit, monthlyRent };
}

const none = async () => [] as string[];

describe("EXCEL 일괄등록 중복 의심 판정", () => {
  test("중복이 없으면 모든 줄을 등록한다", async () => {
    const result = await partitionBulkDuplicates(
      [key("가락동 158", "2층전체", 1000, 80), key("가락동 159", "2층전체", 1000, 80)],
      none,
    );
    assert.deepEqual(result.keep, [0, 1]);
    assert.deepEqual(result.skipped, []);
  });

  test("이미 등록된 매물과 같으면 그 줄만 건너뛰고 나머지는 등록한다", async () => {
    const result = await partitionBulkDuplicates(
      [key("가락동 158", "2층전체", 1000, 80), key("가락동 159", "3층전체", 2000, 150)],
      async (target) => (target.address === "가락동 158" ? ["CY-0123"] : []),
    );
    assert.deepEqual(result.keep, [1]);
    assert.deepEqual(result.skipped, [
      { index: 0, reason: "existing", propertyNumbers: ["CY-0123"] },
    ]);
  });

  test("같은 파일 안의 중복은 첫 줄만 등록한다", async () => {
    const same = key("가락동 158", "2층전체", 1000, 80);
    const result = await partitionBulkDuplicates(
      [same, key("가락동 159", "2층전체", 1000, 80), { ...same }],
      none,
    );
    assert.deepEqual(result.keep, [0, 1]);
    assert.deepEqual(result.skipped, [{ index: 2, reason: "file", firstIndex: 0 }]);
  });

  test("층·보증금·월세 중 하나라도 다르면 중복이 아니다", async () => {
    const result = await partitionBulkDuplicates(
      [
        key("가락동 158", "2층전체", 1000, 80),
        key("가락동 158", "3층전체", 1000, 80),
        key("가락동 158", "2층전체", 1500, 80),
        key("가락동 158", "2층전체", 1000, 90),
      ],
      none,
    );
    assert.deepEqual(result.keep, [0, 1, 2, 3]);
  });

  test("주소가 없으면 비교하지 않고 등록한다", async () => {
    let lookups = 0;
    const result = await partitionBulkDuplicates([null, null], async () => {
      lookups += 1;
      return ["CY-0001"];
    });
    assert.deepEqual(result.keep, [0, 1]);
    assert.equal(lookups, 0);
  });

  test("기존 매물 조회가 실패하면 예외를 그대로 던져 등록을 막는다", async () => {
    await assert.rejects(
      partitionBulkDuplicates([key("가락동 158", "2층", 1, 1)], async () => {
        throw new Error("조회 실패");
      }),
      /조회 실패/,
    );
  });

  test("중복으로 건너뛴 줄은 기존 매물 조회를 반복하지 않는다", async () => {
    let lookups = 0;
    const same = key("가락동 158", "2층전체", 1000, 80);
    await partitionBulkDuplicates([same, { ...same }, { ...same }], async () => {
      lookups += 1;
      return [];
    });
    assert.equal(lookups, 1);
  });
});

describe("엑셀 등록 값에서 중복 키 만들기", () => {
  test("주소·층·보증금·월세를 키로 쓰고, 층이 비면 null이다", () => {
    const values = buildBulkPropertyValues(
      "가락동 158 2층전체 1000-80-5 15평 R2 E유",
      "위치 : 송파구 가락동\n층수 : 2층 (총 5층)\n금액 : 1000 / 80 / 5",
    );
    const built = bulkDuplicateKey({ ...values, floor: values.floor });
    assert.ok(built);
    assert.equal(built.deposit, values.deposit);
    assert.equal(built.monthlyRent, values.monthly_rent);

    const noFloor = bulkDuplicateKey({ ...values, floor: "  " });
    assert.equal(noFloor?.floor, null);
    assert.equal(
      bulkDuplicateKey({ ...values, private_address: "", public_address: "" }),
      null,
    );
  });
});
