import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Crosshair,
  Trophy,
} from "lucide-react";
import { requireMember } from "@/lib/auth";

export default async function DashboardPage() {
  const session = await requireMember();
  const { supabase, user, profile } = session;

  const [assignments, submissions, ledger] = await Promise.all([
    supabase
      .from("task_assignments")
      .select("id,status,tasks(id,title,platform,difficulty,points)")
      .eq("user_id", user.id)
      .order("assigned_at", { ascending: false }),
    supabase
      .from("submissions")
      .select("id,status")
      .eq("user_id", user.id),
    supabase
      .from("points_ledger")
      .select("points")
      .eq("user_id", user.id),
  ]);

  if (assignments.error) throw assignments.error;
  if (submissions.error) throw submissions.error;
  if (ledger.error) throw ledger.error;

  const assignmentRows = assignments.data || [];
  const verifiedCount = assignmentRows.filter(
    (row) => row.status === "verified",
  ).length;
  const pendingCount = (submissions.data || []).filter((row) =>
    ["submitted", "verifying", "pending_review"].includes(row.status),
  ).length;
  const pointCount = (ledger.data || []).reduce(
    (total, row) => total + (row.points || 0),
    0,
  );
  const completionPercentage =
    assignmentRows.length === 0
      ? 0
      : Math.round((verifiedCount / assignmentRows.length) * 100);
  const assignedChallenges = assignmentRows.slice(0, 4).flatMap((assignment) => {
    const task = Array.isArray(assignment.tasks)
      ? assignment.tasks[0]
      : assignment.tasks;
    return task ? [{ ...task, status: assignment.status }] : [];
  });

  return (
    <main className="space-y-7">
      <section className="relative overflow-hidden rounded-3xl border border-[#52d69a]/15 bg-gradient-to-br from-[#183d32] to-[#142520] p-6 md:p-8">
        <div className="pointer-events-none absolute -right-12 -top-20 size-64 rounded-full bg-[#52d69a]/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-medium text-[#52d69a]">Member workspace</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
              Welcome, {profile.full_name || "SrijanSaathi member"}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#b8cbc3]">
              Keep your learning moving with assigned labs, verified progress,
              and points earned for completed work.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/challenges"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#52d69a] px-4 text-sm font-semibold text-[#101b19] transition-colors hover:bg-[#70e4ad]"
            >
              View challenges <ArrowRight size={16} />
            </Link>
            <Link
              href="/dashboard/leaderboard"
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/15 px-4 text-sm font-medium text-white transition-colors hover:bg-white/5"
            >
              Leaderboard <Trophy size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section
        aria-label="Learning statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {[
          { label: "Assigned", value: assignmentRows.length, icon: Crosshair },
          { label: "Verified", value: verifiedCount, icon: CheckCircle2 },
          { label: "Awaiting review", value: pendingCount, icon: Clock3 },
          { label: "Points earned", value: pointCount, icon: Trophy },
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-[#9eb1a9]">{label}</p>
              <span className="grid size-9 place-items-center rounded-lg bg-[#183d32] text-[#52d69a]">
                <Icon size={17} />
              </span>
            </div>
            <p className="mt-4 text-3xl font-semibold tracking-tight">{value}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5 md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-[#9eb1a9]">Overall completion</p>
            <p className="mt-1 text-2xl font-semibold">{completionPercentage}%</p>
          </div>
          <p className="text-sm text-[#52d69a]">
            {verifiedCount} of {assignmentRows.length} challenges verified
          </p>
        </div>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-white/[0.06]"
          role="progressbar"
          aria-label="Overall challenge completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={completionPercentage}
        >
          <div
            className="h-full rounded-full bg-[#52d69a] transition-[width]"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-[#52d69a]">Pick up where you left off</p>
            <h2 className="mt-1 text-xl font-semibold">Assigned challenges</h2>
          </div>
          <Link
            href="/dashboard/challenges"
            className="text-sm text-[#9eb1a9] transition-colors hover:text-white"
          >
            View all
          </Link>
        </div>

        {assignedChallenges.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-[#142520] p-8">
            <p className="font-medium">No challenges assigned yet</p>
            <p className="mt-2 text-sm leading-6 text-[#82988f]">
              Assigned challenges appear here. Complete a challenge on its
              platform, then submit its achievement link for review.
            </p>
            <Link
              href="/dashboard/challenges"
              className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#52d69a] hover:text-[#70e4ad]"
            >
              View assigned challenges <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {assignedChallenges.map((challenge) => (
              <article
                key={challenge.id}
                className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#52d69a]">
                      {challenge.platform}
                    </p>
                    <h3 className="mt-2 font-semibold">{challenge.title}</h3>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#183d32] px-2 py-1 text-xs capitalize text-[#52d69a]">
                    {challenge.status.replaceAll("_", " ")}
                  </span>
                </div>
                <div className="mt-5 flex items-center justify-between gap-3">
                  <p className="text-sm text-[#82988f]">
                    {challenge.difficulty} / {challenge.points} points
                  </p>
                  <Link
                    href={`/dashboard/challenges/${challenge.id}`}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 px-3 text-sm transition-colors hover:bg-white/5"
                  >
                    Open challenge <ArrowRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
