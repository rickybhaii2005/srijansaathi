import { requireAdmin } from "@/lib/auth";

export default async function AuditPage() {
  const session = await requireAdmin();
  const { data } = await session.supabase
    .from("audit_logs")
    .select("id,action,entity_type,entity_id,metadata,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const entries = data || [];
  return (
    <div>
      <p className="text-sm text-[#52d69a]">Security trail</p>
      <h1 className="mt-1 text-3xl font-semibold">Audit logs</h1>
      <div className="mt-8 rounded-2xl border border-white/[0.07]">
        {entries.map((entry) => (
          <div key={entry.id} className="grid gap-2 border-b border-white/[0.07] bg-[#142520] px-5 py-4 last:border-b-0 md:grid-cols-[180px_180px_1fr]">
            <p className="text-xs text-[#82988f]">{new Date(entry.created_at).toLocaleString()}</p>
            <p className="text-sm font-medium">{entry.action}</p>
            <p className="text-sm text-[#82988f]">{entry.entity_type} · {entry.entity_id || "system"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
