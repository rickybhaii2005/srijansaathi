import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { AuthError, requireMember } from "@/lib/auth";
import {
  LayoutDashboard,
  Crosshair,
  ClipboardCheck,
  Trophy,
  Award,
  UserRound,
  Settings,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-mark";

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/challenges", label: "Challenges", icon: Crosshair },
  { href: "/dashboard/submissions", label: "Submissions", icon: ClipboardCheck },
  { href: "/dashboard/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/dashboard/achievements", label: "Achievements", icon: Award },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  let session;
  try {
    session = await requireMember();
  } catch (error) {
    if (error instanceof AuthError) {
      redirect(
        error.code === "ACCOUNT_SUSPENDED"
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
      <aside className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#101b19] px-4 py-4 md:h-screen md:border-b-0 md:border-r md:px-3 md:py-5">
        <Link href="/" className="flex items-center gap-3 px-2">
          <BrandLogo className="h-11 w-36" />
        </Link>
        <nav className="mt-5 flex gap-1 overflow-x-auto md:grid md:gap-1">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#9eb1a9] transition-colors hover:bg-white/[0.04] hover:text-white"
            >
              <Icon size={17} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        {session.profile.role === "admin" ? (
          <Link href="/admin" className="mt-6 hidden items-center gap-3 rounded-lg border border-white/[0.07] px-3 py-2.5 text-sm text-[#9eb1a9] md:flex">
            <Settings size={17} />
            Admin workspace
          </Link>
        ) : null}
      </aside>
      <div className="min-w-0 px-5 py-8 md:px-8 lg:px-10">
        <div className="mb-6 flex items-center justify-end gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-medium">
              {session.profile.full_name || "Member"}
            </p>
            <p className="mt-0.5 text-xs text-[#82988f]">
              {session.profile.email}
            </p>
          </div>
          <Suspense fallback={<div className="size-11 rounded-full bg-white/10" />}>
            <UserButton
              appearance={{ elements: { avatarBox: "size-11" } }}
              userProfileProps={{ apiKeysProps: { hide: false } }}
            />
          </Suspense>
        </div>
        {children}
      </div>
    </div>
  );
}
