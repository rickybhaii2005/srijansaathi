import { clerkClient } from "@clerk/nextjs/server";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { handleApiError, jsonError, rateLimit } from "@/lib/api";
import { requireMember } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PROFILE_INTERESTS } from "@/lib/profile-interests";

const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100),
  username: z.string().trim().regex(/^[a-zA-Z0-9._-]{3,30}$/),
  bio: z.string().trim().max(500),
  location: z.string().trim().max(100),
  areasOfInterest: z
    .array(z.enum(PROFILE_INTERESTS))
    .max(PROFILE_INTERESTS.length)
    .refine((interests) => new Set(interests).size === interests.length),
  website: z.string().trim().max(2048).refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }),
}).strict();

export async function PATCH(request: Request) {
  try {
    await connection();
    const session = await requireMember();
    if (!rateLimit(`profile:${session.user.id}`)) {
      return jsonError("Too many requests", 429);
    }

    const parsedBody = profileSchema.safeParse(await request.json());
    if (!parsedBody.success) {
      return jsonError("Please check the profile fields and try again.", 422);
    }
    const body = parsedBody.data;

    const admin = createAdminClient();
    const { data: existingUsername, error: usernameError } = await admin
      .from("profiles")
      .select("id")
      .eq("username", body.username)
      .neq("id", session.user.id)
      .maybeSingle();

    if (usernameError) throw usernameError;
    if (existingUsername) {
      return jsonError("That username is already in use.", 409);
    }

    let updatedClerkUser;
    try {
      const clerk = await clerkClient();
      updatedClerkUser = await clerk.users.updateUser(session.user.clerkUserId, {
        firstName: body.firstName,
        lastName: body.lastName,
        username: body.username,
      });
    } catch (error) {
      console.error("Clerk profile update failed", error);
      return jsonError(
        "Clerk could not update your profile. Try a different username or retry shortly.",
        422,
      );
    }

    const { data, error } = await session.supabase
      .from("profiles")
      .update({
        full_name:
          [updatedClerkUser.firstName, updatedClerkUser.lastName]
            .filter(Boolean)
            .join(" ") || null,
        username: updatedClerkUser.username || body.username,
        bio: body.bio || null,
        location: body.location || null,
        website: body.website || null,
        areas_of_interest: body.areasOfInterest,
      })
      .eq("id", session.user.id)
      .select(
        "id,email,full_name,username,avatar_url,bio,location,website,areas_of_interest,role,account_status",
      )
      .single();

    if (error) {
      console.error("Profile fields could not be saved after Clerk update", error);
      return jsonError(
        "Your Clerk name and username were updated, but the additional profile details were not saved. Please retry.",
        503,
      );
    }

    revalidatePath("/dashboard/profile");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/leaderboard");
    revalidatePath("/leaderboard");
    return NextResponse.json({ data });
  } catch (error) {
    return handleApiError(error);
  }
}
