import { SignUp } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { Suspense } from "react";
import { AuthShell } from "@/app/auth-shell";
import { authAppearance } from "@/app/auth-appearance";
import { AuthSessionNotice } from "@/app/auth-session-notice";

export default async function SignUpPage() {
  const { userId } = await auth();

  return (
    <AuthShell mode="sign-up">
      {userId ? (
        <AuthSessionNotice mode="sign-up" />
      ) : (
        <Suspense
          fallback={
            <div className="h-[30rem] w-full animate-pulse rounded-2xl border border-white/10 bg-[#142520]" />
          }
        >
          <SignUp
            routing="path"
            path="/sign-up"
            signInUrl="/sign-in"
            fallbackRedirectUrl="/dashboard"
            appearance={authAppearance}
          />
        </Suspense>
      )}
    </AuthShell>
  );
}
