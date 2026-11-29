import { ArrowLeft, CheckCircle2, ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { VerifyButton } from "./verify-button";

export default async function ChallengeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireMember();
  const { data: assignment, error } = await session.supabase
    .from("task_assignments")
    .select("id,status,tasks(id,title,description,platform,difficulty,category,points,deadline,lab_url,external_lab_id)")
    .eq("task_id", id)
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error) throw error;
  if (!assignment) notFound();
  const task = Array.isArray(assignment.tasks) ? assignment.tasks[0] : assignment.tasks;
  if (!task) notFound();
  const challenge = {
    ...task,
    status: assignment.status,
    assignmentId: assignment.id,
  };

  return (
    <main>
      <Link href="/dashboard/challenges" className="flex items-center gap-2 text-sm text-[#82988f]">
        <ArrowLeft size={16} /> All challenges
      </Link>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="rounded-2xl border border-white/[0.07] bg-[#142520] p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#183d32] px-2.5 py-1 text-xs text-[#52d69a]">{challenge.platform}</span>
            <span className="rounded-md border border-white/10 px-2.5 py-1 text-xs">{challenge.difficulty}</span>
          </div>
          <h1 className="mt-5 text-3xl font-semibold">{challenge.title}</h1>
          <p className="mt-4 max-w-2xl leading-7 text-[#9eb1a9]">{challenge.description}</p>
          <h2 className="mt-8 font-semibold">Instructions</h2>
          <ol className="mt-4 space-y-3 text-sm text-[#9eb1a9]">
            {[
              "Complete the assigned lab on the external platform.",
              "Open that platform's shareable achievement or completion page and copy its link.",
              "Submit the link for administrator review. Points are added to the leaderboard after approval.",
            ].map((step, index) => (
              <li key={step} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#183d32] text-xs text-[#52d69a]">{index + 1}</span>{step}</li>
            ))}
          </ol>
        </section>
        <aside className="space-y-4">
          <div className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5">
            <p className="text-sm text-[#82988f]">Challenge status</p>
            <p className="mt-2 flex items-center gap-2 font-semibold"><CheckCircle2 size={18} className="text-[#52d69a]" /> {challenge.status}</p>
            <div className="mt-5 space-y-3 border-t border-white/[0.07] pt-4 text-sm">
              <p className="flex justify-between text-[#82988f]"><span>Reward on verification</span><span className="text-[#52d69a]">{challenge.points} pts</span></p>
              <p className="flex justify-between text-[#82988f]"><span>Deadline</span><span className="text-white">{challenge.deadline}</span></p>
            </div>
            {challenge.status === "verified" ? (
              <p className="mt-5 rounded-lg bg-[#183d32] p-3 text-center text-sm font-semibold text-[#52d69a]">
                Completion verified · {challenge.points} points awarded
              </p>
            ) : (
              <VerifyButton
                assignmentId={challenge.assignmentId}
                platform={challenge.platform}
                status={challenge.status}
              />
            )}
            <a href={challenge.lab_url} target="_blank" rel="noreferrer" className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-white/10 text-sm">
              <ExternalLink size={15} /> Open lab
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
