"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function MemberActions({
  memberId,
  status,
}: {
  memberId: string;
  status: "active" | "suspended";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function update(account_status: "active" | "suspended") {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account_status }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result?.error?.message || "The member status could not be updated.",
        );
      }

      router.refresh();
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "The member status could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={() => update(status === "active" ? "suspended" : "active")}
        className="w-fit text-sm text-[#82988f] hover:text-white disabled:opacity-60"
      >
        {busy ? "Saving..." : status === "active" ? "Suspend" : "Reactivate"}
      </button>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
