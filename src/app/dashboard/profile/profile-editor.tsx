"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PROFILE_INTERESTS } from "@/lib/profile-interests";

type ProfileValues = {
  firstName: string;
  lastName: string;
  username: string;
  bio: string;
  location: string;
  website: string;
  areasOfInterest: string[];
};

type TextProfileField = Exclude<keyof ProfileValues, "areasOfInterest">;

function getErrorMessage(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("error" in payload)) {
    return undefined;
  }

  const error = payload.error;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return undefined;
}

export function ProfileEditor({
  initialValues,
}: {
  initialValues: ProfileValues;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initialValues);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateField(field: TextProfileField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function toggleInterest(interest: string, checked: boolean) {
    setValues((current) => ({
      ...current,
      areasOfInterest: checked
        ? [...current.areasOfInterest, interest]
        : current.areasOfInterest.filter((item) => item !== interest),
    }));
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(
          getErrorMessage(payload) ||
            "Your profile could not be saved. Please try again.",
        );
      }

      setMessage("Your Clerk and SrijanSaathi profile details are updated.");
      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Your profile could not be saved. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-2 h-11 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 text-sm text-white placeholder:text-[#65776f]";

  return (
    <form onSubmit={saveProfile} className="mt-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-[#9eb1a9]">
          First name
          <input
            autoComplete="given-name"
            className={inputClass}
            maxLength={100}
            onChange={(event) => updateField("firstName", event.target.value)}
            required
            value={values.firstName}
          />
        </label>
        <label className="text-sm text-[#9eb1a9]">
          Last name
          <input
            autoComplete="family-name"
            className={inputClass}
            maxLength={100}
            onChange={(event) => updateField("lastName", event.target.value)}
            value={values.lastName}
          />
        </label>
        <label className="text-sm text-[#9eb1a9] sm:col-span-2">
          Username
          <input
            autoComplete="username"
            className={inputClass}
            maxLength={30}
            minLength={3}
            onChange={(event) => updateField("username", event.target.value)}
            pattern="[A-Za-z0-9._-]{3,30}"
            required
            value={values.username}
          />
          <span className="mt-2 block text-xs text-[#82988f]">
            3-30 letters, numbers, periods, underscores, or hyphens.
          </span>
        </label>
        <label className="text-sm text-[#9eb1a9] sm:col-span-2">
          About you
          <textarea
            className="mt-2 min-h-24 w-full rounded-lg border border-white/10 bg-[#101b19] px-3 py-2 text-sm text-white placeholder:text-[#65776f]"
            maxLength={500}
            onChange={(event) => updateField("bio", event.target.value)}
            value={values.bio}
          />
        </label>
        <label className="text-sm text-[#9eb1a9]">
          Location
          <input
            autoComplete="address-level2"
            className={inputClass}
            maxLength={100}
            onChange={(event) => updateField("location", event.target.value)}
            value={values.location}
          />
        </label>
        <label className="text-sm text-[#9eb1a9]">
          Website
          <input
            autoComplete="url"
            className={inputClass}
            maxLength={2048}
            onChange={(event) => updateField("website", event.target.value)}
            placeholder="https://example.com"
            type="url"
            value={values.website}
          />
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm text-[#9eb1a9]">Areas of interest</legend>
          <p className="mt-1 text-xs text-[#82988f]">
            Select all areas that interest you.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {PROFILE_INTERESTS.map((interest) => (
              <label
                key={interest}
                className="flex min-h-11 items-center gap-3 rounded-lg border border-white/10 bg-[#101b19] px-3 py-2 text-sm text-[#c5d3cd]"
              >
                <input
                  checked={values.areasOfInterest.includes(interest)}
                  className="size-4 accent-[#52d69a]"
                  onChange={(event) =>
                    toggleInterest(interest, event.target.checked)
                  }
                  type="checkbox"
                />
                {interest}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      {message ? (
        <p role="status" className="mt-4 text-sm text-[#8de8b9]">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-4 text-sm text-[#f0aaaa]">
          {error}
        </p>
      ) : null}
      <button
        className="mt-5 h-10 rounded-lg bg-[#52d69a] px-5 text-sm font-semibold text-[#101b19] hover:bg-[#70e4ad] disabled:cursor-not-allowed disabled:opacity-50"
        disabled={saving}
        type="submit"
      >
        {saving ? "Saving profile..." : "Save profile"}
      </button>
    </form>
  );
}
