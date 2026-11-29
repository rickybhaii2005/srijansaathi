import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, rateLimit } from "@/lib/api";
import { requireMember } from "@/lib/auth";

const submissionSchema = z.object({
  assignment_id: z.string().uuid(),
  verification_method: z.literal("manual"),
  evidence_path: z.string().trim().max(500).nullable().optional(),
  evidence_url: z.string().trim().url().max(2048).nullable().optional(),
});

function isSupportedAchievementUrl(value: string, platform: string) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  const domains: Record<string, string> = {
    tryhackme: "tryhackme.com",
    hackthebox: "hackthebox.com",
    portswigger: "portswigger.net",
  };
  const domain = domains[platform];
  return Boolean(
    domain &&
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      (url.hostname.toLowerCase() === domain ||
        url.hostname.toLowerCase().endsWith(`.${domain}`)) &&
      url.pathname.length > 1,
  );
}

export async function GET() {
  try {
    await connection();
    const session = await requireMember();
    const { data, error } = await session.supabase
      .from("submissions")
      .select("*, tasks(title,platform,points), task_assignments(status)")
      .eq("user_id", session.user.id)
      .order("submitted_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json({ data: data || [] });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await connection();
    const session = await requireMember();
    if (!rateLimit(`submission:${session.user.id}`, 10)) {
      return jsonError("Too many requests", 429);
    }

    const body = submissionSchema.parse(await request.json());
    if (!body.evidence_path && !body.evidence_url) {
      return jsonError("A share link or uploaded evidence is required.", 422);
    }
    if (body.evidence_path && body.evidence_url) {
      return jsonError("Submit either a share link or an evidence file, not both.", 422);
    }

    const { data: assignment, error: assignmentError } = await session.supabase
      .from("task_assignments")
      .select("id,tasks(platform)")
      .eq("id", body.assignment_id)
      .eq("user_id", session.user.id)
      .maybeSingle();
    if (assignmentError) throw assignmentError;
    const task = Array.isArray(assignment?.tasks)
      ? assignment.tasks[0]
      : assignment?.tasks;
    if (!task) return jsonError("Assignment not found", 404);

    if (body.evidence_url) {
      if (!isSupportedAchievementUrl(body.evidence_url, task.platform)) {
        return jsonError(
          "Use an HTTPS achievement or completion link from the assigned platform.",
          422,
        );
      }

      const { data: submissionId, error: submissionError } =
        await session.supabase.rpc("submit_challenge_link", {
          p_assignment_id: body.assignment_id,
          p_evidence_url: body.evidence_url,
        });
      if (submissionError) throw submissionError;

      return NextResponse.json(
        {
          data: {
            submission_id: submissionId,
            status: "pending_review",
          },
        },
        { status: 201 },
      );
    }

    const { data, error } = await session.supabase.rpc("submit_challenge", {
      p_assignment_id: body.assignment_id,
      p_method: "manual",
      p_evidence_path: body.evidence_path || null,
    });

    if (error) throw error;
    return NextResponse.json(
      {
        data: {
          submission_id: data,
          status: "pending_review",
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
