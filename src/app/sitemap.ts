import type { MetadataRoute } from "next";
import { getPublishedProperties } from "@/lib/properties/queries";
import {
  filterPropertiesByRegion,
  getRegionPath,
  songpaRegions,
} from "@/lib/songpa-regions";
import { siteUrl } from "@/lib/seo";
import { themeDefinitions } from "@/lib/properties/listing-tags";

// 사이트맵은 요청할 때마다 현재 공개 매물 기준으로 새로 만든다.
// revalidate = 600을 두어도 Vercel CDN에 빌드 시점 응답이 고정돼
// (2026-12-24 실측: 14시간 넘게 age 증가·x-vercel-cache HIT, last-modified가 빌드 시각)
// 공개가 끝난 매물 CY-0342가 404인데도 사이트맵에 14시간 넘게 남아 있었다.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl;
  const properties = await getPublishedProperties();
  const latestUpdatedAt = properties.reduce<string | undefined>(
    (latest, property) =>
      !latest || property.updated_at > latest ? property.updated_at : latest,
    undefined,
  );
  const categoryUpdatedAt = new Map<string, string>();

  for (const property of properties) {
    const current = categoryUpdatedAt.get(property.category);
    if (!current || property.updated_at > current) {
      categoryUpdatedAt.set(property.category, property.updated_at);
    }
    for (const tag of property.listing_tags) {
      const tagCurrent = categoryUpdatedAt.get(tag);
      if (!tagCurrent || property.updated_at > tagCurrent) {
        categoryUpdatedAt.set(tag, property.updated_at);
      }
    }
  }

  const regionalPages = (["office", "store"] as const).flatMap((category) => {
    const categoryProperties = properties.filter(
      (property) => property.listing_tags.includes(category),
    );

    return songpaRegions.flatMap((region) => {
      const regionalProperties = filterPropertiesByRegion(
        categoryProperties,
        region,
      );
      if (!regionalProperties.length) return [];

      const regionalUpdatedAt = regionalProperties.reduce(
        (latest, property) =>
          property.updated_at > latest ? property.updated_at : latest,
        regionalProperties[0].updated_at,
      );

      return [
        {
          url: `${base}${getRegionPath(category, region)}`,
          lastModified: regionalUpdatedAt,
          changeFrequency: "daily" as const,
          priority: 0.85,
        },
      ];
    });
  });

  return [
    {
      url: base,
      ...(latestUpdatedAt ? { lastModified: latestUpdatedAt } : {}),
      changeFrequency: "daily",
      priority: 1,
    },
    // 매물이 없는 /etc 는 빈 페이지이므로 사이트맵에서 제외한다.
    ...["office", "store", "etc"]
      .filter((path) => path !== "etc" || categoryUpdatedAt.has("etc"))
      .map((path) => ({
      url: `${base}/${path}`,
      ...(categoryUpdatedAt.get(path)
        ? { lastModified: categoryUpdatedAt.get(path) }
        : {}),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    {
      url: `${base}/theme`,
      ...(latestUpdatedAt ? { lastModified: latestUpdatedAt } : {}),
      changeFrequency: "daily" as const,
      priority: 0.8,
    },
    // 매물이 0건인 테마 페이지는 사이트맵에서 제외한다.
    ...themeDefinitions
      .filter((theme) => categoryUpdatedAt.has(theme.tag))
      .map((theme) => ({
      url: `${base}/theme/${theme.slug}`,
      ...(categoryUpdatedAt.get(theme.tag)
        ? { lastModified: categoryUpdatedAt.get(theme.tag) }
        : {}),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    {
      url: `${base}/inquiry`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    },
    ...regionalPages,
    ...properties.map((property) => ({
      url: `${base}/properties/${property.property_number}`,
      lastModified: property.updated_at,
      images: property.image_urls,
      changeFrequency: "weekly" as const,
      priority: property.is_recommended ? 0.9 : 0.7,
    })),
  ];
}
