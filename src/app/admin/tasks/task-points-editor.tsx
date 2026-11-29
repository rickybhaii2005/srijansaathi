"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function TaskPointsEditor({
  taskId,
  taskTitle,
  points,
}: {
  taskId: string;
  taskTitle: string;
  points: number;
}) {
  const router = useRouter();
  const [value, setValue] = useState(String(points));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    const reward = Number(value);
    if (!Number.isInteger(reward) || reward < 0 || reward > 100000) {
      setError("Enter a whole number from 0 to 100,000.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points: reward }),
      });
      const body = await response.json();

      if (!response.ok) {
        setError(body.error?.message || "Reward points could not be updated.");
        return;
      }

      setMessage("Reward saved. Previously awarded points are unchanged.");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`points-${taskId}`}>
        Reward points for {taskTitle}
      </label>
      <input
        id={`points-${taskId}`}
        type="number"
        min={0}
        max={100000}
        step={1}
        required
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setMessage("");
          setError("");
        }}
        className="h-9 w-24 rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white"
      />
      <button
        type="submit"
        disabled={busy}
        className="h-9 rounded-lg border border-white/10 px-3 text-xs font-medium text-[#52d69a] disabled:opacity-50"
      >
        {busy ? "Saving..." : "Save points"}
      </button>
      {message ? (
        <p role="status" className="w-full text-xs text-[#52d69a]">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="w-full text-xs text-[#df8c8c]">
          {error}
        </p>
      ) : null}
    </form>
  );
}
