import type { VerificationAdapter } from "../types";

export const portSwiggerAdapter: VerificationAdapter = {
  async checkCompletion() {
    return {
      status: "unavailable",
      message: "PortSwigger does not provide a documented completion API for this workflow.",
    };
  },
};
