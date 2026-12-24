import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  formatPublicRestroom,
  formatRestroomFromText,
  parseRestroomFromDescription,
  restroomTypeByLabel,
} from "../src/lib/properties/restroom";

describe("화장실 표기 기준 (대표님 확정 7종 + 약어 5종 + 남녀 분리)", () => {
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

  test("남녀 분리 표기", () => {
    assert.equal(formatRestroomFromText("남자, 여자 분리형 화장실"), "남녀 분리");
    assert.equal(formatRestroomFromText("남자, 여자 분리화장실"), "남녀 분리");
    assert.equal(formatRestroomFromText("남자, 여자분리 화장실"), "남녀 분리");
    assert.equal(formatRestroomFromText("남자, 여자 분리"), "남녀 분리");
    assert.equal(formatRestroomFromText("남녀분리화장실"), "남녀 분리");
    assert.equal(formatRestroomFromText("남녀분리"), "남녀 분리");
    assert.equal(formatRestroomFromText("남녀 분리"), "남녀 분리");
    assert.equal(formatRestroomFromText("남녀분리형"), "남녀 분리");
    assert.equal(formatRestroomFromText("남/여 분리"), "남녀 분리");
    assert.equal(formatRestroomFromText("남·여 분리"), "남녀 분리");
  });

  test("더 구체적인 표기가 있으면 남녀 분리보다 그 표기를 먼저 쓴다", () => {
    assert.equal(formatRestroomFromText("남자, 여자 층별 분리"), "층별 분리");
    assert.equal(formatRestroomFromText("남녀분리 외부분리"), "외부 분리");
    assert.equal(formatRestroomFromText("남녀분리 내부분리"), "내부 분리");
    assert.equal(formatRestroomFromText("남녀분리 외내부분리"), "외내부 분리");
    assert.equal(formatRestroomFromText("남녀분리 외내부공용"), "외내부 공용");
    assert.equal(formatRestroomFromText("남녀분리 외분"), "외부 분리");
    assert.equal(formatRestroomFromText("남녀분리 내공"), "내부 공용");
    assert.equal(formatRestroomFromText("남녀분리 층분"), "층별 분리");
  });

  test("기준에 없는 표기는 null을 돌려 폴백하게 한다", () => {
    assert.equal(formatRestroomFromText("탕비실 있음"), null);
    assert.equal(formatRestroomFromText("남녀 분리수거함"), null);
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

  test("라이브 설명의 '남자, 여자 분리형/남녀분리' 표현을 남녀 분리로 읽는다", () => {
    // CY-0141·0142·0077·0051 · CY-0119·0023 · CY-0065 · CY-0112 · CY-0069
    const descriptions = [
      "✔ 교통환경 : 복정역, 장지역 인근\n✔ 화장실 : 남자, 여자 분리형 화장실\n✔ 주차환경 : 2대",
      "✔ 인테리어 : 오픈형, E/V 없음\n✔ 화장실 : 남자, 여자 분리화장실\n✔ 주차환경 : 무료주차 1대",
      "✔ 인테리어 : 오픈형, 노출천정, 레일조명\n✔ 화장실 : 남녀분리화장실\n✔ 특징 : 석촌역역세권",
      "✔ 인테리어 : 오픈형\n✔ 화장실 : 남자, 여자분리 화장실\n✔ 주차환경 : 무료주차 1대",
      "✔ 인테리어 : 오픈형, E/V 있음\n✔ 화장실 : 남자, 여자 분리\n✔ 주차환경 : 무료주차 1대",
    ];
    for (const description of descriptions) {
      assert.equal(parseRestroomFromDescription(description), "남녀 분리");
    }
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

  test("'남자, 여자 분리' 설명은 restroom_type(내부 단독·외부 공용)보다 우선한다", () => {
    assert.equal(
      formatPublicRestroom({
        restroom_type: "internal_private",
        description: "✔ 화장실 : 남자, 여자 분리형 화장실",
      }),
      "남녀 분리",
    );
    assert.equal(
      formatPublicRestroom({
        restroom_type: "external_shared",
        description: "✔ 화장실 : 남자, 여자 분리",
      }),
      "남녀 분리",
    );
    // "화장실 :" 라벨 없이 본문에만 있어도 읽는다 (CY-0084)
    assert.equal(
      formatPublicRestroom({
        restroom_type: "internal_private",
        description: "🔸 남자, 여자 분리형 화장실로 쾌적합니다\n6. 룸 / 화장실: 5 / 2",
      }),
      "남녀 분리",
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
    assert.equal(oldPrivate, "남녀 분리");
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
    assert.equal(restroomTypeByLabel["남녀 분리"], "internal_private");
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
