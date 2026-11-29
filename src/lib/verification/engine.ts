import type { VerificationAdapter } from "./types";
import { tryHackMeAdapter } from "./adapters/tryhackme";
import { hackTheBoxAdapter } from "./adapters/hackthebox";
import { portSwiggerAdapter } from "./adapters/portswigger";

export function getVerificationAdapter(platform: string): VerificationAdapter {
  switch (platform) {
    case "tryhackme":
      return tryHackMeAdapter;
    case "hackthebox":
      return hackTheBoxAdapter;
    case "portswigger":
      return portSwiggerAdapter;
    default:
      return {
        async checkCompletion() {
          return {
            status: "unavailable",
            message: "No verification adapter is configured for this platform.",
          };
        },
      };
  }
}
