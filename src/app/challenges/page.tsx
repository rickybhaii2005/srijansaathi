import Link from "next/link";
import { ArrowLeft, CalendarDays, Trophy } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/server";
import { BrandLogo } from "@/components/brand-mark";
export const dynamic = 'force-dynamic';
export default async function PublicChallengesPage() {
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("tasks")
    .select("id,title,description,platform,difficulty,points,deadline")
    .eq("status", "published")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const challenges = data || [];
  return (
    <main className="min-h-screen bg-[#101b19] px-6 py-8 text-[#edf7f2] md:px-10">
      <div className="mx-auto max-w-7xl">
        <Link href="/" className="flex items-center gap-3 text-sm text-[#82988f]"><ArrowLeft size={16}/><BrandLogo className="h-12 w-40" /></Link>
        <p className="mt-10 text-sm text-[#52d69a]">Community track</p><h1 className="mt-1 text-4xl font-semibold">Explore challenges</h1>
        <p className="mt-2 text-sm text-[#82988f]">Sign in to open assigned challenges. Points are added to the leaderboard after completion is verified.</p>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">{challenges.map((challenge)=><article key={challenge.id} className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5"><div className="flex justify-between"><span className="text-xs text-[#52d69a]">{challenge.platform}</span><span className="rounded-md bg-[#183d32] px-2 py-1 text-xs">{challenge.difficulty}</span></div><h2 className="mt-5 text-lg font-semibold">{challenge.title}</h2><p className="mt-2 text-sm leading-6 text-[#82988f]">{challenge.description}</p><div className="mt-5 flex justify-between text-xs text-[#82988f]"><span className="flex items-center gap-1.5"><CalendarDays size={14}/>{challenge.deadline}</span><span className="flex items-center gap-1.5 text-[#52d69a]"><Trophy size={14}/>{challenge.points} pts</span></div><Link href="/sign-in" className="mt-5 grid h-10 place-items-center rounded-lg bg-[#52d69a] text-sm font-semibold text-[#101b19]">Sign in to solve</Link></article>)}</div>
      </div>
    </main>
  );
}
