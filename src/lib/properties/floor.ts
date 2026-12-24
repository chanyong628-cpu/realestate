const BASEMENT_PREFIX = "(?:B|b|지하|지)?";

function floorEnd(prefix: string | undefined, digits: string) {
  const basement = Boolean(prefix?.trim());
  return `${basement ? "B" : ""}${Number(digits)}`;
}

function roomFloorNumber(roomDigits: string) {
  return Number(roomDigits.slice(0, -2));
}

/**
 * 여러 층을 한 번에 임대하는 표기를 "3~4층", "B1~7층" 형태로 통일한다.
 * 인식 예: 3~4층 / 3층~4층 / 3,4층 / 3층,4층 / 2,3,4층 / B1~7층 / B1층~7층 / B1층~7층 통임대
 * 한 개 층이거나 이어지지 않는 층이면 null.
 */
export function normalizeFloorRange(text: string | null | undefined) {
  if (!text) return null;

  const range = text.match(
    new RegExp(
      `(${BASEMENT_PREFIX})\\s*(\\d+)\\s*층?\\s*[~∼～]\\s*(${BASEMENT_PREFIX})\\s*(\\d+)\\s*층`,
    ),
  );
  if (range) {
    return `${floorEnd(range[1], range[2])}~${floorEnd(range[3], range[4])}층`;
  }

  const list = text.match(
    /(?:\d+\s*층?\s*[,，、]\s*)+\d+\s*층/,
  );
  if (list) {
    const numbers = (list[0].match(/\d+/g) ?? []).map(Number);
    const consecutive = numbers.every(
      (value, index) => index === 0 || value === numbers[index - 1] + 1,
    );
    if (numbers.length >= 2 && consecutive) {
      return `${numbers[0]}~${numbers[numbers.length - 1]}층`;
    }
  }

  return null;
}

/**
 * 공개 화면에 보여 줄 층 표기.
 * 호실 번호(201호·405호·B101호·"201·202호")는 층("2층"·"4층"·"지하1층")으로만 바꿔
 * 같은 건물의 다른 호실이 공개 응답에 드러나지 않게 한다.
 */
export function formatCurrentFloor(floor: string | null) {
  if (!floor?.trim()) return "-";

  const normalized = floor.trim();
  const floorRange = normalizeFloorRange(normalized);
  if (floorRange) return floorRange;

  // 지하 호실 표기(B101호·지하101호·-101호)는 층수보다 먼저 읽는다.
  const basementRoom =
    normalized.match(/(?:^|\s)B\s*(\d{3,})\s*호/i)?.[1] ??
    normalized.match(/지하\s*(\d{3,})\s*호/)?.[1] ??
    normalized.match(/(?:^|\s)-\s*(\d{3,})\s*호/)?.[1];
  if (basementRoom) {
    const roomFloor = roomFloorNumber(basementRoom);
    if (roomFloor > 0) return `지하${roomFloor}층`;
  }

  const basement = normalized.match(/(?:^|\s)B\s*(\d+)\s*층?/i);
  if (basement) return `지하${Number(basement[1])}층`;

  const koreanBasement = normalized.match(/지하\s*(\d+)\s*층?/);
  if (koreanBasement) return `지하${Number(koreanBasement[1])}층`;

  const negativeBasement = normalized.match(/(?:^|\s)-\s*(\d+)\s*층?/);
  if (negativeBasement) return `지하${Number(negativeBasement[1])}층`;

  const room = normalized.match(/(\d{3,})\s*호/)?.[1];
  if (room) {
    const roomFloor = roomFloorNumber(room);
    if (roomFloor > 0) return `${roomFloor}층`;
  }

  const current = normalized.match(/(\d+)\s*층?/)?.[1];
  return current ? `${Number(current)}층` : normalized;
}

/**
 * 공개 응답(목록·상세·RSS·사이트맵·공유 페이지)으로 내보낼 floor 값.
 * 호실 번호가 들어 있으면 층 표기로 바꾸고, 비어 있으면 그대로 둔다.
 * 관리자 화면·관리자 검색·DB 저장값은 원본 floor를 그대로 쓴다.
 */
export function maskPublicFloor(floor: string | null): string | null {
  if (!floor?.trim()) return floor;
  return formatCurrentFloor(floor);
}
