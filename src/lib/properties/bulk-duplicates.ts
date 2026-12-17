/**
 * EXCEL 일괄등록의 중복 의심 판정.
 *
 * 광고프로그램의 [C.Y홈페이지 전송](API)과 같은 기준을 쓴다:
 * 주소(비공개 또는 공개)·층·보증금·월세가 모두 같으면 중복 의심이다.
 * 주소가 비어 있으면 비교할 수 없으므로 검사하지 않고 그대로 등록한다.
 *
 * 중복 의심 줄은 등록하지 않고 따로 모아 보여 준다(전체를 멈추지 않는다).
 */

export interface BulkDuplicateKey {
  address: string;
  floor: string | null;
  deposit: number | null;
  monthlyRent: number | null;
}

export type BulkDuplicateSkip =
  | { index: number; reason: "file"; firstIndex: number }
  | { index: number; reason: "existing"; propertyNumbers: string[] };

export interface BulkDuplicateValues {
  private_address?: string | null;
  public_address?: string | null;
  floor?: string | null;
  deposit?: number | null;
  monthly_rent?: number | null;
}

/** 등록 값에서 중복 비교용 키를 만든다. 주소가 없으면 null(검사 안 함). */
export function bulkDuplicateKey(
  values: BulkDuplicateValues,
): BulkDuplicateKey | null {
  const address = (values.private_address || values.public_address || "").trim();
  if (!address) return null;
  const floor = (values.floor ?? "").trim();
  return {
    address,
    floor: floor === "" ? null : floor,
    deposit: values.deposit ?? null,
    monthlyRent: values.monthly_rent ?? null,
  };
}

function keyText(key: BulkDuplicateKey) {
  return JSON.stringify([key.address, key.floor, key.deposit, key.monthlyRent]);
}

/**
 * 줄마다 (1) 같은 파일 안의 앞 줄과 같은지, (2) 이미 등록된 매물과 같은지 확인해서
 * 등록할 줄의 번호(keep)와 건너뛸 줄(skipped)로 나눈다.
 *
 * findExisting 은 같은 조건의 기존 매물번호 목록을 돌려준다. 조회가 실패해 예외가
 * 나면 그대로 던진다(호출한 쪽에서 등록 자체를 중단해야 중복이 새지 않는다).
 */
export async function partitionBulkDuplicates(
  keys: Array<BulkDuplicateKey | null>,
  findExisting: (key: BulkDuplicateKey) => Promise<string[]>,
): Promise<{ keep: number[]; skipped: BulkDuplicateSkip[] }> {
  const keep: number[] = [];
  const skipped: BulkDuplicateSkip[] = [];
  const firstSeen = new Map<string, number>();

  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    if (!key) {
      keep.push(index);
      continue;
    }

    const text = keyText(key);
    const firstIndex = firstSeen.get(text);
    if (firstIndex !== undefined) {
      skipped.push({ index, reason: "file", firstIndex });
      continue;
    }

    const propertyNumbers = await findExisting(key);
    if (propertyNumbers.length > 0) {
      skipped.push({ index, reason: "existing", propertyNumbers });
      continue;
    }

    firstSeen.set(text, index);
    keep.push(index);
  }

  return { keep, skipped };
}
