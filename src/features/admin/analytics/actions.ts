"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getVisitorDetail, type VisitorDetail } from "@/lib/analytics/dashboard";
import { getAdminSession } from "@/lib/auth/session";
import {
  createAnalyticsClient,
  getAnalyticsSharedSecret,
} from "@/lib/supabase/analytics";

async function requireAdmin() {
  if (!(await getAdminSession())) redirect("/admin/login");
}

const statusSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["pending", "free", "blocked"]),
});

// 허용 / 차단 / 대기(해제) 상태 변경
export async function setAccessStatusAction(formData: FormData) {
  await requireAdmin();
  const parsed = statusSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
  });
  if (!parsed.success) return;
  const { error } = await createAnalyticsClient().rpc("set_access_status", {
    p_secret: getAnalyticsSharedSecret(),
    p_id: parsed.data.id,
    p_status: parsed.data.status,
  });
  if (error) console.error("Access status update failed:", { code: error.code });
  revalidatePath("/admin");
}

export async function getVisitorDetailAction(
  visitorKey: string,
): Promise<VisitorDetail | null> {
  await requireAdmin();
  if (!/^[0-9a-f]{64}$/.test(visitorKey)) return null;
  return getVisitorDetail(visitorKey, 90);
}
