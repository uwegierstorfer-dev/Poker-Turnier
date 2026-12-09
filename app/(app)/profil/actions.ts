"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

export type FormState = { error?: string; success?: string };

const profileInput = z.object({
  first_name: z.string().trim().max(60),
  last_name: z.string().trim().max(60),
  nickname: z.string().trim().min(1).max(60),
  phone: z.string().trim().max(30).regex(/^[+0-9 ()/-]*$/),
});

export async function updateOwnProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireMember();
  const t = await getDictionary();
  const parsed = profileInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path[0];
    return { error: path === "nickname" ? t.auth.errors.nickname : path === "phone" ? t.auth.errors.phone : t.auth.errors.tooLong };
  }
  const d = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({ first_name: d.first_name || null, last_name: d.last_name || null, nickname: d.nickname, phone: d.phone || null })
    .eq("id", user.id);
  if (error) return { error: t.common.error };
  revalidatePath("/", "layout");
  return { success: t.common.saved };
}
