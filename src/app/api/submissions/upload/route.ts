import { connection, NextResponse } from "next/server";
import { handleApiError, jsonError, rateLimit } from "@/lib/api";
import { requireMember } from "@/lib/auth";

const allowedTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export async function POST(request: Request) {
  try {
    await connection();
    const session = await requireMember();
    if (!rateLimit(`evidence:${session.user.id}`, 10)) {
      return jsonError("Too many requests", 429);
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return jsonError("Evidence file is required", 422);
    }
    if (!allowedTypes.has(file.type)) {
      return jsonError("Unsupported evidence type", 422);
    }
    if (file.size > 5 * 1024 * 1024) {
      return jsonError("Evidence must be 5 MB or smaller", 413);
    }

    const extension = file.name.split(".").pop()?.toLowerCase() || "bin";
    const path = `${session.user.id}/${crypto.randomUUID()}.${extension}`;
    const { error } = await session.supabase.storage
      .from("submission-evidence")
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (error) throw error;
    return NextResponse.json({ data: { path } }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
