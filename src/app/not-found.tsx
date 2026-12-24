import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없습니다",
  alternates: { canonical: null },
  // 404 응답에는 Next.js가 <meta name="robots" content="noindex">를 자동으로 넣는다.
  // 루트 layout의 robots(index, follow)를 상속하면 meta가 2줄이 되므로 null로 비운다.
  robots: null,
};

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-cream px-5 text-center">
      <div>
        <p className="text-7xl font-black text-forest-100">404</p>
        <h1 className="mt-3 text-3xl font-black">페이지를 찾을 수 없습니다.</h1>
        <p className="mt-3 text-stone-600">
          주소가 변경되었거나 공개가 종료된 매물일 수 있습니다.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex h-12 items-center rounded-full bg-forest-700 px-6 font-black text-white"
        >
          전체 매물 보기
        </Link>
      </div>
    </main>
  );
}
