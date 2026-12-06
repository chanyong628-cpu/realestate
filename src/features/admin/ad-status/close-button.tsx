"use client";

// 마감은 되돌릴 수 없으므로(현황판 기록 삭제) 누르면 한 번 더 확인한다.
export function CloseAdStatusButton({ title }: { title: string }) {
  return (
    <button
      className="shrink-0 rounded-lg border border-stone-300 px-3 py-1.5 text-sm font-bold hover:bg-stone-50"
      onClick={(event) => {
        const ok = window.confirm(
          `"${title}" 을(를) 마감할까요?\n현황판 기록이 삭제되며 되돌릴 수 없습니다.\n(홈페이지 매물과 사진은 그대로 유지됩니다.)`,
        );
        if (!ok) event.preventDefault();
      }}
    >
      마감
    </button>
  );
}
