import Link from "next/link";
import { Search, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { MemberActions } from "./member-actions";

export default async function AdminMembersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireAdmin();
  const params = await searchParams;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const query = rawQuery?.trim().slice(0, 100) || "";
  const { data, error } = await session.supabase
    .from("profiles")
    .select("id,full_name,email,role,account_status")
    .order("created_at", { ascending: false });

  if (error) throw error;

  const normalizedQuery = query.toLowerCase();
  const members = (data || []).filter(
    (member) =>
      !normalizedQuery ||
      [member.full_name, member.email, member.role, member.account_status]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(normalizedQuery)),
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#52d69a]">Community</p>
          <h1 className="mt-1 text-3xl font-semibold">Members</h1>
          <p className="mt-2 text-sm text-[#82988f]">
            {members.length} {members.length === 1 ? "member" : "members"}
            {query ? ` matching "${query}"` : ""}
          </p>
        </div>
        <form
          action="/admin/members"
          method="get"
          role="search"
          className="flex w-full max-w-md gap-2"
        >
          <label className="sr-only" htmlFor="member-search">
            Search members
          </label>
          <input
            id="member-search"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Search name, email, role, or status"
            className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#142520] px-3 text-sm text-white placeholder:text-[#65776f]"
          />
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-sm hover:bg-white/5"
          >
            <Search size={16} /> Search
          </button>
          {query ? (
            <Link
              href="/admin/members"
              className="inline-flex h-10 items-center rounded-lg px-2 text-sm text-[#9eb1a9] hover:text-white"
            >
              Clear
            </Link>
          ) : null}
        </form>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.07]">
        {members.length === 0 ? (
          <p className="bg-[#142520] px-5 py-10 text-center text-sm text-[#82988f]">
            No members match this search.
          </p>
        ) : (
          members.map((member) => (
            <div
              key={member.id}
              className="grid gap-3 border-b border-white/[0.07] bg-[#142520] px-5 py-4 last:border-b-0 md:grid-cols-[1fr_220px_100px_140px] md:items-center"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-9 place-items-center rounded-full bg-[#183d32] text-[#52d69a]">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <p className="font-medium">{member.full_name || "Member"}</p>
                  <p className="mt-1 text-xs text-[#82988f]">{member.email}</p>
                </div>
              </div>
              <p className="text-sm capitalize text-[#82988f]">{member.role}</p>
              <p
                className={`text-xs capitalize ${member.account_status === "active" ? "text-[#52d69a]" : "text-[#df8c8c]"}`}
              >
                {member.account_status}
              </p>
              <MemberActions
                memberId={member.id}
                status={member.account_status}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
