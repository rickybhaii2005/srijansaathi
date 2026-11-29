import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, rateLimit } from "@/lib/api";
import { requireAdmin, requireMember } from "@/lib/auth";
import { LabLinkError, parseLabLink } from "@/lib/lab-link";

const taskSchema = z.object({
  lab_url: z.string().url().max(2048),
  title: z.string().trim().min(3).max(200).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard", "Insane"]).default("Easy"),
  category: z.string().trim().min(1).max(100).optional(),
  points: z.number().int().min(0).max(100000).default(100),
  deadline: z.string().datetime().nullable().optional(),
});

export async function GET() {
  try {
    await connection();
    const session = await requireMember();
    const { data, error } = await session.supabase
      .from("tasks")
      .select("*, task_assignments(id,user_id,status,completed_at)")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json({ data: data || [] });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await connection();
    const session = await requireAdmin();
    if (!rateLimit(`task-create:${session.user.id}`, 20)) {
      return jsonError("Too many requests", 429);
    }

    const body = taskSchema.parse(await request.json());
    const parsedLink = parseLabLink(body.lab_url);
    const { data, error } = await session.supabase.rpc("create_task_and_assign", {
      p_task: {
        title: body.title || parsedLink.title,
        description: body.description || `Complete this assigned lab on ${parsedLink.platform}.`,
        platform: parsedLink.platform,
        external_lab_id: parsedLink.externalLabId,
        lab_url: body.lab_url,
        difficulty: body.difficulty,
        category: body.category || "General",
        points: body.points,
        deadline: body.deadline || null,
        status: "published",
      },
    });

    if (error) throw error;
    const result = Array.isArray(data) ? data[0] : data;
    if (!result) {
      throw new Error("Task creation did not return an assignment result");
    }

    return NextResponse.json(
      {
        data: {
          task_id: result.task_id,
          assignments_created: result.assignments_created,
          platform: parsedLink.platform,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof LabLinkError) {
      return jsonError(error.message, 422);
    }
    return handleApiError(error);
  }
}
