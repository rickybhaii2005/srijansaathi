import { Award, LockKeyhole } from "lucide-react";
import { requireMember } from "@/lib/auth";

export default async function AchievementsPage() {
  const session = await requireMember();
  const [badges, earned] = await Promise.all([
    session.supabase.from("badges").select("id,name,description"),
    session.supabase
      .from("user_badges")
      .select("badge_id")
      .eq("user_id", session.user.id),
  ]);
  const earnedIds = new Set((earned.data || []).map((row) => row.badge_id));
  if (badges.error) throw badges.error;
  if (earned.error) throw earned.error;
  const achievements = (badges.data || []).map((badge) => ({
    title: badge.name,
    detail: badge.description,
    earned: earnedIds.has(badge.id),
  }));
  return (
    <main>
      <h1 className="text-3xl font-semibold">Achievements</h1>
      <p className="mt-2 text-sm text-[#82988f]">Badges earned through verified progress.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {achievements.map((achievement) => (
          <div key={achievement.title} className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5 text-center">
            <div className={`mx-auto grid size-14 place-items-center rounded-2xl ${achievement.earned ? "bg-[#183d32] text-[#52d69a]" : "bg-white/[0.04] text-[#687d74]"}`}>
              {achievement.earned ? <Award size={26} /> : <LockKeyhole size={22} />}
            </div>
            <h2 className="mt-4 font-semibold">{achievement.title}</h2>
            <p className="mt-2 text-xs leading-5 text-[#82988f]">{achievement.detail}</p>
            <p className={`mt-4 text-xs ${achievement.earned ? "text-[#52d69a]" : "text-[#687d74]"}`}>{achievement.earned ? "Earned" : "Locked"}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
