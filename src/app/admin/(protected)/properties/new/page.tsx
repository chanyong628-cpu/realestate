import Link from "next/link";
import { Pencil, Sparkles } from "lucide-react";
import { PropertyForm } from "@/features/admin/properties/property-form";

export const metadata = { title: "광고 등록" };

export default async function NewPropertyPage({
  searchParams,
}: {
  searchParams: Promise<{ source?: string; mode?: string }>;
}) {
  const { source, mode } = await searchParams;
  const fromPropertyDatabase = source === "property-db";
  const sourceQuery = fromPropertyDatabase ? "&source=property-db" : "";
  const registrationMode =
    mode === "auto" || mode === "manual" ? mode : null;
  const backHref = fromPropertyDatabase
    ? "/admin/property-db"
    : "/admin/properties";

  if (!registrationMode) {
    return (
      <section className="pb-20">
        <Link
          href={backHref}
          className="text-sm font-bold text-forest-600 hover:underline"
        >
          ← {fromPropertyDatabase ? "매물 DB" : "매물 목록"}
        </Link>
        <h1 className="mt-3 text-3xl font-black">광고 등록</h1>
        <p className="mt-2 text-stone-600">
          등록 방식을 선택하세요. 저장하면 매물번호가 자동으로 생성됩니다.
        </p>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Link
            href={`/admin/properties/new?mode=auto${sourceQuery}`}
            className="rounded-2xl border-2 border-stone-200 bg-white p-7 transition hover:border-forest-600"
          >
            <Sparkles size={36} className="text-forest-600" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-black">자동등록</h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              사진 폴더명과 광고문을 붙여넣으면 입력란이 자동으로 채워집니다.
              기존 등록 화면과 같습니다.
            </p>
            <span className="mt-5 inline-block rounded-xl bg-forest-700 px-5 py-3 text-sm font-bold text-white">
              자동등록으로 시작
            </span>
          </Link>
          <Link
            href={`/admin/properties/new?mode=manual${sourceQuery}`}
            className="rounded-2xl border-2 border-stone-200 bg-white p-7 transition hover:border-forest-600"
          >
            <Pencil size={36} className="text-stone-900" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-black">수동등록</h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              입력란은 같고, 매물 설명을 자유 서식으로 직접 작성합니다. 표,
              사진, 정렬을 쓰고 엑셀 표도 모양 그대로 붙여넣습니다.
            </p>
            <span className="mt-5 inline-block rounded-xl bg-stone-900 px-5 py-3 text-sm font-bold text-white">
              수동등록으로 시작
            </span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="pb-20">
      <Link
        href={`/admin/properties/new${fromPropertyDatabase ? "?source=property-db" : ""}`}
        className="text-sm font-bold text-forest-600 hover:underline"
      >
        ← 등록 방식 선택
      </Link>
      <div className="mt-3 flex items-center gap-3">
        <h1 className="text-3xl font-black">매물 등록</h1>
        <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-bold">
          {registrationMode === "manual" ? "수동등록" : "자동등록"}
        </span>
      </div>
      <p className="mt-2 text-stone-600">
        {fromPropertyDatabase
          ? "매물DB에 비노출 상태로 저장됩니다. 필요할 때 ON으로 전환해 홈페이지에 게시하세요."
          : "저장하면 매물번호가 자동으로 생성되고 홈페이지와 매물DB에 함께 등록됩니다."}
      </p>
      <PropertyForm
        mode={registrationMode}
        defaultPublished={!fromPropertyDatabase}
        returnTo={fromPropertyDatabase ? "/admin/property-db" : undefined}
      />
    </section>
  );
}
