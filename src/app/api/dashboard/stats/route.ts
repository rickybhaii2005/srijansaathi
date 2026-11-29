import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireMember } from "@/lib/auth";

export async function GET() {
  try {
    await connection();
    const session = await requireMember();
    const [assignments, submissions, ledger] = await Promise.all([
      session.supabase
        .from("task_assignments")
        .select("id,status")
        .eq("user_id", session.user.id),
      session.supabase
        .from("submissions")
        .select("id,status")
        .eq("user_id", session.user.id),
      session.supabase
        .from("points_ledger")
        .select("points")
        .eq("user_id", session.user.id),
    ]);

    if (assignments.error) throw assignments.error;
    if (submissions.error) throw submissions.error;
    if (ledger.error) throw ledger.error;

    const assignmentRows = assignments.data || [];
    const submissionRows = submissions.data || [];
    const points = (ledger.data || []).reduce(
      (total, row) => total + (row.points || 0),
      0,
    );
    const verified = assignmentRows.filter((row) => row.status === "verified").length;
    const pending = submissionRows.filter((row) =>
      ["submitted", "verifying", "pending_review"].includes(row.status),
    ).length;

    return NextResponse.json({
      data: {
        assigned: assignmentRows.length,
        verified,
        pending,
        points,
        completion_percentage:
          assignmentRows.length === 0
            ? 0
            : Math.round((verified / assignmentRows.length) * 100),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
