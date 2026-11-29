import { CheckCircle2, Clock3, FileText } from "lucide-react";
import { requireMember } from "@/lib/auth";

export default async function SubmissionsPage() {
  const session = await requireMember();
  const { data, error } = await session.supabase
    .from("submissions")
    .select("id,status,submitted_at,verification_method,evidence_url,tasks(title)")
    .eq("user_id", session.user.id)
    .order("submitted_at", { ascending: false });
  if (error) throw error;
  const submissions = (data || []).map((submission) => {
    const task = Array.isArray(submission.tasks) ? submission.tasks[0] : submission.tasks;
    return {
      id: submission.id,
      title: task?.title || "Challenge",
      date: new Date(submission.submitted_at).toLocaleDateString(),
      status: submission.status,
      method: submission.verification_method,
      evidenceUrl: submission.evidence_url,
    };
  });

  return (
    <main>
      <h1 className="text-3xl font-semibold">Submission history</h1>
      <p className="mt-2 text-sm text-[#82988f]">Track verification requests and evidence reviews.</p>
      {submissions.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-white/10 bg-[#142520] p-10 text-center">
          <p className="font-medium">No submissions yet</p>
          <p className="mt-2 text-sm text-[#82988f]">Your verification requests will appear here.</p>
        </div>
      ) : (
      <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.07]">
        {submissions.map((submission) => (
          <div key={submission.id} className="flex flex-col gap-4 border-b border-white/[0.07] bg-[#142520] p-5 last:border-b-0 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-lg bg-[#183d32] text-[#52d69a]"><FileText size={18} /></div>
              <div>
                <p className="font-medium">{submission.title}</p>
                <p className="mt-1 text-xs text-[#82988f]">{submission.date} · {submission.method}</p>
                {submission.evidenceUrl ? (
                  <a
                    href={submission.evidenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block text-xs text-[#52d69a]"
                  >
                    View submitted achievement link
                  </a>
                ) : null}
              </div>
            </div>
            <span className={`flex items-center gap-2 text-sm ${submission.status === "verified" ? "text-[#52d69a]" : "text-[#dfb86f]"}`}>
              {submission.status === "verified" ? <CheckCircle2 size={16} /> : <Clock3 size={16} />}{submission.status.replace("_", " ")}
            </span>
          </div>
        ))}
      </div>
      )}
    </main>
  );
}
