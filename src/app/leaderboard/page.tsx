import Link from "next/link";
import { ArrowLeft, Crown, Trophy } from "lucide-react";
import { connection } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";
import { BrandLogo } from "@/components/brand-mark";

type LeaderboardRow = {
  rank: number | string;
  full_name: string | null;
  total_points: number | string;
  completed_challenges: number | string;
};

export default async function PublicLeaderboardPage() {
  await connection();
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
    <main className="min-h-screen bg-[#101b19] px-6 py-8 text-[#edf7f2] md:px-10"><div className="mx-auto max-w-4xl"><Link href="/" className="flex items-center gap-3 text-sm text-[#82988f]"><ArrowLeft size={16}/><BrandLogo className="h-12 w-40" /></Link><h1 className="mt-10 text-4xl font-semibold">Community leaderboard</h1><p className="mt-2 text-sm text-[#82988f]">Rankings based exclusively on verified points.</p><div className="mt-8 rounded-2xl border border-white/[0.07] bg-[#142520]">{leaderboard.length === 0 ? <p className="p-8 text-center text-sm text-[#82988f]">No verified points yet. The leaderboard will update after the first completion.</p> : leaderboard.map((member)=><div key={member.rank} className="grid grid-cols-[48px_1fr_auto] items-center gap-3 border-b border-white/[0.07] px-5 py-4 last:border-b-0"><div className="grid size-9 place-items-center rounded-full bg-[#183d32] text-[#52d69a]">{member.rank<=3?<Crown size={16}/>:member.rank}</div><div><p className="font-medium">{member.name}</p><p className="mt-1 text-xs text-[#82988f]">{member.completed} completed</p></div><p className="flex items-center gap-1.5 font-semibold text-[#52d69a]"><Trophy size={14}/>{member.points}</p></div>)}</div></div>
    </main>
  );
}
