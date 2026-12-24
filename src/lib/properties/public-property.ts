import type { Property } from "@/types/database";
import { isStoredAddressHidden, resolvePublicAddress } from "./address";
import { maskPublicFloor } from "./floor";

/**
 * 공개 화면·공개 응답으로 내보내는 매물 행을 정리한다.
 * - 주소: 숨김 표시가 있으면 동 단위까지만 보여 준다.
 * - 층수: 호실 번호(201호 등)는 층 표기로만 바꾼다. (관리자 화면은 이 함수를 쓰지 않는다)
 */
export function toPublicProperty(property: Property): Property {
  const addressHidden = isStoredAddressHidden(property.public_address);

  return {
    ...property,
    public_address: resolvePublicAddress(
      property.public_address,
      property.private_address,
    ),
    private_address: null,
    floor: maskPublicFloor(property.floor),
    address_hidden: addressHidden,
  } satisfies Property;
}
