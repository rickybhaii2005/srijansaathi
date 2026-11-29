import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      error: {
        message,
        ...(details === undefined ? {} : { details }),
      },
    },
    { status },
  );
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("Invalid request", 422, error.flatten());
  }

  if (error instanceof AuthError) {
    if (error.code === "UNAUTHENTICATED") {
      return jsonError("Authentication required", 401);
    }
    if (error.code === "ACCOUNT_SUSPENDED") {
      return jsonError("Account suspended", 403);
    }
    if (error.code === "FORBIDDEN") {
      return jsonError("Administrator access required", 403);
    }
    if (error.code === "VERIFIED_EMAIL_REQUIRED") {
      return jsonError("A verified email address is required", 403);
    }
    return jsonError("This Clerk account is linked to a different profile", 409);
  }

  if (error instanceof Error) {
    if (error.message.includes("At least one member")) {
      return jsonError(error.message, 422);
    }
    if (error.message.includes("missing") || error.message.includes("configuration")) {
      return jsonError("Server configuration is incomplete", 503);
    }
  }

  console.error(error);
  return jsonError("The request could not be completed", 500);
}

const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit = 30, windowMs = 60_000) {
  const now = Date.now();
  const timestamps = (buckets.get(key) || []).filter((value) => now - value < windowMs);

  if (timestamps.length >= limit) {
    buckets.set(key, timestamps);
    return false;
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
  return true;
}
