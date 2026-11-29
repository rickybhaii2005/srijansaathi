import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const assignSchema = z.object({
  user_ids: z.array(z.string().uuid()).max(500).optional(),
  all_members: z.boolean().default(false),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connection();
    const session = await requireAdmin();
    const { id } = await context.params;
    const body = assignSchema.parse(await request.json());
    if (!body.all_members && (!body.user_ids || body.user_ids.length === 0)) {
      throw new Error("At least one member or all_members=true is required");
    }

    const admin = createAdminClient();
    let userIds = body.user_ids || [];
    if (body.all_members) {
      const { data: members, error } = await admin
        .from("profiles")
        .select("id")
        .eq("role", "member")
        .eq("account_status", "active");
      if (error) throw error;
      userIds = (members || []).map((member) => member.id);
    }

    const rows = [...new Set(userIds)].map((user_id) => ({
      task_id: id,
      user_id,
      status: "not_started",
    }));
    const { data, error } = await admin
      .from("task_assignments")
      .upsert(rows, { onConflict: "task_id,user_id", ignoreDuplicates: true })
      .select();

    if (error) throw error;
    await admin.from("audit_logs").insert({
      actor_id: session.user.id,
      action: "task_assigned",
      entity_type: "task",
      entity_id: id,
      metadata: { assigned_count: rows.length, all_members: body.all_members },
    });

    return NextResponse.json({ data: data || [] }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
