import Link from "next/link";
import { CalendarDays, ExternalLink, Trophy } from "lucide-react";
import { requireMember } from "@/lib/auth";

const statusOptions = [
  "not_started",
  "submitted",
  "verifying",
  "pending_review",
  "verified",
  "rejected",
  "failed",
] as const;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

function readableStatus(value: string) {
  return value.replaceAll("_", " ");
}

export default async function ChallengesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireMember();
  const { data: assignments, error } = await session.supabase
    .from("task_assignments")
    .select("id,status,completed_at,tasks(id,title,description,platform,difficulty,category,points,deadline,lab_url)")
    .eq("user_id", session.user.id)
    .order("assigned_at", { ascending: false });
  if (error) throw error;

  const challenges = (assignments || []).flatMap((assignment) => {
    const task = Array.isArray(assignment.tasks) ? assignment.tasks[0] : assignment.tasks;
    return task ? [{ ...task, assignmentId: assignment.id, assignmentStatus: assignment.status }] : [];
  });
  const params = await searchParams;
  const query = firstValue(params.q).trim().slice(0, 100).toLowerCase();
  const requestedPlatform = firstValue(params.platform);
  const requestedStatus = firstValue(params.status);
  const platformOptions = Array.from(
    new Set(challenges.map((challenge) => challenge.platform)),
  ).sort();
  const platform = platformOptions.includes(requestedPlatform)
    ? requestedPlatform
    : "";
  const status =
    statusOptions.find((option) => option === requestedStatus) || "";
  const filteredChallenges = challenges.filter((challenge) => {
    const matchesText =
      !query ||
      [challenge.title, challenge.description, challenge.category]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(query));
    const matchesPlatform = !platform || challenge.platform === platform;
    const matchesStatus = !status || challenge.assignmentStatus === status;
    return matchesText && matchesPlatform && matchesStatus;
  });

  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#52d69a]">Learning track</p>
          <h1 className="mt-1 text-3xl font-semibold">Assigned challenges</h1>
        </div>
        <p className="text-sm text-[#82988f]">
          {filteredChallenges.length} of {challenges.length} shown
        </p>
      </div>

      <form
        action="/dashboard/challenges"
        method="get"
        className="mt-6 grid gap-3 rounded-2xl border border-white/[0.07] bg-[#142520] p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_180px_auto_auto]"
      >
        <label className="text-xs text-[#9eb1a9]">
          Search challenges
          <input
            name="q"
            type="search"
            defaultValue={firstValue(params.q)}
            placeholder="Title, category, or description"
            className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white placeholder:text-[#65776f]"
          />
        </label>
        <label className="text-xs text-[#9eb1a9]">
          Platform
          <select
            name="platform"
            defaultValue={platform}
            className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white"
          >
            <option value="">All platforms</option>
            {platformOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-[#9eb1a9]">
          Status
          <select
            name="status"
            defaultValue={status}
            className="mt-1.5 h-10 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white"
          >
            <option value="">All statuses</option>
            {statusOptions.map((option) => (
              <option key={option} value={option}>
                {readableStatus(option)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="h-10 self-end rounded-lg bg-[#52d69a] px-4 text-sm font-semibold text-[#101b19] hover:bg-[#70e4ad]"
        >
          Apply filters
        </button>
        <Link
          href="/dashboard/challenges"
          className="flex h-10 items-center justify-center self-end rounded-lg border border-white/10 px-4 text-sm text-[#b8cbc3] hover:bg-white/5"
        >
          Reset
        </Link>
      </form>

      {challenges.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-[#142520] p-10 text-center">
          <p className="font-medium">No challenges assigned</p>
          <p className="mt-2 text-sm text-[#82988f]">Assignments from your administrator will appear here.</p>
        </div>
      ) : filteredChallenges.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-[#142520] p-10 text-center">
          <p className="font-medium">No matching challenges</p>
          <p className="mt-2 text-sm text-[#82988f]">Try changing or clearing the filters.</p>
        </div>
      ) : (
      <div className="mt-8 grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {filteredChallenges.map((challenge) => (
          <article key={challenge.id} className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#52d69a]">{challenge.platform}</span>
              <span className="rounded-md bg-[#183d32] px-2 py-1 text-xs">{challenge.difficulty}</span>
            </div>
            <p className="mt-3 text-xs capitalize text-[#82988f]">{readableStatus(challenge.assignmentStatus)}</p>
            <h2 className="mt-5 text-lg font-semibold">{challenge.title}</h2>
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#82988f]">{challenge.description}</p>
            <div className="mt-5 flex items-center justify-between text-xs text-[#82988f]">
              <span className="flex items-center gap-1.5"><CalendarDays size={14} /> {challenge.deadline}</span>
              <span className="flex items-center gap-1.5 text-[#52d69a]"><Trophy size={14} /> {challenge.points} pts</span>
            </div>
            <div className="mt-5 flex gap-2">
              <a href={challenge.lab_url} target="_blank" rel="noopener noreferrer" className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-white/10 text-sm">
                <ExternalLink size={15} /> Open lab
              </a>
              <Link href={`/dashboard/challenges/${challenge.id}`} className="grid h-10 flex-1 place-items-center rounded-lg bg-[#52d69a] text-sm font-semibold text-[#101b19]">
                View
              </Link>
            </div>
          </article>
        ))}
      </div>
      )}
    </main>
  );
}
