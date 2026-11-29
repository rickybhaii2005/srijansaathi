import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const memberSchema = z.object({
  account_status: z.enum(["active", "suspended"]).optional(),
  role: z.enum(["member", "admin"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connection();
    const session = await requireAdmin();
    const { id } = await context.params;
    const body = memberSchema.parse(await request.json());
    if (id === session.user.id && body.role === "member") {
      return NextResponse.json(
        { error: { message: "You cannot remove your own administrator role" } },
        { status: 422 },
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("id,email,full_name,role,account_status")
      .single();

    if (error) throw error;
    await admin.from("audit_logs").insert({
      actor_id: session.user.id,
      action: "member_updated",
      entity_type: "profile",
      entity_id: id,
      metadata: body,
    });

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error);
  }
}
