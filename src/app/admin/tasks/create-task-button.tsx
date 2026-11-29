"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { parseLabLink } from "@/lib/lab-link";

export function CreateTaskButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [labUrl, setLabUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [titleEdited, setTitleEdited] = useState(false);
  const [descriptionEdited, setDescriptionEdited] = useState(false);
  const [metadataBusy, setMetadataBusy] = useState(false);
  const [metadataNotice, setMetadataNotice] = useState("");
  const [metadataError, setMetadataError] = useState("");
  const [success, setSuccess] = useState("");

  let detectedSite = "";
  if (labUrl.trim()) {
    try {
      detectedSite = parseLabLink(labUrl).platform;
    } catch {
      detectedSite = "";
    }
  }

  async function previewMetadata() {
    if (!labUrl.trim()) return;

    setMetadataBusy(true);
    setMetadataNotice("");
    setMetadataError("");
    try {
      const response = await fetch("/api/tasks/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lab_url: labUrl.trim() }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error?.message || "Could not read this lab link.");
      }

      if (!titleEdited && typeof body.data?.title === "string") {
        setTitle(body.data.title);
      }
      if (!descriptionEdited && typeof body.data?.description === "string") {
        setDescription(body.data.description);
      }
      setMetadataNotice(
        body.data?.source === "provider_page"
          ? "Loaded public page details. Review them before publishing."
          : "Public page details were unavailable; the title and description are based on the link.",
      );
    } catch (previewError) {
      setMetadataError(
        previewError instanceof Error
          ? previewError.message
          : "Could not read this lab link.",
      );
    } finally {
      setMetadataBusy(false);
    }
  }

  async function create(formData: FormData) {
    setBusy(true);
    setError("");
    try {
      const deadline = String(formData.get("deadline") || "");
      const title = String(formData.get("title") || "").trim();
      const description = String(formData.get("description") || "").trim();
      const category = String(formData.get("category") || "").trim();
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lab_url: String(formData.get("lab_url")),
          ...(title ? { title } : {}),
          ...(description ? { description } : {}),
          ...(category ? { category } : {}),
          difficulty: String(formData.get("difficulty")),
          points: Number(formData.get("points")),
          deadline: deadline ? new Date(deadline).toISOString() : null,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.error?.message || "Task creation failed");
        return;
      }
      setSuccess(
        `Created and assigned to ${body.data.assignments_created} active members.`,
      );
      setOpen(false);
      setLabUrl("");
      setTitle("");
      setDescription("");
      setTitleEdited(false);
      setDescriptionEdited(false);
      setMetadataNotice("");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex h-10 items-center gap-2 rounded-lg bg-[#52d69a] px-4 text-sm font-semibold text-[#101b19]">
        + Add challenge
      </button>
      {success ? <p role="status" className="mt-2 text-xs text-[#52d69a]">{success}</p> : null}
      {open ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form action={create} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/10 bg-[#142520] p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Add a challenge</h2>
              <button type="button" onClick={() => setOpen(false)} className="text-[#82988f]">Close</button>
            </div>
            <label className="mt-5 block text-xs text-[#82988f]">
              Lab link
              <input
                name="lab_url"
                type="url"
                required
                value={labUrl}
                onBlur={previewMetadata}
                onChange={(event) => {
                  setLabUrl(event.target.value);
                  setMetadataNotice("");
                  setMetadataError("");
                  if (!titleEdited) setTitle("");
                  if (!descriptionEdited) setDescription("");
                }}
                placeholder="Paste a TryHackMe, HTB, or PortSwigger lab URL"
                className="mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white"
              />
            </label>
            <p className="mt-2 text-xs text-[#82988f]">
              {detectedSite
                ? `Detected ${detectedSite}. This will be assigned to all active members.`
                : "We detect the supported platform from the link and assign it to all active members."}
            </p>
            {metadataBusy ? (
              <p role="status" className="mt-2 text-xs text-[#82988f]">
                Reading public challenge details...
              </p>
            ) : null}
            {metadataNotice ? (
              <p role="status" className="mt-2 text-xs text-[#8de8b9]">
                {metadataNotice}
              </p>
            ) : null}
            {metadataError ? (
              <p role="alert" className="mt-2 text-xs text-[#f0aaaa]">
                {metadataError}
              </p>
            ) : null}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs text-[#82988f] sm:col-span-2">
                Title
                <input
                  name="title"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    setTitleEdited(true);
                  }}
                  placeholder="Fetched from the public page when available"
                  className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white"
                />
              </label>
              {[
                ["category", "Category", "text"],
                ["points", "Reward points", "number"],
              ].map(([name, label, type]) => (
                <label key={name} className="text-xs text-[#82988f]">
                  {name === "category" ? `${label} (optional)` : label}
                  <input name={name} type={type} required={name === "points"} defaultValue={name === "points" ? 100 : undefined} min={name === "points" ? 0 : undefined} max={name === "points" ? 100000 : undefined} step={name === "points" ? 1 : undefined} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white" />
                </label>
              ))}
              <label className="text-xs text-[#82988f]">
                Difficulty
                <select name="difficulty" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm">
                  <option>Easy</option><option>Medium</option><option>Hard</option><option>Insane</option>
                </select>
              </label>
              <label className="text-xs text-[#82988f]">
                Deadline
                <input name="deadline" type="datetime-local" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white" />
              </label>
            </div>
            <label className="mt-4 block text-xs text-[#82988f]">
              Description / instructions
              <textarea
                name="description"
                minLength={10}
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setDescriptionEdited(true);
                }}
                className="mt-2 min-h-24 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 py-2 text-sm text-white"
              />
            </label>
            <p className="mt-3 text-xs text-[#82988f]">
              Public page title and description are fetched when available.
              Set the reward points yourself; points reach the leaderboard only
              after completion is verified.
            </p>
            {error ? <p className="mt-3 text-xs text-[#df8c8c]">{error}</p> : null}
            <button disabled={busy || metadataBusy} className="mt-5 h-10 w-full rounded-lg bg-[#52d69a] text-sm font-semibold text-[#101b19] disabled:opacity-50">
              {busy ? "Adding..." : metadataBusy ? "Loading details..." : "Add and assign challenge"}
            </button>
          </form>
        </div>
      ) : null}
    </>
  );
}
