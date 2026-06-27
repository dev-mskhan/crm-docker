import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  useGetTasksQuery,
  useCreateTaskMutation,
  useUpdateTaskStatusMutation,
  useDeleteTaskMutation,
} from "../../services/taskApi";
import { useGetEmployeesQuery } from "../../services/employeeApi";
import type {
  Task,
  TaskStatus,
  TaskPriority,
  CreateTaskInput,
} from "../../types/task.types";
import type { AuthUser } from "../../types/auth.types";

// ─── Config ────────────────────────────────────────────────────────────────────

const statusConfig: Record<TaskStatus, { label: string; classes: string }> = {
  todo: { label: "To Do", classes: "bg-slate-600/20 text-slate-300" },
  in_progress: {
    label: "In Progress",
    classes: "bg-amber-500/10 text-amber-300",
  },
  done: { label: "Done", classes: "bg-emerald-500/10 text-emerald-300" },
};

const priorityConfig: Record<TaskPriority, { label: string; classes: string }> =
  {
    low: { label: "Low", classes: "text-slate-400" },
    medium: { label: "Medium", classes: "text-amber-400" },
    high: { label: "High", classes: "text-rose-400" },
  };

// ─── Schema ────────────────────────────────────────────────────────────────────

const taskSchema = z.object({
  title: z.string().min(2, "Title required"),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  status: z.enum(["todo", "in_progress", "done"]).default("todo"),
  dueDate: z.string().optional(),
  assignedTo: z.string().optional(),
});

type TaskFormValues = z.infer<typeof taskSchema>;

// ─── Shared styles ──────────────────────────────────────────────────────────────

const fieldCls =
  "w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-slate-500";

const labelCls =
  "block text-xs font-medium uppercase tracking-wide text-slate-400";

// ─── Spinner ───────────────────────────────────────────────────────────────────

function Spinner({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v8H4z"
      />
    </svg>
  );
}

// ─── Component ─────────────────────────────────────────────────────────────────

type StatusFilter = TaskStatus | "all";

export default function TasksPage() {
  // ── UI state
  const [search, setSearch] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  // ── API
  const { data: tasksData, isLoading: tasksLoading } = useGetTasksQuery();
  const { data: empData } = useGetEmployeesQuery();
  const [createTask, { isLoading: isCreating, error: createError }] =
    useCreateTaskMutation();
  const [updateTaskStatus] = useUpdateTaskStatusMutation();
  const [deleteTask] = useDeleteTaskMutation();

  // ── Derived
  const tasks: Task[] = tasksData?.data ?? [];
  const employees: AuthUser[] = empData?.data ?? [];

  const employeeById = useMemo(
    () => Object.fromEntries(employees.map((e) => [e._id, e])),
    [employees],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return tasks.filter((t) => {
      const matchesSearch =
        t.title.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || t.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tasks, search, statusFilter]);

  // ── Create form
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema) as never,
    defaultValues: {
      title: "",
      description: "",
      priority: "medium",
      status: "todo",
      dueDate: "",
      assignedTo: "",
    },
  });

  const onSubmit = async (values: TaskFormValues) => {
    const payload: CreateTaskInput = {
      title: values.title,
      description: values.description || undefined,
      priority: values.priority,
      status: values.status,
      dueDate: values.dueDate || undefined,
      assignedTo: values.assignedTo || undefined,
    };
    try {
      await createTask(payload).unwrap();
      reset();
      setShowCreateForm(false);
    } catch {
      // surfaced inline via createError
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    await updateTaskStatus({ id, status });
  };

  const handleDelete = async (id: string) => {
    await deleteTask(id);
  };

  // ─────────────────────────────────────────────────────────────────────────────

  const filterTabs: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "todo", label: "To Do" },
    { value: "in_progress", label: "In Progress" },
    { value: "done", label: "Done" },
  ];

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Tasks</h1>
          <p className="mt-1 text-sm text-slate-400">
            Organize work, track progress, and keep the team aligned.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <svg
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="text"
            placeholder="Search tasks…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-3xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-4 text-sm placeholder-slate-500 outline-none transition focus:border-slate-500"
          />
        </div>
      </div>

      {/* ── Filter bar ── */}
      <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-slate-800 bg-slate-900/95 px-5 py-4 shadow-lg shadow-slate-950/20">
        {/* Status filter tabs */}
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab.value
                  ? "bg-slate-100 text-slate-950"
                  : "border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {/* Live badge */}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            Live
          </span>

          {/* Task count */}
          <span className="text-xs text-slate-500">
            {filtered.length} {filtered.length === 1 ? "task" : "tasks"}
          </span>
        </div>
      </div>

      {/* ── Create section ── */}
      <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest text-slate-500">
              Task board
            </p>
            <h2 className="mt-1 text-lg font-semibold text-white">
              Manage Tasks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="flex items-center gap-2 rounded-2xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              {showCreateForm ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 4v16m8-8H4"
                />
              )}
            </svg>
            {showCreateForm ? "Cancel" : "New Task"}
          </button>
        </div>

        {/* ── Create form ── */}
        {showCreateForm && (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="mt-5 rounded-3xl border border-slate-800 bg-slate-950/95 p-6 space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Title */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelCls}>Title</label>
                <input
                  type="text"
                  placeholder="Task title…"
                  {...register("title")}
                  className={fieldCls}
                />
                {errors.title && (
                  <p className="text-xs text-rose-400">
                    {errors.title.message}
                  </p>
                )}
              </div>

              {/* Description */}
              <div className="space-y-1.5 sm:col-span-2">
                <label className={labelCls}>Description</label>
                <textarea
                  rows={3}
                  placeholder="Optional description…"
                  {...register("description")}
                  className={fieldCls}
                />
              </div>

              {/* Priority */}
              <div className="space-y-1.5">
                <label className={labelCls}>Priority</label>
                <select {...register("priority")} className={fieldCls}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              {/* Status */}
              <div className="space-y-1.5">
                <label className={labelCls}>Status</label>
                <select {...register("status")} className={fieldCls}>
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="done">Done</option>
                </select>
              </div>

              {/* Due date */}
              <div className="space-y-1.5">
                <label className={labelCls}>Due Date</label>
                <input
                  type="date"
                  {...register("dueDate")}
                  className={fieldCls}
                />
              </div>

              {/* Assigned to */}
              <div className="space-y-1.5">
                <label className={labelCls}>Assigned To</label>
                <select {...register("assignedTo")} className={fieldCls}>
                  <option value="">Unassigned</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* API error */}
            {createError && (
              <div className="rounded-2xl bg-rose-950/60 px-4 py-3 text-sm text-rose-300 border border-rose-800/50">
                {(createError as { data?: { message?: string } })?.data
                  ?.message ?? "Unable to create task."}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  reset();
                }}
                className="rounded-2xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="flex items-center gap-2 rounded-2xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 disabled:opacity-60"
              >
                {isCreating && <Spinner className="h-4 w-4" />}
                {isCreating ? "Creating…" : "Create Task"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* ── Task list ── */}
      {tasksLoading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
          <Spinner />
          Loading tasks…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-slate-700 bg-slate-900/60 py-20 text-center">
          <svg
            className="h-10 w-10 text-slate-700"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2"
            />
          </svg>
          <p className="text-sm text-slate-500">
            {search || statusFilter !== "all"
              ? "No tasks match your filters."
              : "No tasks yet. Create your first task above."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((task) => {
            const priority = priorityConfig[task.priority];
            const statusCfg = statusConfig[task.status];
            const assignee = task.assignedTo
              ? employeeById[task.assignedTo]
              : undefined;

            return (
              <li key={task._id}>
                <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-5 shadow-lg shadow-slate-950/20 transition hover:border-slate-700">
                  {/* ── Card body ── */}
                  <div className="flex flex-col gap-3">
                    {/* Priority + title row */}
                    <div>
                      <p
                        className={`text-xs font-semibold uppercase tracking-widest ${priority.classes}`}
                      >
                        {priority.label}
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-white">
                        {task.title}
                      </h3>
                    </div>

                    {/* Description */}
                    {task.description && (
                      <p className="text-sm text-slate-400 leading-relaxed">
                        {task.description}
                      </p>
                    )}

                    {/* Meta row: due date + assignee */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                      {task.dueDate && (
                        <span className="flex items-center gap-1.5">
                          <svg
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            viewBox="0 0 24 24"
                          >
                            <rect
                              x="3"
                              y="4"
                              width="18"
                              height="18"
                              rx="2"
                              ry="2"
                            />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                          </svg>
                          Due {new Date(task.dueDate).toLocaleDateString()}
                        </span>
                      )}
                      {assignee ? (
                        <span className="flex items-center gap-1.5">
                          <svg
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            viewBox="0 0 24 24"
                          >
                            <circle cx="12" cy="8" r="4" />
                            <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                          </svg>
                          Assigned to: {assignee.name}
                        </span>
                      ) : task.assignedTo ? (
                        <span className="flex items-center gap-1.5">
                          <svg
                            className="h-3.5 w-3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            viewBox="0 0 24 24"
                          >
                            <circle cx="12" cy="8" r="4" />
                            <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                          </svg>
                          Assigned
                        </span>
                      ) : null}
                    </div>

                    {/* ── Bottom row: status select + delete ── */}
                    <div className="mt-1 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
                      {/* Inline status dropdown */}
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusCfg.classes}`}
                        >
                          {statusCfg.label}
                        </span>
                        <select
                          value={task.status}
                          onChange={(e) =>
                            handleStatusChange(task._id, e.target.value)
                          }
                          className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 outline-none transition focus:border-slate-500 cursor-pointer"
                          aria-label="Change task status"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                        </select>
                      </div>

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => handleDelete(task._id)}
                        className="flex items-center gap-1.5 rounded-xl border border-rose-800/50 bg-rose-900/30 px-3 py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-900/60"
                        aria-label="Delete task"
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                          <path d="M10 11v6M14 11v6" />
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                        </svg>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
