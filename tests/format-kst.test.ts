import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatKstDateTime } from "../src/lib/format/kst";

describe("한국시간(KST) 표시", () => {
  test("UTC 서버 시간을 한국시간으로 9시간 앞당겨 표시한다", () => {
    const formatted = formatKstDateTime("2026-12-04T22:20:00Z", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    assert.match(formatted, /12\.\s*05\./);
    assert.match(formatted, /07:20/);
  });

  test("날짜만 있는 값은 같은 날짜로 표시한다", () => {
    const formatted = formatKstDateTime("2026-12-04", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    assert.match(formatted, /2026\.\s*12\.\s*04\./);
  });

  test("값이 없으면 - 로 표시한다", () => {
    assert.equal(formatKstDateTime(""), "-");
    assert.equal(formatKstDateTime("not-a-date"), "-");
  });
});
