import "server-only";

import { z } from "zod";
import type { VerificationAdapter } from "../types";

const usersResponseSchema = z.object({
  status: z.string(),
  data: z
    .object({
      users: z.array(
        z.object({
          userId: z.string(),
          username: z.string(),
          email: z.string(),
        }),
      ),
    })
    .optional(),
});

const progressResponseSchema = z.object({
  status: z.string(),
  data: z
    .object({
      progress: z
        .object({
          completed: z.boolean().nullable().optional(),
          completedAt: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
      privacy: z
        .object({
          individualDataVisible: z.boolean().optional(),
        })
        .optional(),
    })
    .optional(),
});

const apiBase = "https://tryhackme.com/api/v2/external";
const fetchOptions = (token: string): RequestInit => ({
  headers: { "THM-API-KEY": token, Accept: "application/json" },
  signal: AbortSignal.timeout(10_000),
  cache: "no-store",
});

export type TryHackMeLearner = {
  userId: string;
  username: string;
  email: string;
};

export type TryHackMeLearnerLookup =
  | { status: "found"; learner: TryHackMeLearner }
  | { status: "not_found"; message: string }
  | { status: "unavailable"; message: string };

async function lookupTryHackMeLearner(
  email: string,
  token: string,
): Promise<TryHackMeLearnerLookup> {
  try {
    const response = await fetch(
      `${apiBase}/users?search=${encodeURIComponent(email)}&page=1`,
      fetchOptions(token),
    );
    if (!response.ok) {
      return {
        status: "unavailable",
        message: `TryHackMe account lookup failed with HTTP ${response.status}.`,
      };
    }

    const result = usersResponseSchema.safeParse(await response.json());
    if (
      !result.success ||
      result.data.status !== "success" ||
      !Array.isArray(result.data.data?.users)
    ) {
      return {
        status: "unavailable",
        message: "TryHackMe returned an unexpected learner response.",
      };
    }

    const expectedEmail = email.trim().toLowerCase();
    const learners = result.data.data.users.filter(
      (learner) => learner.email.trim().toLowerCase() === expectedEmail,
    );
    if (learners.length === 0) {
      return {
        status: "not_found",
        message:
          "No TryHackMe learner with this verified email was found in the configured organization.",
      };
    }
    if (learners.length > 1) {
      return {
        status: "unavailable",
        message:
          "Multiple TryHackMe learners use this email in the organization. Contact the site owner.",
      };
    }

    return { status: "found", learner: learners[0] };
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return {
        status: "unavailable",
        message: "TryHackMe account lookup timed out. Please try again.",
      };
    }
    return {
      status: "unavailable",
      message: "Could not reach TryHackMe. Please try again later.",
    };
  }
}

export async function findTryHackMeLearnerByEmail(
  email: string,
): Promise<TryHackMeLearnerLookup> {
  const token = process.env.TRYHACKME_API_TOKEN;
  if (!token) {
    return {
      status: "unavailable",
      message: "TryHackMe account linking is not configured by the site owner.",
    };
  }
  return lookupTryHackMeLearner(email, token);
}

export const tryHackMeAdapter: VerificationAdapter = {
  async checkCompletion({ email, externalUserId, externalLabId }) {
    const token = process.env.TRYHACKME_API_TOKEN;
    if (!token) {
      return {
        status: "unavailable",
        message: "A TryHackMe Enterprise API key is not configured.",
      };
    }

    const lookup = await lookupTryHackMeLearner(email, token);
    if (lookup.status !== "found") {
      return {
        status: "unavailable",
        message: lookup.message,
      };
    }

    const { learner } = lookup;
    if (externalUserId && learner.userId !== externalUserId) {
      return {
        status: "unavailable",
        message:
          "The linked TryHackMe account does not match the account for this verified email.",
      };
    }

    const progressUrl = new URL(
      `${apiBase}/users/${encodeURIComponent(learner.userId)}/content-progress`,
    );
    progressUrl.searchParams.set("contentType", "room");
    progressUrl.searchParams.set("contentId", externalLabId);

    try {
      const progressResponse = await fetch(progressUrl, fetchOptions(token));
      if (!progressResponse.ok) {
        return {
          status: "unavailable",
          message: `TryHackMe progress lookup failed with HTTP ${progressResponse.status}.`,
        };
      }

      const result = progressResponseSchema.safeParse(
        await progressResponse.json(),
      );
      if (!result.success || result.data.status !== "success") {
        return {
          status: "unavailable",
          message: "TryHackMe returned an unexpected progress response.",
        };
      }
      if (result.data.data?.privacy?.individualDataVisible === false) {
        return {
          status: "unavailable",
          message: "TryHackMe privacy settings hide this learner's progress.",
        };
      }

      const progress = result.data.data?.progress;
      const evidence = {
        provider: "tryhackme",
        externalUserId: learner.userId,
        username: learner.username,
        emailMatched: true,
        contentId: externalLabId,
        completedAt: progress?.completedAt || null,
      };

      if (progress?.completed === true) {
        return { status: "verified", evidence };
      }
      if (progress?.completed === false) {
        return {
          status: "not_verified",
          message:
            "TryHackMe reports this room is not yet complete for the matching account.",
          evidence: { ...evidence, completed: false },
        };
      }

      return {
        status: "unavailable",
        message: "TryHackMe could not determine completion for this room.",
      };
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        return {
          status: "unavailable",
          message: "TryHackMe verification timed out. Please try again.",
        };
      }
      return {
        status: "unavailable",
        message: "Could not reach TryHackMe. Please try again later.",
      };
    }
  },
};
