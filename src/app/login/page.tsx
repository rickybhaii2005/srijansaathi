import { redirect } from "next/navigation";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const requestedError = params.error;
  const error = Array.isArray(requestedError)
    ? requestedError[0]
    : requestedError;

  redirect(
    error
      ? `/sign-in?error=${encodeURIComponent(error)}`
      : "/sign-in",
  );
}
