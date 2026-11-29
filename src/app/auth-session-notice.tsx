import { SignOutButton } from "@clerk/nextjs";

type AuthSessionNoticeProps = {
  mode: "sign-in" | "sign-up";
};

export function AuthSessionNotice({ mode }: AuthSessionNoticeProps) {
  const isSignIn = mode === "sign-in";

  return (
    <div className="rounded-2xl border border-white/10 bg-[#142520] p-6">
      <p className="font-semibold text-white">You’re already signed in.</p>
      <p className="mt-2 text-sm leading-6 text-[#b8cbc3]">
        {isSignIn
          ? "Sign out to sign in with a different account."
          : "Sign out before creating a separate account."}
      </p>
      <SignOutButton redirectUrl={isSignIn ? "/sign-in" : "/sign-up"}>
        <button
          type="button"
          className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#52d69a] px-4 py-2 text-sm font-semibold text-[#101b19] transition-colors hover:bg-[#6ce5ac]"
        >
          {isSignIn ? "Sign out and sign in" : "Sign out and sign up"}
        </button>
      </SignOutButton>
    </div>
  );
}
