import type { Property } from "@/types/database";
import { normalizeFloorRange } from "./floor";

/** 층 표기에 지하(B1, 지하1층, -1층)가 들어 있으면 지하. "B1~6층" 같은 연층도 지하를 포함하므로 지하로 본다. */
export function isBasementFloor(floor: string | null | undefined) {
  if (!floor) return false;
  return /(?:^|[\s,~∼～])(?:B|b)\s*\d|지하|(?:^|\s)-\s*\d+\s*층?/.test(floor);
}

/** 통임대: 통임대 태그가 있거나, 층 표기가 여러 층(3~4층, B1~7층)이거나, 층 칸에 "통임대"라고 적힌 매물. */
export function isWholeRent(
  property: Pick<Property, "listing_tags" | "floor">,
) {
  if (property.listing_tags?.includes("theme_whole_rent")) return true;
  if (!property.floor) return false;
  return property.floor.includes("통임대") || normalizeFloorRange(property.floor) !== null;
}
