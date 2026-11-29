import Link from "next/link";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/brand-mark";

type AuthShellProps = {
  children: React.ReactNode;
  mode: "sign-in" | "sign-up";
};

export function AuthShell({ children, mode }: AuthShellProps) {
  const isSignIn = mode === "sign-in";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#101b19] text-[#edf7f2]">
      <div className="pointer-events-none absolute -right-36 -top-40 size-[30rem] rounded-full bg-[#52d69a]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 -left-32 size-[28rem] rounded-full bg-[#52d69a]/[0.06] blur-3xl" />

      <header className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-6 md:px-10">
        <Link href="/" className="flex items-center gap-3">
          <BrandLogo className="h-12 w-40" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-[#9eb1a9] transition-colors hover:text-white"
        >
          <ArrowLeft size={15} />
          Back to home
        </Link>
      </header>

      <section className="relative mx-auto grid min-h-[calc(100vh-88px)] max-w-7xl items-center gap-10 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] lg:gap-16 lg:px-10">
        <div className="hidden max-w-xl lg:block">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#52d69a]/20 bg-[#183d32]/70 px-3 py-1.5 text-xs font-medium text-[#52d69a]">
            <span className="size-1.5 rounded-full bg-[#52d69a]" />
            Cybersecurity learning community
          </p>
          <h1 className="mt-7 text-5xl font-semibold leading-[1.08] tracking-tight">
            {isSignIn ? "Pick up where" : "Build skills that"}
            <span className="block text-[#52d69a]">
              {isSignIn ? "you left off." : "stand out."}
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-[#b8cbc3]">
            {isSignIn
              ? "Sign in to continue your labs, track verified progress, and see your place on the leaderboard."
              : "Create your account to take on practical labs, submit your work, and grow with the community."}
          </p>
          <ul className="mt-8 space-y-4 text-sm text-[#b8cbc3]">
            {[
              "Practice on real cybersecurity challenges",
              "Track verified achievements and progress",
              "Earn points as you complete your learning path",
            ].map((benefit) => (
              <li key={benefit} className="flex items-center gap-3">
                <CheckCircle2 size={17} className="shrink-0 text-[#52d69a]" />
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto w-full max-w-[460px]">{children}</div>
      </section>
    </main>
  );
}
