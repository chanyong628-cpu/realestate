import type { Property } from "@/types/database";
import {
  categoryLabels,
  formatMaintenanceFee,
  formatPyeong,
  formatWon,
} from "@/lib/properties/format";
import { mainPhone, mobilePhone } from "@/lib/contact";
import { formatCurrentFloor } from "@/lib/properties/floor";
import { songpaRegionNames } from "@/lib/songpa-regions";

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://cy-office.com";

export const siteName = "C.Y 부동산";
export const companyName = "씨와이부동산중개";
export const serviceArea = "서울특별시 송파구";
export { mainPhone, mobilePhone };
export const streetAddressShort = "오금로53길 9";

// 사이트 대표 설명: 검색 결과(meta description)와 공유(og/twitter)에 같은 문구를 쓴다.
// 방향: 전문분야·지역 키워드 → 확인 가능한 정보 → 주소·연락처
export const siteDescription = `송파구 사무실·상가·통임대 전문 ${siteName}(${companyName}). 가락동·문정동·방이동·석촌동·삼전동 임대 매물의 보증금·월세·실평수를 확인하세요. ${streetAddressShort} · ${mainPhone} / ${mobilePhone}`;
export const ogDescription = siteDescription;

export const songpaNeighborhoods = songpaRegionNames;

// 같은 업체의 외부 프로필(네이버 플레이스, 구글 비즈니스 프로필)
export const businessProfileUrls = [
  "https://m.place.naver.com/place/2063006956/home",
  "https://www.google.com/search?kgmid=/g/11z7mw8vm6",
];

export const baseKeywords = [
  "송파구 사무실 임대",
  "송파구 상가 임대",
  "송파 사무실 월세",
  "송파 상가 월세",
  "송파 소형사무실",
  "가락동 사무실 임대",
  "문정동 사무실 임대",
  "방이동 사무실 임대",
  "석촌동 사무실 임대",
  "삼전동 사무실 임대",
  "송파동 사무실 임대",
  "신천동 사무실 임대",
  "오금동 사무실 임대",
  "거여동 사무실 임대",
  "마천동 사무실 임대",
  "잠실동 사무실 임대",
  "장지동 사무실 임대",
  "풍납동 사무실 임대",
  "C.Y 부동산",
  "CY 부동산",
];

export function absoluteUrl(path = "/") {
  return new URL(path, siteUrl).toString();
}

export function stripRichText(value: string | null | undefined) {
  return (value ?? "")
    .replace(/!\[[^\]]*]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|]/g, " ")
    .replace(/::(?:center|right)::/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// JSON-LD를 script 태그에 넣을 때 "<" 문자를 이스케이프한다 (Next.js 공식 권장)
export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function truncate(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trim()}…`;
}

export function extractSongpaDong(value: string | null | undefined) {
  const match = (value ?? "").match(
    /(가락|거여|마천|문정|방이|삼전|석촌|송파|신천|오금|잠실|장지|풍납)동/,
  );
  return match ? match[0] : null;
}

export function formatPriceSummary(property: Property) {
  return `보증금 ${formatWon(property.deposit)} / 월세 ${formatWon(
    property.monthly_rent,
  )}`;
}

export function formatPropertyAreaSummary(property: Property) {
  if (property.exclusive_area === null) return null;
  return `실평수 ${formatPyeong(property.exclusive_area)}평`;
}

export function buildRealEstateAgentJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": `${siteUrl}/#realestate-agent`,
    name: companyName,
    legalName: companyName,
    alternateName: "C.Y REAL ESTATE",
    url: siteUrl,
    sameAs: businessProfileUrls,
    identifier: {
      "@type": "PropertyValue",
      name: "부동산등록번호",
      value: "11710-2025-00257",
    },
    founder: {
      "@type": "Person",
      name: "박찬영",
      jobTitle: "대표 공인중개사",
    },
    telephone: mainPhone,
    logo: absoluteUrl("/images/cy-realestate-logo.png"),
    image: absoluteUrl("/images/office-hero.png"),
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:00",
    },
    description:
      "송파구 사무실·상가 임대 매물을 전문으로 중개하는 C.Y 부동산입니다.",
    address: {
      "@type": "PostalAddress",
      streetAddress: "오금로53길 9, 101호",
      addressLocality: "송파구",
      addressRegion: "서울특별시",
      addressCountry: "KR",
    },
    areaServed: [
      {
        "@type": "AdministrativeArea",
        name: serviceArea,
      },
      ...songpaNeighborhoods.map((name) => ({
        "@type": "Place",
        name: `송파구 ${name}`,
      })),
    ],
    knowsAbout: [
      "사무실 임대",
      "상가 임대",
      "송파구 부동산",
      "업무시설 임대",
      "근린생활시설 임대",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: mobilePhone,
      contactType: "customer service",
      areaServed: "KR",
      availableLanguage: "ko",
    },
  };
}

export function buildWebsiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl}/#website`,
    name: siteName,
    alternateName: "C.Y REAL ESTATE",
    url: siteUrl,
    inLanguage: "ko-KR",
    publisher: {
      "@id": `${siteUrl}/#realestate-agent`,
    },
  };
}

export function buildPropertyItemListJsonLd(
  properties: Property[],
  name: string,
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: properties.length,
    itemListElement: properties.map((property, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(`/properties/${property.property_number}`),
      name: property.title,
      image: property.image_urls[0] || undefined,
    })),
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function buildPropertySeo(property: Property) {
  const publicAddress = property.public_address ?? serviceArea;
  const dong = extractSongpaDong(publicAddress);
  const categoryLabel = categoryLabels[property.category];
  const price = formatPriceSummary(property);
  const area = formatPropertyAreaSummary(property);
  // 검색 키워드(지역·면적·유형)를 앞에, 가격, 매물번호 순서로 쓴다.
  // 예) 송파구 가락동 실15평 사무실 임대 | 월세 80만 보증금 1,000만 | CY-0342
  const location = dong ? `송파구 ${dong}` : publicAddress;
  const areaForTitle =
    property.exclusive_area !== null
      ? `실${formatPyeong(property.exclusive_area)}평`
      : null;
  const title = [
    [location, areaForTitle, `${categoryLabel} 임대`].filter(Boolean).join(" "),
    `월세 ${formatWon(property.monthly_rent)} 보증금 ${formatWon(property.deposit)}`,
    property.property_number,
  ].join(" | ");
  const description = truncate(
    [
      property.title,
      publicAddress,
      price,
      property.maintenance_fee !== null
        ? `관리비 ${formatMaintenanceFee(property.maintenance_fee)}`
        : null,
      area,
      // 호실 번호(201호 등)는 공개 설명에 쓰지 않는다.
      property.floor ? `${formatCurrentFloor(property.floor)} 매물` : null,
      property.move_in_date ? `입주 ${property.move_in_date}` : "즉시입주",
    ]
      .filter(Boolean)
      .join(". "),
    155,
  );

  const keywords = [
    property.property_number,
    property.title,
    categoryLabel,
    publicAddress,
    dong ? `송파구 ${dong}` : null,
    dong ? `${dong} ${categoryLabel} 임대` : null,
    area,
    ...baseKeywords,
  ].filter((keyword): keyword is string => Boolean(keyword));

  return { title, description, keywords };
}

export function buildPropertyJsonLd(property: Property, publicAddress: string) {
  const categoryLabel = categoryLabels[property.category];
  const dong = extractSongpaDong(publicAddress);
  const cleanDescription = [
    `${dong ? `송파구 ${dong}` : publicAddress} ${categoryLabel} 임대 매물`,
    formatPriceSummary(property),
    formatPropertyAreaSummary(property),
    // 호실 번호(201호 등)는 공개 설명에 쓰지 않는다.
    property.floor ? formatCurrentFloor(property.floor) : null,
  ]
    .filter(Boolean)
    .join(". ");
  const showExactLocation = !property.address_hidden;
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.title,
    identifier: property.property_number,
    description: cleanDescription,
    url: absoluteUrl(`/properties/${property.property_number}`),
    image: property.image_urls,
    datePosted: property.created_at,
    dateModified: property.updated_at,
    category: categoryLabels[property.category],
    address: {
      "@type": "PostalAddress",
      streetAddress: showExactLocation ? publicAddress : undefined,
      addressLocality: dong ? `송파구 ${dong}` : "송파구",
      addressRegion: "서울특별시",
      addressCountry: "KR",
    },
    geo:
      showExactLocation && property.latitude !== null && property.longitude !== null
        ? {
            "@type": "GeoCoordinates",
            latitude: property.latitude,
            longitude: property.longitude,
          }
        : undefined,
    seller: {
      "@id": `${siteUrl}/#realestate-agent`,
    },
    offers: {
      "@type": "Offer",
      price:
        property.monthly_rent === null ? undefined : property.monthly_rent * 10000,
      priceCurrency: "KRW",
      availability: "https://schema.org/InStock",
      priceSpecification:
        property.monthly_rent === null
          ? undefined
          : {
              "@type": "UnitPriceSpecification",
              price: property.monthly_rent * 10000,
              priceCurrency: "KRW",
              unitCode: "MON",
              unitText: "월세",
            },
      seller: {
        "@id": `${siteUrl}/#realestate-agent`,
      },
    },
    floorSize:
      property.exclusive_area === null
        ? undefined
        : {
            "@type": "QuantitativeValue",
            value: property.exclusive_area,
            unitCode: "MTK",
          },
    additionalProperty: [
      {
        "@type": "PropertyValue",
        name: "보증금",
        value: formatWon(property.deposit),
      },
      {
        "@type": "PropertyValue",
        name: "월세",
        value: formatWon(property.monthly_rent),
      },
      {
        "@type": "PropertyValue",
        name: "관리비",
        value: formatMaintenanceFee(property.maintenance_fee),
      },
      {
        "@type": "PropertyValue",
        name: "층수",
        value: property.floor ? formatCurrentFloor(property.floor) : "-",
      },
      {
        "@type": "PropertyValue",
        name: "엘리베이터",
        value: property.elevator_available ? "有" : "無",
      },
      {
        "@type": "PropertyValue",
        name: "주차",
        value: `총 ${property.total_parking_count ?? 0}대 / 가능 ${
          property.available_parking_count ?? (property.parking_available ? 1 : 0)
        }대`,
      },
    ],
  };
}
