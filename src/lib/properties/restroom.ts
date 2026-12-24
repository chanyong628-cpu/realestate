import type { Property, RestroomType } from "@/types/database";
import { restroomLabels } from "./format";

/**
 * 공개 화면에 보여 주는 화장실 표기 기준 (대표님 확정, 2026-12-24).
 * - 외부공용 / 외공 → 외부 공용
 * - 내부공용 / 내공 → 내부 공용
 * - 외부분리 / 외분 → 외부 분리
 * - 내부분리 / 내분 → 내부 분리
 * - 층별분리 / 층분 → 층별 분리
 * - 외내부공용 → 외내부 공용
 * - 외내부분리 → 외내부 분리
 * - 남자, 여자 분리형 / 남녀분리 / 남/여 분리 → 남녀 분리 (위의 더 구체적인 표기가 없을 때)
 * 설명글에 적힌 표기를 먼저 읽고, 없으면 DB의 restroom_type(4종)을 기존 라벨로 보여 준다.
 */
export type PublicRestroomLabel =
  | "외부 공용"
  | "내부 공용"
  | "외부 분리"
  | "내부 분리"
  | "층별 분리"
  | "외내부 공용"
  | "외내부 분리"
  | "남녀 분리"
  | "내부 단독"
  | "외부 단독";

// 공백을 뺀 글자에서 찾는다. ("외부 분리"와 "외부분리"를 같게 본다)
const restroomPhraseRules: Array<{
  pattern: RegExp;
  label: PublicRestroomLabel;
}> = [
  { pattern: /외내부분리/, label: "외내부 분리" },
  { pattern: /외내부공용/, label: "외내부 공용" },
  { pattern: /층별분리/, label: "층별 분리" },
  { pattern: /외부분리/, label: "외부 분리" },
  { pattern: /내부분리/, label: "내부 분리" },
  { pattern: /외부공용/, label: "외부 공용" },
  { pattern: /내부공용/, label: "내부 공용" },
  { pattern: /내부단독/, label: "내부 단독" },
  { pattern: /외부단독/, label: "외부 단독" },
];

// 약어는 낱말로 떨어질 때만 인정한다. ("외공 화장실", "화장실: 외공"은 되고 "외공간"은 안 된다)
const restroomAbbreviationRules: Array<{
  code: string;
  label: PublicRestroomLabel;
}> = [
  { code: "층분", label: "층별 분리" },
  { code: "외분", label: "외부 분리" },
  { code: "내분", label: "내부 분리" },
  { code: "외공", label: "외부 공용" },
  { code: "내공", label: "내부 공용" },
];

// DB restroom_type 4종과 공개 라벨의 대응. DB 스키마·저장값은 바꾸지 않는다.
export const restroomTypeByLabel: Record<PublicRestroomLabel, RestroomType> = {
  "외부 공용": "external_shared",
  "내부 공용": "internal_shared",
  "외부 분리": "external_private",
  "내부 분리": "internal_private",
  // DB enum에 층별·외내부·남녀 분리 값이 없어 가장 가까운 기존 값으로 둔다.
  "층별 분리": "internal_private",
  "외내부 공용": "internal_shared",
  "외내부 분리": "internal_private",
  "남녀 분리": "internal_private",
  "내부 단독": "internal_private",
  "외부 단독": "external_private",
};

// "남자, 여자 분리형"·"남녀분리"·"남/여 분리" 같은 표현은 위의 구체적인 표기(확정 7종·약어 5종)가
// 없을 때만 "남녀 분리"로 읽는다. 쉼표·가운뎃점·슬래시·마침표·공백을 뺀 글자에서 찾는다.
const genderRestroomPattern = /(?:남자여자|여자남자|남녀|남여)분리(?!수거)/;

function hasStandaloneAbbreviation(text: string, code: string) {
  return new RegExp(`(?:^|[^가-힣])${code}(?=$|[^가-힣])`).test(text);
}

/** 화장실 유형이 적힌 글(설명 문구·폴더 코드 등)을 공개 표기 기준으로 바꾼다. 모르는 표현이면 null. */
export function formatRestroomFromText(
  text: string | null | undefined,
): PublicRestroomLabel | null {
  if (!text?.trim()) return null;

  const compact = text.replace(/\s+/g, "");
  for (const rule of restroomPhraseRules) {
    if (rule.pattern.test(compact)) return rule.label;
  }
  for (const rule of restroomAbbreviationRules) {
    if (hasStandaloneAbbreviation(text, rule.code)) return rule.label;
  }
  const compactPunctuation = text.replace(/[\s,./·]+/g, "");
  if (genderRestroomPattern.test(compactPunctuation)) return "남녀 분리";
  return null;
}

const restroomLabelPattern = /화장실\s*[:：]\s*([^\n\r]+)/g;

/**
 * 설명글에서 "화장실 : ..." 라벨 뒤의 값을 찾아 표기 기준으로 바꾼다.
 * "룸 / 화장실: 1 / 2" 같은 개수 줄은 건너뛴다.
 */
export function parseRestroomFromDescription(
  description: string | null | undefined,
): PublicRestroomLabel | null {
  if (!description?.trim()) return null;

  for (const match of description.matchAll(restroomLabelPattern)) {
    const value = match[1].trim();
    if (/^\d+\s*\/\s*\d+/.test(value)) continue;
    const label = formatRestroomFromText(value);
    if (label) return label;
  }

  // 라벨이 없는 설명(예: 기본확인사항 줄 안의 "( 외부분리 )")은 설명 전체에서 찾는다.
  return formatRestroomFromText(description);
}

/**
 * 공개 화면(상세 페이지·빠른 보기·카드)에 보여 줄 화장실 표기.
 * 설명글에 적힌 기준 표기를 우선 쓰고, 없으면 restroom_type 4종 라벨로 돌아간다.
 */
export function formatPublicRestroom(
  property: Pick<Property, "restroom_type" | "description">,
): string {
  return (
    parseRestroomFromDescription(property.description) ??
    (property.restroom_type ? restroomLabels[property.restroom_type] : "-")
  );
}
