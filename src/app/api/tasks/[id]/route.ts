import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const taskUpdateSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  platform: z.enum(["tryhackme", "hackthebox", "portswigger"]).optional(),
  external_lab_id: z.string().trim().min(1).max(200).optional(),
  lab_url: z.string().url().max(2048).optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard", "Insane"]).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  points: z.number().int().min(0).max(100000).optional(),
  deadline: z.string().datetime().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connection();
    const session = await requireAdmin();
    const { id } = await context.params;
    const body = taskUpdateSchema.parse(await request.json());
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("tasks")
      .update({ ...body, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    await admin.from("audit_logs").insert({
      actor_id: session.user.id,
      action: "task_updated",
      entity_type: "task",
      entity_id: id,
      metadata: body,
    });

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connection();
    const session = await requireAdmin();
    const { id } = await context.params;
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("tasks")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    await admin.from("audit_logs").insert({
      actor_id: session.user.id,
      action: "task_archived",
      entity_type: "task",
      entity_id: id,
      metadata: {},
    });

    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error);
  }
}
