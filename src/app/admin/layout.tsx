import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { AuthError, requireAdmin } from "@/lib/auth";
import { BarChart3, ClipboardCheck, Crosshair, History, Settings, Users } from "lucide-react";
import { BrandLogo } from "@/components/brand-mark";

const nav = [
  ["/admin", "Overview", BarChart3],
  ["/admin/tasks", "Tasks", Crosshair],
  ["/admin/submissions", "Review queue", ClipboardCheck],
  ["/admin/members", "Members", Users],
  ["/admin/audit", "Audit logs", History],
  ["/admin/settings", "Settings", Settings],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof AuthError) {
      redirect(
        error.code === "FORBIDDEN"
          ? "/dashboard"
          : error.code === "ACCOUNT_SUSPENDED"
            ? "/login?error=account_suspended"
            : error.code === "VERIFIED_EMAIL_REQUIRED"
              ? "/login?error=verified_email_required"
              : error.code === "CLERK_PROFILE_LINK_CONFLICT"
                ? "/login?error=profile_conflict"
              : "/login",
      );
    }
    throw error;
  }

  return (
    <div className="min-h-screen bg-[#101b19] text-[#edf7f2] md:grid md:grid-cols-[238px_1fr]">
      <aside className="border-b border-white/[0.07] bg-[#101b19] px-4 py-4 md:h-screen md:border-b-0 md:border-r md:px-3 md:py-5">
        <Link href="/" className="flex items-center gap-3 px-2"><div><BrandLogo className="h-11 w-36" /><p className="mt-1 text-[10px] text-[#52d69a]">ADMIN WORKSPACE</p></div></Link>
        <nav className="mt-6 flex gap-1 overflow-x-auto md:grid">{nav.map(([href, label, Icon]) => <Link key={href} href={href} className="flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#9eb1a9] hover:bg-white/[0.04] hover:text-white"><Icon size={17} /><span>{label}</span></Link>)}</nav>
        <Link href="/dashboard" className="mt-6 hidden rounded-lg border border-white/[0.07] px-3 py-2.5 text-sm text-[#9eb1a9] md:block">Member workspace</Link>
      </aside>
      <main className="min-w-0 px-5 py-8 md:px-8 lg:px-10">
        <div className="mb-6 flex justify-end">
          <Suspense fallback={<div className="size-8 rounded-full bg-white/10" />}>
            <UserButton userProfileProps={{ apiKeysProps: { hide: false } }} />
          </Suspense>
        </div>
        {children}
      </main>
    </div>
  );
}
