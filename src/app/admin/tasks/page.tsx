import { Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { CreateTaskButton } from "./create-task-button";
import { TaskPointsEditor } from "./task-points-editor";

export default async function AdminTasksPage() {
  const session = await requireAdmin();
  const { data, error } = await session.supabase
    .from("tasks")
    .select("id,title,platform,category,deadline,points,status")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const challenges = data || [];
  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-[#52d69a]">Challenge library</p>
          <h1 className="mt-1 text-3xl font-semibold">Task management</h1>
          <p className="mt-2 max-w-2xl text-sm text-[#82988f]">
            Add a supported lab link to assign it to active members. Set each
            reward here; points reach the leaderboard only after completion is
            verified.
          </p>
        </div>
        <CreateTaskButton />
      </div>
      <div className="mt-8 overflow-hidden rounded-2xl border border-white/[0.07]">
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#142520] px-5 py-4">
          <p className="text-sm font-medium">Challenges</p>
          <Search aria-hidden="true" size={16} className="text-[#82988f]" />
        </div>
        {challenges.length === 0 ? (
          <div className="bg-[#142520] p-10 text-center text-sm text-[#82988f]">
            No challenges yet. Add one with a supported lab link to get started.
          </div>
        ) : (
          challenges.map((task) => (
            <div
              key={task.id}
              className="grid gap-3 border-b border-white/[0.07] bg-[#142520] px-5 py-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_140px_240px_90px] md:items-center"
            >
              <div>
                <p className="font-medium">{task.title}</p>
                <p className="mt-1 text-xs text-[#82988f]">
                  {task.platform} · {task.category}
                </p>
              </div>
              <p className="text-sm text-[#82988f]">
                {task.deadline
                  ? new Date(task.deadline).toLocaleDateString()
                  : "No deadline"}
              </p>
              <TaskPointsEditor
                taskId={task.id}
                taskTitle={task.title}
                points={task.points}
              />
              <p className="w-fit text-xs text-[#82988f]">{task.status}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
