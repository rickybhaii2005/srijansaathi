export interface VerificationAdapter {
  checkCompletion(input: {
    email: string;
    externalUserId: string;
    externalLabId: string;
    taskId: string;
  }): Promise<{
    status: "verified" | "not_verified" | "unavailable";
    evidence?: Record<string, unknown>;
    message?: string;
  }>;
}
