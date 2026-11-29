"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ReviewActions({
  submissionId,
  hasEvidence,
}: {
  submissionId: string;
  hasEvidence: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  async function review(decision: "approved" | "rejected") {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/submissions/${submissionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          review_notes: notes,
        }),
      });
      const body = await response.json();
      if (response.ok) {
        router.refresh();
      } else {
        setError(body.error?.message || "Review could not be saved.");
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder="Review notes"
        className="h-9 w-36 rounded-lg border border-white/10 bg-[#101b19] px-3 text-xs"
      />
      <button
        type="button"
        disabled={busy || !hasEvidence}
        onClick={() => review("approved")}
        className="h-9 rounded-lg bg-[#52d69a] px-3 text-xs font-semibold text-[#101b19]"
      >
        Approve
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => review("rejected")}
        className="h-9 rounded-lg border border-[#df8c8c]/40 px-3 text-xs text-[#df8c8c]"
      >
        Reject
      </button>
      {!hasEvidence ? (
        <p className="w-full text-xs text-[#dfb86f]">
          Evidence is required before this submission can be approved.
        </p>
      ) : null}
      {error ? <p role="alert" className="w-full text-xs text-[#df8c8c]">{error}</p> : null}
    </div>
  );
}
