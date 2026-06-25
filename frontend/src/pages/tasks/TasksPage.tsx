import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useCreateTaskMutation, useGetTasksQuery } from "../../services/taskApi";
import type { Task, CreateTaskInput } from "../../types/task.types";

const statusClasses: Record<"open" | "in-progress" | "completed" | "blocked", string> = {
  open: "bg-sky-500/10 text-sky-300",
  "in-progress": "bg-amber-500/10 text-amber-300",
  completed: "bg-emerald-500/10 text-emerald-300",
  blocked: "bg-rose-500/10 text-rose-300",
};

const taskSchema = z.object({
  title: z.string().min(2, "Title is required."),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["open", "in-progress", "completed", "blocked"]).default("open"),
  dueDate: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskSchema>;

export default function TasksPage() {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [createTask, { isLoading: isCreating, error: createError }] = useCreateTaskMutation();
  const { data, isLoading } = useGetTasksQuery();

  const tasks: Task[] = data?.data ?? [];
  const filteredTasks = useMemo(
    () => tasks.filter((task) => task.title.toLowerCase().includes(search.toLowerCase()) || task.description?.toLowerCase().includes(search.toLowerCase())),
    [tasks, search]
  );

  const { register, handleSubmit, reset, formState: { errors } } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema) as any,
    defaultValues: { title: "", description: "", priority: "medium", status: "open", dueDate: "" },
  });

  const onSubmit = async (values: TaskFormValues) => {
    await createTask(values as CreateTaskInput).unwrap();
    reset({ title: "", description: "", priority: "medium", status: "open", dueDate: "" });
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Tasks</h1>
          <p className="mt-2 text-slate-400">Organize work, follow progress, and keep the team aligned.</p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search tasks"
          className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
        />
      </div>

      <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Task board</p>
            <h2 className="mt-2 text-xl font-semibold text-white">All open tasks</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((open) => !open)}
            className="rounded-3xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            {showForm ? "Hide form" : "New task"}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit(onSubmit)} className="mb-6 rounded-3xl border border-slate-800 bg-slate-950/95 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-slate-300">Title</span>
                <input
                  type="text"
                  {...register("title")}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
                />
                {errors.title && <p className="mt-2 text-sm text-rose-400">{errors.title.message}</p>}
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-300">Priority</span>
                <select
                  {...register("priority")}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-300">Description</span>
                <textarea
                  {...register("description")}
                  rows={3}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-300">Status</span>
                <select
                  {...register("status")}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
                >
                  <option value="open">Open</option>
                  <option value="in-progress">In progress</option>
                  <option value="completed">Completed</option>
                  <option value="blocked">Blocked</option>
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-300">Due date</span>
                <input
                  type="date"
                  {...register("dueDate")}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
                />
              </label>
            </div>

            {createError && (
              <div className="mt-4 rounded-3xl bg-rose-950/70 px-4 py-3 text-sm text-rose-300">
                {(createError as any)?.data?.message ?? "Unable to create task."}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-3xl border border-slate-700 bg-transparent px-5 py-3 text-sm font-semibold text-slate-200 transition hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="rounded-3xl bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 disabled:opacity-60"
              >
                {isCreating ? "Saving…" : "Create task"}
              </button>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-8 text-center text-slate-400">Loading tasks…</div>
        ) : (
          <div className="space-y-4">
            {filteredTasks.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-700 bg-slate-950/80 p-10 text-center text-slate-400">
                No tasks match your current search.
              </div>
            ) : (
              filteredTasks.map((task) => (
                <div key={task._id} className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 transition hover:border-slate-700">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-slate-500">{task.priority}</p>
                      <h3 className="mt-1 text-xl font-semibold text-white">{task.title}</h3>
                      <p className="mt-2 text-slate-400">{task.description ?? "No description provided."}</p>
                    </div>
                    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${statusClasses[task.status]}`}>
                      {task.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
