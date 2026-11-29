import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const settingSchema = z.object({
  key: z.enum(["leaderboard_visible", "automatic_verification"]),
});

async function updateSetting(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  const parsed = settingSchema.safeParse({
    key: formData.get("key"),
  });
  if (!parsed.success) throw new Error("Invalid platform setting.");
  const key = parsed.data.key;
  const enabled = formData.get("enabled") === "on";
  const admin = createAdminClient();
  const { error } = await admin
    .from("platform_settings")
    .upsert({ key, value: { enabled }, updated_at: new Date().toISOString() });
  if (error) throw error;
  const { error: auditError } = await admin.from("audit_logs").insert({
    actor_id: session.user.id,
    action: "setting_updated",
    entity_type: "platform_setting",
    entity_id: null,
    metadata: { key, enabled },
  });
  if (auditError) throw auditError;
  revalidatePath("/admin/settings");
}

export default async function SettingsPage() {
  const session = await requireAdmin();
  const { data } = await session.supabase
    .from("platform_settings")
    .select("key,value");
  const values = new Map(
    (data || []).map((setting) => [
      setting.key,
      Boolean((setting.value as { enabled?: boolean })?.enabled),
    ]),
  );
  return (
    <div>
      <p className="text-sm text-[#52d69a]">Configuration</p>
      <h1 className="mt-1 text-3xl font-semibold">Platform settings</h1>
      <div className="mt-8 max-w-3xl space-y-4">
        {[
          ["leaderboard_visible", "Leaderboard visibility", "Allow all active members to view rankings"],
          ["automatic_verification", "Automatic verification", "Route unavailable API checks to manual review"],
        ].map(([key, title, detail]) => {
          const checked = values.get(key) !== false;
          return (
            <form action={updateSetting} key={key} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#142520] p-5">
              <div>
                <h2 className="font-medium">{title}</h2>
                <p className="mt-1 text-sm text-[#82988f]">{detail}</p>
              </div>
              <input type="hidden" name="key" value={key} />
              <div className="flex items-center gap-4">
                <label className="flex cursor-pointer items-center gap-3 text-sm text-[#9eb1a9]">
                <input name="enabled" type="checkbox" defaultChecked={checked} className="size-4 accent-[#52d69a]" />
                  Enabled
                </label>
                <button type="submit" className="rounded-lg border border-white/10 px-3 py-2 text-xs hover:bg-white/5">Save</button>
              </div>
            </form>
          );
        })}
      </div>
      <p className="mt-6 max-w-3xl text-sm leading-6 text-[#82988f]">
        Sign-in providers and username requirements are managed in the Clerk
        Dashboard. Changes there apply to the sign-in and sign-up pages.
      </p>
    </div>
  );
}
