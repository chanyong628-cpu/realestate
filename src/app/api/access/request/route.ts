import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PHONE_PATTERN, submitAccessRequest } from "@/lib/analytics/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z
  .object({
    name: z.string().trim().min(1).max(40),
    phone: z.string().trim().regex(PHONE_PATTERN),
    property_number: z
      .string()
      .trim()
      .regex(/^CY-\d{4,10}$/)
      .optional(),
  })
  .strict();

function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.nextUrl.host) {
    return noStore({ error: "invalid_origin" }, 403);
  }
  try {
    const raw = await request.text();
    if (raw.length > 2048) return noStore({ error: "too_large" }, 413);
    const parsed = schema.safeParse(JSON.parse(raw) as unknown);
    if (!parsed.success) return noStore({ error: "invalid" }, 400);
    const status = await submitAccessRequest({
      propertyNumber: parsed.data.property_number ?? null,
      name: parsed.data.name,
      phone: parsed.data.phone,
    });
    return noStore({ status });
  } catch {
    return noStore({ error: "failed" }, 500);
  }
}
