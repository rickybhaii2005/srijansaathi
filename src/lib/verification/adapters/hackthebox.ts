import type { VerificationAdapter } from "../types";

export const hackTheBoxAdapter: VerificationAdapter = {
  async checkCompletion() {
    return {
      status: "unavailable",
      message: "The documented HTB Enterprise API does not expose per-learner lab completion for this workflow.",
    };
  },
};
