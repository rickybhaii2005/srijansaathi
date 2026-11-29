import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";

const reviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  review_notes: z.string().trim().max(5000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await connection();
    const session = await requireAdmin();
    const { id } = await context.params;
    const body = reviewSchema.parse(await request.json());
    if (body.decision === "rejected" && (!body.review_notes || body.review_notes.length < 3)) {
      return NextResponse.json(
        { error: { message: "Rejection requires review notes" } },
        { status: 422 },
      );
    }

    const { data, error } = await session.supabase.rpc("review_submission", {
      p_submission_id: id,
      p_decision: body.decision,
      p_review_notes: body.review_notes || null,
    });
    if (error) throw error;

    return NextResponse.json({ data: { reviewed: data } });
  } catch (error) {
    return handleApiError(error);
  }
}
