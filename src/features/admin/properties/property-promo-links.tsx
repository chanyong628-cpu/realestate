"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { siteUrl } from "@/lib/seo";

const channels = [
  { key: "instagram", label: "인스타그램", source: "instagram" },
  { key: "blog", label: "블로그", source: "blog" },
  { key: "karrot", label: "당근", source: "karrot" },
  { key: "message", label: "문자·카톡", source: "sms" },
] as const;

export function PropertyPromoLinks({
  propertyNumber,
  isPublished,
}: {
  propertyNumber: string;
  isPublished: boolean;
}) {
  const [campaign, setCampaign] = useState("");
  const [keyword, setKeyword] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function buildPromoUrl(source: string) {
    const url = new URL(`/properties/${propertyNumber}`, siteUrl);
    url.searchParams.set("utm_source", source);
    if (campaign.trim()) url.searchParams.set("utm_campaign", campaign.trim());
    if (keyword.trim()) url.searchParams.set("utm_term", keyword.trim());
    return url.toString();
  }

  async function copyPromoUrl(source: string, key: string) {
    setMessage(null);
    try {
      await navigator.clipboard.writeText(buildPromoUrl(source));
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1600);
    } catch {
      setCopiedKey(null);
      setMessage("복사하지 못했습니다. 아래 링크를 길게 눌러 직접 복사해 주세요.");
    }
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black">홍보 링크 복사</h2>
          <p className="mt-1 text-sm leading-6 text-stone-500">
            인스타그램·블로그·당근·문자에 붙일 매물 링크입니다. 링크에 붙은
            utm_source가 방문 통계의 ‘들어온 경로’에 채널별로 집계됩니다.
          </p>
        </div>
        {!isPublished && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 font-bold text-amber-800">
            비노출 매물입니다. ‘노출’로 바꾼 뒤 홍보 링크를 사용해 주세요.
          </p>
        )}
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-bold text-stone-600">
            캠페인 이름 (선택)
          </span>
          <input
            value={campaign}
            onChange={(event) => setCampaign(event.target.value)}
            maxLength={40}
            placeholder="예: 12월신규"
            className="h-11 w-full rounded-xl border border-stone-300 bg-white px-4 text-sm outline-none focus:border-forest-600 focus:ring-3 focus:ring-forest-100"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-bold text-stone-600">
            키워드 (선택)
          </span>
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            maxLength={40}
            placeholder="예: 문정동 사무실"
            className="h-11 w-full rounded-xl border border-stone-300 bg-white px-4 text-sm outline-none focus:border-forest-600 focus:ring-3 focus:ring-forest-100"
          />
        </label>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {channels.map((channel) => (
          <button
            key={channel.key}
            type="button"
            disabled={!isPublished}
            onClick={() => copyPromoUrl(channel.source, channel.key)}
            className="flex h-12 items-center justify-between gap-2 rounded-xl border border-stone-300 bg-white px-4 text-sm font-black text-stone-700 transition hover:border-forest-600 hover:bg-forest-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>{channel.label}</span>
            <span className="flex items-center gap-1 text-xs font-bold text-forest-700">
              {copiedKey === channel.key ? <Check size={16} /> : <Copy size={16} />}
              {copiedKey === channel.key ? "복사됨" : "복사"}
            </span>
          </button>
        ))}
      </div>

      {message && (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {message}
        </p>
      )}

      <p className="mt-4 rounded-xl bg-stone-50 px-3 py-2 text-xs break-all text-stone-500">
        {buildPromoUrl(channels[0].source)}
      </p>
      <p className="mt-2 text-xs leading-5 text-stone-400">
        캠페인·키워드를 비우면 utm_source만 붙습니다. 캠페인 이름은 ‘들어온
        경로’에 채널과 함께(예: instagram · 12월신규) 표시되고, 키워드는
        ‘검색키워드’에 집계됩니다.
      </p>
    </section>
  );
}
