import { connection, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await connection();
    const session = await requireAdmin();
    const [profiles, tasks, assignments, submissions, ledger] = await Promise.all([
      session.supabase.from("profiles").select("id,account_status"),
      session.supabase.from("tasks").select("id,status"),
      session.supabase.from("task_assignments").select("id,status"),
      session.supabase.from("submissions").select("id,status"),
      session.supabase.from("points_ledger").select("points"),
    ]);

    for (const result of [profiles, tasks, assignments, submissions, ledger]) {
      if (result.error) throw result.error;
    }

    return NextResponse.json({
      data: {
        total_members: profiles.data?.length || 0,
        active_members:
          profiles.data?.filter((row) => row.account_status === "active").length || 0,
        total_tasks: tasks.data?.length || 0,
        published_tasks:
          tasks.data?.filter((row) => row.status === "published").length || 0,
        assigned_tasks: assignments.data?.length || 0,
        pending_reviews:
          submissions.data?.filter((row) => row.status === "pending_review").length || 0,
        verified_submissions:
          submissions.data?.filter((row) => row.status === "verified").length || 0,
        rejected_submissions:
          submissions.data?.filter((row) => row.status === "rejected").length || 0,
        total_points:
          ledger.data?.reduce((total, row) => total + (row.points || 0), 0) || 0,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
