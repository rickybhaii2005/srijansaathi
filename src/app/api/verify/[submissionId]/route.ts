import { jsonError } from "@/lib/api";

export async function POST() {
  return jsonError(
    "Automatic verification is disabled. Submit a shareable achievement link for administrator review.",
    410,
  );
}
