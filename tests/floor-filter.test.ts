import assert from "node:assert/strict";
import test from "node:test";
import { isBasementFloor, isWholeRent } from "../src/lib/properties/floor-filter";

test("지하 표기를 알아본다", () => {
  for (const f of ["B1", "B1층", "지하1층", "지하 2층", "-1층", "B1~6층", "B1층~7층 통임대"]) {
    assert.equal(isBasementFloor(f), true, f);
  }
  for (const f of ["1층", "4층 402호", "3~4층", "", null]) {
    assert.equal(isBasementFloor(f), false, String(f));
  }
});

test("통임대는 태그나 여러 층 표기로 알아본다", () => {
  assert.equal(isWholeRent({ listing_tags: ["office", "theme_whole_rent"], floor: "4층" }), true);
  assert.equal(isWholeRent({ listing_tags: ["office"], floor: "3~4층" }), true);
  assert.equal(isWholeRent({ listing_tags: ["office"], floor: "2,3,4층" }), true);
  assert.equal(isWholeRent({ listing_tags: ["office"], floor: "건물 통임대" }), true);
  assert.equal(isWholeRent({ listing_tags: ["office"], floor: "4층 402호" }), false);
  assert.equal(isWholeRent({ listing_tags: ["office"], floor: null }), false);
});
