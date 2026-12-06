import { adStatusHandler } from "@/lib/cy-ad-status/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return adStatusHandler(request);
}
