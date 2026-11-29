import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { AuthShell } from "@/app/auth-shell";
import { authAppearance } from "@/app/auth-appearance";
import { AuthSessionNotice } from "@/app/auth-session-notice";

const errorMessages: Record<string, string> = {
  account_suspended: "This account is currently suspended.",
  verified_email_required:
    "Add and verify an email address in your Clerk account to continue.",
  profile_conflict:
    "This verified email is linked to another account. Sign in with the original account or contact support.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ userId }, params] = await Promise.all([auth(), searchParams]);
  const requestedError = params.error;
  const error = Array.isArray(requestedError)
    ? requestedError[0]
    : requestedError;
  const errorMessage = error ? errorMessages[error] : undefined;

  return (
    <AuthShell mode="sign-in">
      {errorMessage ? (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-300/20 bg-red-300/10 p-3 text-sm text-red-200"
        >
          {errorMessage}
        </p>
      ) : null}
      {userId ? (
        <AuthSessionNotice mode="sign-in" />
      ) : (
        <Suspense
          fallback={
            <div className="h-[30rem] w-full animate-pulse rounded-2xl border border-white/10 bg-[#142520]" />
          }
        >
          <SignIn
            routing="path"
            path="/sign-in"
            signUpUrl="/sign-up"
            fallbackRedirectUrl="/dashboard"
            appearance={authAppearance}
          />
        </Suspense>
      )}
    </AuthShell>
  );
}
