"use server";

import { createClient } from "@/lib/supabase/server";
import { getRole } from "@/lib/supabase/auth";
import { revalidatePath } from "next/cache";

async function checkLeader() {
  const role = await getRole();
  if (role !== "core_team" && role !== "admin") {
    throw new Error("Unauthorized: Leader access required");
  }
}

/**
 * Approve a yellow form request.
 */
export async function approveYellowForm(id: string) {
  try {
    await checkLeader();
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("yellow_forms")
      .update({
        status: "approved",
        approved_by: user?.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/yellow-forms");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Reject a yellow form request.
 */
export async function rejectYellowForm(id: string) {
  try {
    await checkLeader();
    const supabase = createClient();

    const { error } = await supabase
      .from("yellow_forms")
      .update({
        status: "rejected",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/yellow-forms");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
