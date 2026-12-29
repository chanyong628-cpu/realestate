import type { Metadata } from "next";

const imagePath = "/contract-docs-guide.png";
const downloadFileName = "CY부동산_계약준비서류안내.png";
const pageTitle = "계약 준비 서류 안내 | 씨와이부동산중개";
const pageDescription =
  "C.Y REALESTATE 계약 준비 서류 안내. 개인명의·법인명의 계약 시 대표자와 대리인이 준비해야 할 서류를 한눈에 확인하세요.";

export const metadata: Metadata = {
  title: { absolute: pageTitle },
  description: pageDescription,
  alternates: { canonical: "/docs" },
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "C.Y 부동산",
    title: pageTitle,
    description: pageDescription,
    url: "/docs",
    images: [
      {
        url: imagePath,
        width: 1080,
        height: 1638,
        alt: "C.Y REALESTATE 계약 준비 서류 안내",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: [imagePath],
  },
};

export default function ContractDocsPage() {
  return (
    <main className="min-h-screen w-full bg-[#FAF5EB] px-4 py-5 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-[720px]">
        <a
          href={imagePath}
          target="_blank"
          rel="noopener noreferrer"
          title="이미지 크게 보기"
          aria-label="계약 준비 서류 안내 이미지 크게 보기"
          className="block overflow-hidden rounded-xl shadow-[0_8px_30px_rgba(31,35,53,0.14)] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#9A7B43]/40"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagePath}
            alt="C.Y REALESTATE 계약 준비 서류 안내 - 개인명의 계약 시 및 법인명의 계약 시 준비 서류"
            width={1080}
            height={1638}
            decoding="async"
            className="block h-auto w-full"
          />
        </a>

        <div className="mt-5 flex justify-center sm:mt-7">
          <a
            href={imagePath}
            download={downloadFileName}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#1F2335] px-8 text-base font-bold text-white shadow-[0_6px_18px_rgba(31,35,53,0.22)] transition hover:bg-[#2E3450] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#9A7B43]/40 active:scale-[0.98]"
          >
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v12" />
              <path d="m7 11 5 5 5-5" />
              <path d="M5 21h14" />
            </svg>
            이미지 저장
          </a>
        </div>
      </div>
    </main>
  );
}
