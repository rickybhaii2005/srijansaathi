import { Crown, Trophy } from "lucide-react";
import { requireMember } from "@/lib/auth";
import { createPublicClient } from "@/lib/supabase/server";

type LeaderboardRow = {
  rank: number | string;
  full_name: string | null;
  total_points: number | string;
  completed_challenges: number | string;
};

export default async function LeaderboardPage() {
  await requireMember();
  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("leaderboard_rows", { p_limit: 100 });
  if (error) throw error;
  const leaderboard = ((data || []) as LeaderboardRow[]).map((row) => ({
    rank: Number(row.rank),
    name: row.full_name || "Srijan member",
    points: Number(row.total_points),
    completed: Number(row.completed_challenges),
  }));
  return (
    <main>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm text-[#52d69a]">Verified points only</p><h1 className="mt-1 text-3xl font-semibold">Leaderboard</h1></div>
        <div className="rounded-lg border border-[#52d69a]/20 bg-[#183d32]/60 px-3 py-2 text-xs font-medium text-[#52d69a]">
          Lifetime verified points
        </div>
      </div>
      <div className="mt-8 rounded-2xl border border-white/[0.07] bg-[#142520]">
        {leaderboard.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-[#82988f]">
            No verified points have been recorded yet. Complete a challenge to
            appear here.
          </p>
        ) : leaderboard.map((member) => (
          <div key={member.rank} className={`grid grid-cols-[48px_1fr_auto] items-center gap-3 border-b border-white/[0.07] px-5 py-4 last:border-b-0 ${member.name === "You" ? "bg-[#52d69a]/[0.04]" : ""}`}>
            <div className={`grid size-9 place-items-center rounded-full text-sm ${member.rank <= 3 ? "bg-[#183d32] text-[#52d69a]" : "bg-white/[0.04] text-[#82988f]"}`}>{member.rank <= 3 ? <Crown size={16} /> : member.rank}</div>
            <div><p className="font-medium">{member.name}</p><p className="mt-1 text-xs text-[#82988f]">{member.completed} challenges completed</p></div>
            <div className="text-right"><p className="flex items-center justify-end gap-1.5 font-semibold text-[#52d69a]"><Trophy size={14} /> {member.points}</p><p className="mt-1 text-xs text-[#82988f]">points</p></div>
          </div>
        ))}
      </div>
    </main>
  );
}
