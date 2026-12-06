import "server-only";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "../supabase/admin";
import {
  createAdStatusHandler,
  type AdStatusRecord,
  type AdStatusRepository,
} from "./handler";

const supabaseAdStatusRepository: AdStatusRepository = {
  async findByExternalKey(externalKey) {
    const { data, error } = await createAdminClient()
      .from("ad_status")
      .select("*")
      .eq("external_key", externalKey)
      .maybeSingle();
    if (error) throw new Error(`ad_status 조회 실패: ${error.message}`);
    return (data as AdStatusRecord | null) ?? null;
  },
  async insert(values) {
    const { data, error } = await createAdminClient()
      .from("ad_status")
      .insert(values)
      .select("*")
      .single();
    if (error) throw new Error(`ad_status 추가 실패: ${error.message}`);
    return data as AdStatusRecord;
  },
  async update(id, patch) {
    const { data, error } = await createAdminClient()
      .from("ad_status")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(`ad_status 수정 실패: ${error.message}`);
    return data as AdStatusRecord;
  },
};

export const adStatusHandler = createAdStatusHandler({
  getSecret: () => process.env.CY_PROPERTY_API_SECRET,
  repository: supabaseAdStatusRepository,
  revalidate: () => revalidatePath("/admin/ad-status"),
});
