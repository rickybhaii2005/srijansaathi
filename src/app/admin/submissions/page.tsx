import { Clock3 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { ReviewActions } from "./review-actions";

function getPortSwiggerClaim(result: unknown) {
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    return null;
  }

  const record = result as Record<string, unknown>;
  if (
    record.source !== "chrome_extension" ||
    typeof record.lab_name !== "string" ||
    typeof record.page_url !== "string"
  ) {
    return null;
  }

  return { labName: record.lab_name, pageUrl: record.page_url };
}

export default async function AdminSubmissionsPage() {
  const session = await requireAdmin();
  const { data, error } = await session.supabase
    .from("submissions")
    .select("id,status,submitted_at,evidence_path,evidence_url,profiles(full_name,email),tasks(title,platform)")
    .eq("status", "pending_review")
    .order("submitted_at", { ascending: true });
  if (error) throw error;
  const submissionIds = (data || []).map((item) => item.id);
  const claimsBySubmission = new Map<
    string,
    { labName: string; pageUrl: string }
  >();

  if (submissionIds.length > 0) {
    const { data: attempts, error: attemptsError } = await session.supabase
      .from("verification_attempts")
      .select("submission_id,provider,result,checked_at")
      .eq("provider", "portswigger")
      .in("submission_id", submissionIds)
      .order("checked_at", { ascending: false });
    if (attemptsError) throw attemptsError;

    for (const attempt of attempts || []) {
      if (claimsBySubmission.has(attempt.submission_id)) continue;
      const claim = getPortSwiggerClaim(attempt.result);
      if (claim) claimsBySubmission.set(attempt.submission_id, claim);
    }
  }

  const queue = await Promise.all((data || []).map(async (item) => {
    const profile = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
    const task = Array.isArray(item.tasks) ? item.tasks[0] : item.tasks;
    let evidenceUrl: string | null = null;
    if (item.evidence_path) {
      const signed = await session.supabase.storage
        .from("submission-evidence")
        .createSignedUrl(item.evidence_path, 900);
      evidenceUrl = signed.data?.signedUrl || null;
    }
    return {
      id: item.id,
      member: profile?.full_name || "Member",
      email: profile?.email || "",
      task: task?.title || "Challenge",
      platform: task?.platform || "unknown",
      claim: claimsBySubmission.get(item.id) || null,
      date: new Date(item.submitted_at).toLocaleDateString(),
      evidence_path: item.evidence_path,
      evidence_url: item.evidence_url,
      evidenceUrl,
      hasEvidence: Boolean(item.evidence_path || item.evidence_url),
    };
  }));
  return (
    <div>
      <p className="text-sm text-[#52d69a]">Evidence review</p><h1 className="mt-1 text-3xl font-semibold">Submission queue</h1>
      {queue.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-[#142520] p-10 text-center text-sm text-[#82988f]">
          No submissions are waiting for review.
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {queue.map((item) => (
            <article key={item.id} className="grid gap-4 rounded-2xl border border-white/[0.07] bg-[#142520] p-5 lg:grid-cols-[1fr_280px_auto] lg:items-center">
              <div>
                <p className="font-semibold">{item.member}</p>
                <p className="mt-1 text-xs text-[#82988f]">{item.email}</p>
              </div>
              <div>
                <p className="text-sm">{item.task}</p>
                <p className="mt-1 text-[11px] uppercase tracking-wide text-[#82988f]">
                  {item.platform === "hackthebox"
                    ? "Hack The Box"
                    : item.platform === "portswigger"
                      ? "PortSwigger"
                      : item.platform === "tryhackme"
                        ? "TryHackMe"
                        : item.platform}
                </p>
                {item.claim ? (
                  <>
                    <p className="mt-2 text-xs text-[#c5d3cd]">
                      Extension report: {item.claim.labName}
                    </p>
                    <a
                      href={item.claim.pageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs text-[#52d69a]"
                    >
                      Open reported lab page
                    </a>
                  </>
                ) : null}
                <p className="mt-1 flex items-center gap-1.5 text-xs text-[#dfb86f]">
                  <Clock3 size={13} /> Submitted {item.date}
                </p>
                {item.evidenceUrl ? (
                  <a href={item.evidenceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-[#52d69a]">
                    View evidence
                  </a>
                ) : null}
                {item.evidence_url ? (
                  <a
                    href={item.evidence_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-xs text-[#52d69a]"
                  >
                    Open achievement link
                  </a>
                ) : null}
              </div>
              <ReviewActions
                submissionId={item.id}
                hasEvidence={item.hasEvidence}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
