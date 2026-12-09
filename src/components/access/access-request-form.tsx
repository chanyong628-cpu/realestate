"use client";

import { useState } from "react";

const PHONE_PATTERN = /^[0-9]{2,3}-?[0-9]{3,4}-?[0-9]{4}$/;

export function AccessPendingNotice() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-5 py-16 text-center">
      <h1 className="text-2xl font-black">접수되었습니다.</h1>
      <p className="mt-3 text-base leading-7 text-stone-600">
        담당자 확인 후 열람이 가능합니다.
      </p>
    </main>
  );
}

export function AccessBlockedNotice() {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-5 py-16 text-center">
      <h1 className="text-2xl font-black">열람이 제한되었습니다.</h1>
      <p className="mt-3 text-base leading-7 text-stone-600">
        현재 이 사이트의 매물 열람이 제한되어 있습니다. 문의가 필요하시면
        대표번호 02-6425-8090으로 연락해 주세요.
      </p>
    </main>
  );
}

export function AccessRequestForm({ propertyNumber }: { propertyNumber: string }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (done) return <AccessPendingNotice />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    if (!trimmedName) return setError("성함을 입력해 주세요.");
    if (!PHONE_PATTERN.test(trimmedPhone)) {
      return setError("연락처는 숫자와 하이픈(-)만 사용해 정확히 입력해 주세요.");
    }
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/access/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          phone: trimmedPhone,
          property_number: propertyNumber,
        }),
      });
      if (!response.ok) throw new Error("failed");
      setDone(true);
    } catch {
      setError("접수 중 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.");
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center px-5 py-16">
      <h1 className="text-xl font-black leading-8">
        성함과 연락처를 적어주시면 매물 안내 및 사이트를 보실 수 있습니다.
      </h1>
      <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
        <label className="block text-sm font-bold">
          성함 <span className="text-red-600">*</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={40}
            autoComplete="name"
            required
            className="mt-1 w-full rounded-xl border border-stone-300 px-4 py-3 text-base font-normal"
          />
        </label>
        <label className="block text-sm font-bold">
          연락처 <span className="text-red-600">*</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value.replace(/[^0-9-]/g, ""))}
            inputMode="tel"
            maxLength={13}
            autoComplete="tel"
            placeholder="010-0000-0000"
            required
            className="mt-1 w-full rounded-xl border border-stone-300 px-4 py-3 text-base font-normal"
          />
        </label>
        {error ? <p role="alert" className="text-sm font-bold text-red-600">{error}</p> : null}
        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-brand-accent px-4 py-3 text-base font-black text-white disabled:opacity-60"
        >
          {submitting ? "접수 중..." : "접수하기"}
        </button>
      </form>
    </main>
  );
}
