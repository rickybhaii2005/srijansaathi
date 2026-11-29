import { CheckCircle2, Clock3, ListTodo, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";

export default async function AdminOverviewPage() {
  const session = await requireAdmin();
  const [profiles, tasks, assignments, submissions, ledger] = await Promise.all([
    session.supabase.from("profiles").select("id,account_status"),
    session.supabase.from("tasks").select("id,status"),
    session.supabase.from("task_assignments").select("id,status"),
    session.supabase.from("submissions").select("id,status"),
    session.supabase.from("points_ledger").select("points"),
  ]);
  const stats = {
    members: profiles.data?.length || 0,
    active: profiles.data?.filter((row) => row.account_status === "active").length || 0,
    tasks: tasks.data?.length || 0,
    assigned: assignments.data?.length || 0,
    pending: submissions.data?.filter((row) => row.status === "pending_review").length || 0,
    verified: submissions.data?.filter((row) => row.status === "verified").length || 0,
    points: ledger.data?.reduce((total, row) => total + (row.points || 0), 0) || 0,
  };
  const cards = [
    ["Total members", String(stats.members), Users],
    ["Assigned tasks", String(stats.assigned), ListTodo],
    ["Pending reviews", String(stats.pending), Clock3],
    ["Verified completions", String(stats.verified), CheckCircle2],
  ] as const;
  return (
    <div>
      <p className="text-sm text-[#52d69a]">Platform overview</p><h1 className="mt-1 text-3xl font-semibold">Good morning, Admin</h1>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, value, Icon]) => <div key={label} className="rounded-2xl border border-white/[0.07] bg-[#142520] p-5"><div className="flex items-center justify-between"><p className="text-sm text-[#82988f]">{label}</p><Icon size={18} className="text-[#52d69a]" /></div><p className="mt-5 text-3xl font-semibold">{value}</p></div>)}</div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <section className="rounded-2xl border border-white/[0.07] bg-[#142520] p-6"><h2 className="font-semibold">Completion activity</h2><div className="mt-6 flex h-52 items-end gap-3">{[42,65,48,78,58,92,74,88,64,96,82,72].map((height,index)=><div key={index} className="flex-1 rounded-t-md bg-[#52d69a]/70" style={{height:`${height}%`}} />)}</div></section>
        <section className="rounded-2xl border border-white/[0.07] bg-[#142520] p-6"><h2 className="font-semibold">Platform activity</h2><div className="mt-6 space-y-5">{[["TryHackMe",68],["Hack The Box",54],["PortSwigger",38]].map(([name,value])=><div key={String(name)}><div className="mb-2 flex justify-between text-sm"><span>{name}</span><span className="text-[#82988f]">{value}</span></div><div className="h-2 rounded-full bg-white/[0.06]"><div className="h-2 rounded-full bg-[#52d69a]" style={{width:`${value}%`}} /></div></div>)}</div></section>
      </div>
    </div>
  );
}
