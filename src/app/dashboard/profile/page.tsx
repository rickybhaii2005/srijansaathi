import { UserButton } from "@clerk/nextjs";
import { BadgeCheck, CalendarDays, Link2, Mail, Phone, UserRound } from "lucide-react";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireMember } from "@/lib/auth";
import { ProfileEditor } from "./profile-editor";

function providerLabel(provider: string) {
  return provider
    .replace(/^oauth_/, "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default async function ProfilePage() {
  const session = await requireMember();
  const clerkUser = await currentUser();
  if (!clerkUser || clerkUser.id !== session.user.clerkUserId) {
    redirect("/login");
  }

  const primaryEmail = clerkUser.emailAddresses.find(
    (address) => address.id === clerkUser.primaryEmailAddressId,
  );
  const createdAt = clerkUser.createdAt
    ? new Date(clerkUser.createdAt).toLocaleDateString()
    : "Unavailable";

  return (
    <main>
      <p className="text-sm text-[#52d69a]">Account settings</p>
      <h1 className="mt-1 text-3xl font-semibold">Profile</h1>
      <div className="mt-8 grid max-w-4xl gap-6">
        <section className="rounded-2xl border border-white/[0.07] bg-[#142520] p-6">
          <div className="flex flex-wrap items-center gap-4">
            <Suspense
              fallback={
                <div className="size-16 animate-pulse rounded-full bg-white/10" />
              }
            >
              <UserButton
                appearance={{ elements: { avatarBox: "size-16" } }}
                userProfileProps={{ apiKeysProps: { hide: false } }}
              />
            </Suspense>
            <div className="min-w-0">
              <h2 className="font-semibold">
                {clerkUser.fullName || "Member profile"}
              </h2>
              <p className="mt-1 break-all text-sm text-[#82988f]">
                {primaryEmail?.emailAddress || session.profile.email}
              </p>
              <p className="mt-2 text-xs text-[#82988f]">
                Name, username, verified emails, profile photo, and connected
                sign-in accounts are read from Clerk. Use Manage account for
                email and security changes.
              </p>
            </div>
          </div>
          <div className="mt-6 grid gap-5 border-t border-white/[0.07] pt-5 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-medium">Email addresses</h3>
              <ul className="mt-3 space-y-3">
                {clerkUser.emailAddresses.map((address) => {
                  const verified = address.verification?.status === "verified";
                  const isPrimary = address.id === clerkUser.primaryEmailAddressId;
                  return (
                    <li key={address.id} className="flex items-start gap-2 text-sm">
                      <Mail size={15} className="mt-0.5 shrink-0 text-[#82988f]" />
                      <span className="min-w-0 break-all text-[#c5d3cd]">
                        {address.emailAddress}
                        <span className="ml-2 text-xs text-[#82988f]">
                          {isPrimary ? "Primary · " : ""}
                          {verified ? "Verified" : "Not verified"}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-medium">Connected sign-in accounts</h3>
              {clerkUser.externalAccounts.length ? (
                <ul className="mt-3 space-y-3">
                  {clerkUser.externalAccounts.map((account) => (
                    <li
                      key={account.id}
                      className="flex items-start gap-2 text-sm text-[#c5d3cd]"
                    >
                      <Link2 size={15} className="mt-0.5 shrink-0 text-[#82988f]" />
                      <span className="min-w-0">
                        {providerLabel(account.provider)}
                        <span className="mt-1 block break-all text-xs text-[#82988f]">
                          {account.username || account.emailAddress}
                        </span>
                        <span className="mt-1 block text-xs text-[#82988f]">
                          {account.verification?.status || "Connected"}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[#82988f]">
                  No external sign-in accounts are connected.
                </p>
              )}
            </div>
            {clerkUser.phoneNumbers.length ? (
              <div>
                <h3 className="text-sm font-medium">Phone numbers</h3>
                <ul className="mt-3 space-y-3">
                  {clerkUser.phoneNumbers.map((phone) => (
                    <li key={phone.id} className="flex items-center gap-2 text-sm">
                      <Phone size={15} className="shrink-0 text-[#82988f]" />
                      <span>{phone.phoneNumber}</span>
                      {phone.verification?.status === "verified" ? (
                        <BadgeCheck size={15} className="text-[#52d69a]" />
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="flex items-center gap-2 text-sm text-[#82988f]">
              <CalendarDays size={15} />
              Clerk account created {createdAt}
            </div>
            <div className="grid gap-3 border-t border-white/[0.07] pt-4 text-sm sm:grid-cols-2 md:col-span-2">
              <p className="text-[#82988f]">
                Account type{" "}
                <span className="ml-1 capitalize text-white">
                  {session.profile.role}
                </span>
              </p>
              <p className="text-[#82988f]">
                Status{" "}
                <span className="ml-1 capitalize text-[#52d69a]">
                  {session.profile.account_status}
                </span>
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.07] bg-[#142520] p-6">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-[#183d32] text-[#52d69a]">
              <UserRound size={18} />
            </div>
            <div>
              <h2 className="font-semibold">Edit profile</h2>
              <p className="mt-1 text-sm text-[#82988f]">
                Name and username are updated in Clerk. Bio, location, and
                website, and areas of interest are saved to your SrijanSaathi
                profile.
              </p>
            </div>
          </div>
          <ProfileEditor
            initialValues={{
              firstName: clerkUser.firstName || "",
              lastName: clerkUser.lastName || "",
              username: clerkUser.username || session.profile.username || "",
              bio: session.profile.bio || "",
              location: session.profile.location || "",
              website: session.profile.website || "",
              areasOfInterest: session.profile.areas_of_interest || [],
            }}
          />
        </section>
      </div>
    </main>
  );
}
