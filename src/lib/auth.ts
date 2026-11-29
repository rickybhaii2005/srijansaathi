import "server-only";

import { randomUUID } from "node:crypto";
import { auth, currentUser } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const profileColumns =
  "id,clerk_user_id,email,full_name,username,avatar_url,bio,location,website,areas_of_interest,role,account_status";
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type AuthErrorCode =
  | "UNAUTHENTICATED"
  | "ACCOUNT_SUSPENDED"
  | "FORBIDDEN"
  | "VERIFIED_EMAIL_REQUIRED"
  | "CLERK_PROFILE_LINK_CONFLICT";

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(code);
    this.name = "AuthError";
  }
}

type Profile = {
  id: string;
  clerk_user_id: string | null;
  email: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  areas_of_interest: string[];
  role: "member" | "admin";
  account_status: "active" | "suspended";
};

type ClerkUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

function getVerifiedEmail(user: ClerkUser) {
  const verifiedAddresses = user.emailAddresses.filter(
    (address) => address.verification?.status === "verified",
  );
  const primaryAddress = verifiedAddresses.find(
    (address) => address.id === user.primaryEmailAddressId,
  );
  return (primaryAddress ?? verifiedAddresses[0])?.emailAddress.toLowerCase();
}

async function updateProfileIdentity(
  profile: Profile,
  clerkUser: ClerkUser,
  email: string,
) {
  if (profile.clerk_user_id && profile.clerk_user_id !== clerkUser.id) {
    throw new AuthError("CLERK_PROFILE_LINK_CONFLICT");
  }

  const fullName =
    clerkUser.fullName ||
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    null;
  const avatarUrl = clerkUser.imageUrl || null;
  const updates: Partial<
    Pick<
      Profile,
      "clerk_user_id" | "email" | "full_name" | "username" | "avatar_url"
    >
  > = {};

  if (profile.clerk_user_id !== clerkUser.id) {
    updates.clerk_user_id = clerkUser.id;
  }
  if (profile.email !== email) {
    updates.email = email;
  }
  if (fullName && profile.full_name !== fullName) {
    updates.full_name = fullName;
  }
  if (profile.avatar_url !== avatarUrl) {
    updates.avatar_url = avatarUrl;
  }
  if (clerkUser.username && profile.username !== clerkUser.username) {
    updates.username = clerkUser.username;
  }

  if (Object.keys(updates).length === 0) {
    return profile;
  }

  const admin = createAdminClient();
  let profileUpdate = admin
    .from("profiles")
    .update(updates)
    .eq("id", profile.id);
  if (profile.clerk_user_id) {
    profileUpdate = profileUpdate.eq("clerk_user_id", clerkUser.id);
  } else {
    profileUpdate = profileUpdate.is("clerk_user_id", null);
  }
  const { data, error } = await profileUpdate
    .select(profileColumns)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (data) {
    return data as Profile;
  }

  const { data: racedProfile, error: racedProfileError } = await admin
    .from("profiles")
    .select(profileColumns)
    .eq("clerk_user_id", clerkUser.id)
    .maybeSingle();
  if (racedProfileError) {
    throw racedProfileError;
  }
  if (racedProfile) {
    return updateProfileIdentity(racedProfile as Profile, clerkUser, email);
  }

  throw new AuthError("CLERK_PROFILE_LINK_CONFLICT");
}

async function syncProfile(clerkUser: ClerkUser): Promise<Profile> {
  const email = getVerifiedEmail(clerkUser);
  if (!email) {
    throw new AuthError("VERIFIED_EMAIL_REQUIRED");
  }

  const admin = createAdminClient();
  const externalId =
    clerkUser.externalId && uuidPattern.test(clerkUser.externalId)
      ? clerkUser.externalId
      : null;
  const { data: linkedProfile, error: linkedProfileError } = await admin
    .from("profiles")
    .select(profileColumns)
    .eq("clerk_user_id", clerkUser.id)
    .maybeSingle();

  if (linkedProfileError) {
    throw linkedProfileError;
  }

  if (linkedProfile) {
    if (externalId && linkedProfile.id !== externalId) {
      throw new AuthError("CLERK_PROFILE_LINK_CONFLICT");
    }
    return updateProfileIdentity(linkedProfile as Profile, clerkUser, email);
  }

  if (externalId) {
    const { data: importedProfile, error: importedProfileError } = await admin
      .from("profiles")
      .select(profileColumns)
      .eq("id", externalId)
      .maybeSingle();

    if (importedProfileError) {
      throw importedProfileError;
    }

    if (importedProfile) {
      return updateProfileIdentity(importedProfile as Profile, clerkUser, email);
    }
  }

  const { data: matchingEmailProfiles, error: matchingEmailProfilesError } =
    await admin
      .from("profiles")
      .select(profileColumns)
      .eq("email", email)
      .limit(2);

  if (matchingEmailProfilesError) {
    throw matchingEmailProfilesError;
  }
  if (matchingEmailProfiles.length > 1) {
    throw new AuthError("CLERK_PROFILE_LINK_CONFLICT");
  }

  const matchingEmailProfile = matchingEmailProfiles[0];
  if (matchingEmailProfile) {
    if (
      (matchingEmailProfile.clerk_user_id &&
        matchingEmailProfile.clerk_user_id !== clerkUser.id) ||
      (externalId && matchingEmailProfile.id !== externalId)
    ) {
      throw new AuthError("CLERK_PROFILE_LINK_CONFLICT");
    }

    return updateProfileIdentity(
      matchingEmailProfile as Profile,
      clerkUser,
      email,
    );
  }

  const fullName =
    clerkUser.fullName ||
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    null;
  const { data, error } = await admin
    .from("profiles")
    .insert({
      id: externalId ?? randomUUID(),
      clerk_user_id: clerkUser.id,
      email,
      full_name: fullName,
      avatar_url: clerkUser.imageUrl || null,
    })
    .select(profileColumns)
    .single();

  if (error) {
    if (error.code !== "23505") {
      throw error;
    }

    const { data: racedProfile, error: racedProfileError } = await admin
      .from("profiles")
      .select(profileColumns)
      .eq("clerk_user_id", clerkUser.id)
      .maybeSingle();

    if (racedProfileError) {
      throw racedProfileError;
    }
    if (!racedProfile || (externalId && racedProfile.id !== externalId)) {
      throw error;
    }

    return updateProfileIdentity(racedProfile as Profile, clerkUser, email);
  }

  return data as Profile;
}

export async function getSession() {
  const { userId, getToken } = await auth();

  if (!userId) {
    return null;
  }

  const clerkUser = await currentUser();
  if (!clerkUser || clerkUser.id !== userId) {
    return null;
  }

  const profile = await syncProfile(clerkUser);
  const supabase = await createClient(() => getToken());

  return {
    supabase,
    user: { id: profile.id, clerkUserId: userId, email: profile.email },
    profile,
    clerkUser,
  };
}

export async function requireMember() {
  const session = await getSession();
  if (!session) {
    throw new AuthError("UNAUTHENTICATED");
  }
  if (session.profile.account_status !== "active") {
    throw new AuthError("ACCOUNT_SUSPENDED");
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireMember();
  if (session.profile.role !== "admin") {
    throw new AuthError("FORBIDDEN");
  }
  return session;
}
