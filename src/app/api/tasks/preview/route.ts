import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError, rateLimit } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { getLabMetadata } from "@/lib/lab-metadata";
import { LabLinkError } from "@/lib/lab-link";

const previewSchema = z.object({
  lab_url: z.string().url().max(2048),
}).strict();

export async function POST(request: Request) {
  try {
    await connection();
    const session = await requireAdmin();
    if (!rateLimit(`task-preview:${session.user.id}`, 20)) {
      return jsonError("Too many preview requests. Please wait and try again.", 429);
    }

    const parsedBody = previewSchema.safeParse(await request.json());
    if (!parsedBody.success) {
      return jsonError("Enter a supported HTTPS lab link.", 422);
    }

    return NextResponse.json({
      data: await getLabMetadata(parsedBody.data.lab_url),
    });
  } catch (error) {
    if (error instanceof LabLinkError) {
      return jsonError(error.message, 422);
    }
    return handleApiError(error);
  }
}
