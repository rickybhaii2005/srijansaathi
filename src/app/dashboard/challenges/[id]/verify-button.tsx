"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function VerifyButton({
  assignmentId,
  platform,
  status,
}: {
  assignmentId: string;
  platform: string;
  status: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [achievementUrl, setAchievementUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit() {
    if (!achievementUrl.trim()) {
      setMessage("Paste the shareable achievement or completion link.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignment_id: assignmentId,
          verification_method: "manual",
          evidence_url: achievementUrl.trim(),
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error?.message || "Submission failed");
      }

      setMessage(
        "Link submitted. Points will be awarded after an administrator verifies your completion.",
      );
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {status === "pending_review" ? (
        <p className="mt-5 text-center text-xs text-[#dfb86f]">
          Achievement link awaiting administrator review
        </p>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="mt-5 flex h-11 w-full items-center justify-center rounded-lg bg-[#52d69a] font-semibold text-[#101b19]"
      >
        {status === "pending_review" ? "Update achievement link" : "Verify completion"}
      </button>
      {open ? (
        <div className="mt-3 rounded-xl border border-white/10 bg-[#101b19] p-4">
          <label className="block text-xs text-[#9eb1a9]">
            {platform} achievement or completion link
            <input
              type="url"
              required
              value={achievementUrl}
              onChange={(event) => setAchievementUrl(event.target.value)}
              placeholder="https://..."
              className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#142520] px-3 text-sm text-white placeholder:text-[#65776f]"
            />
          </label>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="mt-3 h-10 w-full rounded-lg bg-[#52d69a] text-sm font-semibold text-[#101b19] disabled:opacity-50"
          >
            {busy ? "Submitting..." : "Submit link for verification"}
          </button>
          {message ? (
            <p role="status" className="mt-3 text-xs leading-5 text-[#b8cbc3]">
              {message}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
