"use client";

import { CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { VerifyButton } from "./verify-button";

export function VerifyPortSwiggerButton({
  assignmentId,
  labName,
  status,
}: {
  assignmentId: string;
  labName: string;
  status: string;
}) {
  const router = useRouter();

  if (status === "verified") {
    return (
      <p
        role="status"
        className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#183d32] font-semibold text-[#52d69a]"
      >
        <CheckCircle2 size={17} /> Verified &amp; Solved
      </p>
    );
  }

  return (
    <section className="mt-5 rounded-xl border border-white/10 bg-[#101b19] p-4">
      <p className="text-sm font-medium">PortSwigger completion status</p>
      <p className="mt-2 text-xs leading-5 text-[#82988f]">
        In the extension, submit a screenshot for <span className="text-white">{labName}</span>.
        Reports remain pending until an administrator reviews them.
      </p>
      {status === "pending_review" ? (
        <p role="status" className="mt-2 text-xs text-[#dfb86f]">
          Evidence submitted; awaiting administrator review.
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => router.refresh()}
        className="mt-3 h-9 rounded-lg border border-white/10 px-3 text-xs text-white"
      >
        Refresh status
      </button>
      <details className="mt-4 border-t border-white/10 pt-3">
        <summary className="cursor-pointer text-xs text-[#9eb1a9]">
          Submit evidence manually instead
        </summary>
        <VerifyButton
          assignmentId={assignmentId}
          platform="portswigger"
          status={status}
        />
      </details>
    </section>
  );
}
