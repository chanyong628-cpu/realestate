import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  formatPublicRestroom,
  formatRestroomFromText,
  parseRestroomFromDescription,
  restroomTypeByLabel,
} from "../src/lib/properties/restroom";

describe("화장실 표기 기준 (대표님 확정 7종 + 약어 5종)", () => {
  test("전체 표기 7종", () => {
    assert.equal(formatRestroomFromText("외부공용"), "외부 공용");
    assert.equal(formatRestroomFromText("내부공용"), "내부 공용");
    assert.equal(formatRestroomFromText("외부분리"), "외부 분리");
    assert.equal(formatRestroomFromText("내부분리"), "내부 분리");
    assert.equal(formatRestroomFromText("층별분리"), "층별 분리");
    assert.equal(formatRestroomFromText("외내부공용"), "외내부 공용");
    assert.equal(formatRestroomFromText("외내부분리"), "외내부 분리");
  });

  test("띄어쓴 표기도 같은 기준으로 맞춘다", () => {
    assert.equal(formatRestroomFromText("외부 공용"), "외부 공용");
    assert.equal(formatRestroomFromText("내부 공용"), "내부 공용");
    assert.equal(formatRestroomFromText("외부 분리"), "외부 분리");
    assert.equal(formatRestroomFromText("내부 분리"), "내부 분리");
    assert.equal(formatRestroomFromText("층별 분리"), "층별 분리");
    assert.equal(formatRestroomFromText("외내부 공용"), "외내부 공용");
    assert.equal(formatRestroomFromText("외내부 분리"), "외내부 분리");
  });

  test("약어 5종", () => {
    assert.equal(formatRestroomFromText("외공"), "외부 공용");
    assert.equal(formatRestroomFromText("내공"), "내부 공용");
    assert.equal(formatRestroomFromText("외분"), "외부 분리");
    assert.equal(formatRestroomFromText("내분"), "내부 분리");
    assert.equal(formatRestroomFromText("층분"), "층별 분리");
  });

  test("약어는 낱말로 떨어질 때만 읽는다", () => {
    assert.equal(formatRestroomFromText("화장실: 외공"), "외부 공용");
    assert.equal(formatRestroomFromText("외공 화장실"), "외부 공용");
    assert.equal(formatRestroomFromText("외공(별도)"), "외부 공용");
    assert.equal(formatRestroomFromText("T내분"), "내부 분리");
    assert.equal(formatRestroomFromText("외공간이 넓은 사무실"), null);
    assert.equal(formatRestroomFromText("내공사를 마친 사무실"), null);
  });

  test("기준에 없는 표기는 null을 돌려 폴백하게 한다", () => {
    assert.equal(formatRestroomFromText("남자, 여자 분리형 화장실"), null);
    assert.equal(formatRestroomFromText("남녀분리화장실"), null);
    assert.equal(formatRestroomFromText("탕비실 있음"), null);
    assert.equal(formatRestroomFromText(""), null);
    assert.equal(formatRestroomFromText(null), null);
  });

  test("단독 표기는 restroomLabels 4종과 같은 말로 맞춘다", () => {
    assert.equal(formatRestroomFromText("내부 단독"), "내부 단독");
    assert.equal(formatRestroomFromText("내부 단독화장실"), "내부 단독");
    assert.equal(formatRestroomFromText("외부 단독 화장실"), "외부 단독");
  });
});

describe("설명글에서 화장실 표기 읽기", () => {
  test("'화장실 : ...' 라벨 값을 먼저 읽는다", () => {
    assert.equal(
      parseRestroomFromDescription(
        "✔ 인테리어 : 룸1개, 내부수도\n✔ 화장실 : 외부공용 ✔ 주차환경 : 주차 1대",
      ),
      "외부 공용",
    );
    assert.equal(
      parseRestroomFromDescription("✔ 화장실 : 층별분리\n✔ 주차환경 : 없음"),
      "층별 분리",
    );
    assert.equal(
      parseRestroomFromDescription("✔ 화장실 : 내부분리"),
      "내부 분리",
    );
  });

  test("'룸 / 화장실: 1 / 2' 같은 개수 줄은 건너뛴다", () => {
    assert.equal(
      parseRestroomFromDescription(
        "6. 룸 / 화장실: 1 / 2 7. 위반건축여부: 적법",
      ),
      null,
    );
    assert.equal(
      parseRestroomFromDescription(
        "6. 룸 / 화장실: 0 / 1\n✔ 화장실 : 내부공용",
      ),
      "내부 공용",
    );
  });

  test("개수 줄 안에 적힌 유형도 읽는다", () => {
    assert.equal(
      parseRestroomFromDescription(
        "화장실: 3 / 2 ( 외부분리) 7. 위반건축여부: 적법",
      ),
      "외부 분리",
    );
  });

  test("라벨이 없으면 설명 전체에서 기준 표기를 찾는다", () => {
    assert.equal(
      parseRestroomFromDescription("채광 좋은 사무실\n화장실 외내부공용\n주차 1대"),
      "외내부 공용",
    );
  });
});

describe("공개 화면 화장실 표기(formatPublicRestroom)", () => {
  test("설명글 표기가 restroom_type보다 우선한다", () => {
    // 기존 smart-import는 외부분리를 internal_private로 저장했다.
    assert.equal(
      formatPublicRestroom({
        restroom_type: "internal_private",
        description: "✔ 화장실 : 외부분리",
      }),
      "외부 분리",
    );
    // 내부공용이 external_shared로 저장돼 있어도 설명글을 따른다.
    assert.equal(
      formatPublicRestroom({
        restroom_type: "external_shared",
        description: "✔ 화장실 : 내부공용",
      }),
      "내부 공용",
    );
  });

  test("설명글이 없으면 restroom_type 4종 라벨로 돌아간다", () => {
    assert.equal(
      formatPublicRestroom({ restroom_type: "internal_shared", description: null }),
      "내부 공용",
    );
    assert.equal(
      formatPublicRestroom({ restroom_type: "internal_private", description: "" }),
      "내부 단독",
    );
    assert.equal(
      formatPublicRestroom({ restroom_type: "external_shared", description: "산 지 얼마 안 된 건물" }),
      "외부 공용",
    );
    assert.equal(
      formatPublicRestroom({ restroom_type: "external_private", description: null }),
      "외부 단독",
    );
  });

  test("둘 다 없으면 -, 예전의 '남녀 분리형/단독 화장실' 고정 문구는 쓰지 않는다", () => {
    assert.equal(
      formatPublicRestroom({ restroom_type: null, description: null }),
      "-",
    );
    const oldPrivate = formatPublicRestroom({
      restroom_type: "internal_private",
      description: "화장실 : 남자, 여자 분리형 화장실",
    });
    assert.notEqual(oldPrivate, "남녀 분리형 화장실");
    assert.notEqual(oldPrivate, "단독 화장실");
    assert.equal(oldPrivate, "내부 단독");
  });
});

describe("DB restroom_type 4종 호환", () => {
  test("기준 라벨을 기존 enum 값으로 되돌릴 수 있다", () => {
    assert.equal(restroomTypeByLabel["외부 공용"], "external_shared");
    assert.equal(restroomTypeByLabel["내부 공용"], "internal_shared");
    assert.equal(restroomTypeByLabel["외부 분리"], "external_private");
    assert.equal(restroomTypeByLabel["내부 분리"], "internal_private");
    assert.equal(restroomTypeByLabel["층별 분리"], "internal_private");
    assert.equal(restroomTypeByLabel["외내부 공용"], "internal_shared");
    assert.equal(restroomTypeByLabel["외내부 분리"], "internal_private");
    for (const value of Object.values(restroomTypeByLabel)) {
      assert.ok(
        [
          "internal_shared",
          "internal_private",
          "external_shared",
          "external_private",
        ].includes(value),
      );
    }
  });
});
