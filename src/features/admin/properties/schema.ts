import { z } from "zod";
import { buildStoredPublicAddress } from "@/lib/properties/address";
import {
  descriptionHtmlToText,
  sanitizeDescriptionHtml,
} from "@/lib/properties/description-html";
import { getDocumentKind } from "@/lib/properties/document";

const listingTagSchema = z.enum([
  "office",
  "store",
  "theme_new_build",
  "theme_whole_rent",
  "theme_sale",
  "theme_rooftop",
  "theme_etc",
]);

const optionalNumber = z.preprocess(
  (value) => (value === "" || value === null ? null : Number(value)),
  z.number().nonnegative().nullable(),
);

const optionalCoordinate = z.preprocess(
  (value) => (value === "" || value === null ? null : Number(value)),
  z.number().finite().nullable(),
);

const optionalDate = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.string().nullable(),
);

const emptyToNull = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? null : value;

const optionalDocumentUrl = z.preprocess(
  emptyToNull,
  z
    .string()
    .url("문서 주소 형식이 올바르지 않습니다.")
    .refine((url) => getDocumentKind(url) !== null, "PDF 또는 PPT 파일만 등록할 수 있습니다.")
    .nullable(),
);

const optionalDocumentName = z.preprocess(
  emptyToNull,
  z.string().trim().max(200).nullable(),
);

export const propertyFormSchema = z.object({
  title: z.string().trim().min(1, "매물명을 입력해 주세요.").max(120),
  category: z.enum(["office", "store", "etc"]),
  listing_tags: z.array(listingTagSchema),
  deposit: optionalNumber,
  monthly_rent: optionalNumber,
  maintenance_fee: optionalNumber,
  public_address: z.string().trim().max(300),
  private_address: z.string().trim().max(300),
  latitude: optionalCoordinate,
  longitude: optionalCoordinate,
  exclusive_area: optionalNumber,
  supply_area: optionalNumber,
  floor: z.string().trim().max(30),
  total_floor: z.string().trim().max(30),
  parking_available: z.boolean(),
  elevator_available: z.boolean(),
  total_parking_count: optionalNumber,
  available_parking_count: optionalNumber,
  building_use: z.string().trim().max(100),
  approval_date: optionalDate,
  building_direction: z.string().trim().max(50),
  room_count: optionalNumber,
  restroom_count: optionalNumber,
  air_conditioner_type: z
    .enum(["유", "무", "시스템", "스탠드", "벽걸이"])
    .nullable(),
  is_violating_building: z.boolean(),
  restroom_type: z
    .enum([
      "internal_shared",
      "internal_private",
      "external_shared",
      "external_private",
    ])
    .nullable(),
  move_in_date: z.string().trim().max(100),
  is_recommended: z.boolean(),
  is_published: z.boolean(),
  image_urls: z.array(z.string().url("이미지 주소 형식이 올바르지 않습니다.")),
  document_url: optionalDocumentUrl,
  document_name: optionalDocumentName,
  description: z.string().trim().max(20000),
  registration_mode: z.enum(["auto", "manual"]).default("auto"),
  description_html: z.string().max(300000).nullable().default(null),
  private_memo: z.string().trim().max(5000),
});

export type PropertyFormValues = z.infer<typeof propertyFormSchema>;

export function propertyFormDataToValues(formData: FormData) {
  const category = String(formData.get("category") ?? "");
  const listingTags = formData
    .getAll("listing_tags")
    .map(String)
    .filter(Boolean);
  if ((category === "office" || category === "store") && !listingTags.includes(category)) {
    listingTags.unshift(category);
  }
  const restroomType = String(formData.get("restroom_type") ?? "");
  const privateAddress = String(formData.get("private_address") ?? "").trim();
  const isAddressHidden = formData.get("is_address_hidden") === "on";
  const imageUrls = String(formData.get("image_urls") ?? "")
    .split(/\r?\n/)
    .map((url) => url.trim())
    .filter(Boolean);

  const registrationMode =
    formData.get("registration_mode") === "manual" ? "manual" : "auto";
  const descriptionHtml =
    registrationMode === "manual"
      ? sanitizeDescriptionHtml(String(formData.get("description_html") ?? ""))
      : "";
  const description =
    registrationMode === "manual"
      ? descriptionHtmlToText(descriptionHtml).slice(0, 20000)
      : formData.get("description");

  return {
    title: formData.get("title"),
    category,
    listing_tags: [...new Set(listingTags)],
    deposit: formData.get("deposit"),
    monthly_rent: formData.get("monthly_rent"),
    maintenance_fee: formData.get("maintenance_fee"),
    public_address:
      buildStoredPublicAddress(privateAddress, isAddressHidden) ||
      String(formData.get("public_address") ?? "").trim(),
    private_address: privateAddress,
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
    exclusive_area: formData.get("exclusive_area"),
    supply_area: formData.get("supply_area"),
    floor: formData.get("floor"),
    total_floor: formData.get("total_floor"),
    parking_available: formData.get("parking_available") === "on",
    elevator_available: formData.get("elevator_available") === "on",
    total_parking_count: formData.get("total_parking_count"),
    available_parking_count: formData.get("available_parking_count"),
    building_use: formData.get("building_use"),
    approval_date: formData.get("approval_date"),
    building_direction: formData.get("building_direction"),
    room_count: formData.get("room_count"),
    restroom_count: formData.get("restroom_count"),
    air_conditioner_type:
      String(formData.get("air_conditioner_type") ?? "") || null,
    is_violating_building: formData.get("is_violating_building") === "on",
    restroom_type: restroomType || null,
    move_in_date: formData.get("move_in_date"),
    is_recommended: formData.get("is_recommended") === "on",
    is_published: formData.get("is_published") === "on",
    image_urls: imageUrls,
    document_url: formData.get("document_url"),
    document_name: formData.get("document_name"),
    description,
    registration_mode: registrationMode,
    description_html: descriptionHtml || null,
    private_memo: formData.get("private_memo"),
  };
}
