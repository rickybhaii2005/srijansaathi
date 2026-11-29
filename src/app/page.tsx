import {
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-mark";

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#101b19] text-[#edf7f2]">
      <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_75%_20%,rgba(82,214,154,.18),transparent_25%),radial-gradient(circle_at_20%_80%,rgba(82,214,154,.08),transparent_28%)]" />
      <nav className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-6 md:px-10">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-14 w-44 sm:w-52" />
        </div>
        <div className="hidden items-center gap-8 text-sm text-[#b8cbc3] md:flex">
          <a className="transition-colors hover:text-white" href="#how-it-works">How it works</a>
          <Link className="transition-colors hover:text-white" href="/challenges">Challenges</Link>
          <Link className="transition-colors hover:text-white" href="/leaderboard">Leaderboard</Link>
          <Link href="/sign-in" className="rounded-lg border border-white/10 px-4 py-2 text-white transition-colors hover:bg-white/5">
            Sign in
          </Link>
        </div>
      </nav>

      <section className="relative mx-auto grid min-h-[590px] max-w-7xl items-center gap-12 px-6 py-16 md:grid-cols-[1.1fr_.9fr] md:px-10">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#52d69a]/20 bg-[#183d32]/70 px-3 py-1.5 text-xs font-medium text-[#52d69a]">
            <span className="size-1.5 rounded-full bg-[#52d69a] shadow-[0_0_12px_#52d69a]" />
            Cybersecurity learning community
          </div>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.05] tracking-[-0.04em] md:text-7xl">
            Learn. Practice.
            <span className="block text-[#52d69a]">Verify. Grow.</span>
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[#b8cbc3]">
            Build practical cybersecurity skills through real challenges, trusted verification,
            and a community that rewards measurable progress.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Link href="/sign-up" className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#52d69a] px-5 font-semibold text-[#101b19] transition-transform hover:-translate-y-0.5">
              Create an account <ArrowRight size={18} />
            </Link>
            <Link
              href="/challenges"
              className="inline-flex h-12 items-center justify-center rounded-lg border border-white/10 px-5 font-medium text-white transition-colors hover:bg-white/5"
            >
              Explore challenges
            </Link>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-md">
          <div className="absolute -inset-8 rounded-full bg-[#52d69a]/5 blur-3xl" />
          <div className="relative rounded-2xl border border-white/10 bg-[#142520]/95 p-5 shadow-2xl shadow-black/20 backdrop-blur">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.18em] text-[#82988f]">Weekly progress</p>
                <p className="mt-1 text-2xl font-semibold">Keep building</p>
              </div>
              <div className="grid size-11 place-items-center rounded-xl bg-[#183d32] text-[#52d69a]">
                <Crosshair size={21} />
              </div>
            </div>
            <div className="space-y-3">
              {[
                ["Web Application Basics", "TryHackMe", "Easy", 100],
                ["Linux Privilege Escalation", "Hack The Box", "Medium", 250],
                ["Authentication Attacks", "PortSwigger", "Medium", 200],
              ].map(([title, platform, difficulty, points]) => (
                <div key={String(title)} className="rounded-xl border border-white/[0.07] bg-[#101b19]/70 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium">{title}</p>
                      <p className="mt-1 text-xs text-[#82988f]">{platform}</p>
                    </div>
                    <span className="rounded-md bg-[#183d32] px-2 py-1 text-xs text-[#52d69a]">{difficulty}</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-[#82988f]">Reward</span>
                    <span className="flex items-center gap-1 font-semibold text-[#52d69a]">
                      <Trophy size={13} /> {points} pts
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="relative border-t border-white/[0.06] bg-[#0d1715]/60">
        <div className="mx-auto grid max-w-7xl gap-px px-6 md:grid-cols-3 md:px-10">
          {[
            ["01", "Choose a challenge", "Work through practical labs assigned by community admins."],
            ["02", "Share your achievement", "Submit the platform's completion link for administrator review."],
            ["03", "Earn verified points", "Approved completions add points to your leaderboard rank."],
          ].map(([number, title, copy]) => (
            <div key={number} className="border-b border-white/[0.06] py-8 md:border-b-0 md:border-r md:px-8 md:first:pl-0 md:last:border-r-0">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="mt-0.5 shrink-0 text-[#52d69a]" size={20} />
                <div>
                  <p className="text-xs text-[#52d69a]">{number}</p>
                  <h2 className="mt-2 font-semibold">{title}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#82988f]">{copy}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
