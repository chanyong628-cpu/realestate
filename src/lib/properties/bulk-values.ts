import { parsePropertyInputs } from "@/lib/properties/smart-import";

/**
 * EXCEL 일괄등록 한 줄(사진폴더명 + 광고문)을 properties 등록 값으로 만든다.
 * 서버 액션(bulkCreatePropertiesAction)과 테스트가 같은 함수를 쓰도록 분리했다.
 *
 * 주의: propertyFormSchema 에 새 필수 항목이 생기면 여기에도 같이 넣어야 한다.
 * (document_url / document_name 이 빠져서 엑셀 등록이 전부 실패한 적이 있다.)
 */
export function buildBulkPropertyValues(
  folderName: string,
  advertisement: string,
) {
  const draft = parsePropertyInputs(folderName, advertisement);

  return {
    title: draft.title || folderName.slice(0, 120) || "신규 매물",
    category: draft.category,
    listing_tags: [draft.category],
    deposit: draft.deposit,
    monthly_rent: draft.monthly_rent,
    maintenance_fee: draft.maintenance_fee,
    public_address: draft.private_address || draft.public_address,
    private_address: draft.private_address,
    latitude: null,
    longitude: null,
    exclusive_area: draft.exclusive_area,
    supply_area: draft.supply_area,
    floor: draft.floor,
    total_floor: draft.total_floor,
    parking_available: draft.parking_available,
    elevator_available: draft.elevator_available,
    total_parking_count: draft.total_parking_count,
    available_parking_count: draft.available_parking_count,
    building_use: draft.building_use,
    approval_date: draft.approval_date,
    building_direction: draft.building_direction,
    room_count: draft.room_count,
    restroom_count: draft.restroom_count,
    air_conditioner_type: draft.air_conditioner_type,
    is_violating_building: draft.is_violating_building,
    restroom_type: draft.restroom_type,
    move_in_date: "즉시입주",
    is_recommended: false,
    // 엑셀 등록은 우선 비공개(비노출)로 올리고, 사진을 가져온 뒤 매물 관리에서 공개로 바꾼다.
    is_published: false,
    // 사진은 등록 직후 Google Drive 같은 이름 폴더에서 따로 가져온다(attachBulkPropertyPhotosAction).
    image_urls: [] as string[],
    // 엑셀 등록에는 문서(PDF/PPT)가 없다. 스키마가 undefined 를 거부하므로 null 로 명시한다.
    document_url: null,
    document_name: null,
    description: draft.description,
    private_memo: draft.private_memo,
  };
}
