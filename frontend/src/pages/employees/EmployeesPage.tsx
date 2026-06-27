import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  useGetEmployeesQuery,
  useInviteEmployeeMutation,
  useChangeEmployeeRoleMutation,
} from "../../services/employeeApi";
import { useAppSelector } from "../../app/hooks";
import type { AuthUser, Role } from "../../types/auth.types";

// ---------------------------------------------------------------------------
// Schema & constants
// ---------------------------------------------------------------------------

const inviteSchema = z.object({
  name: z.string().min(2, "Name required"),
  email: z.string().email("Valid email required"),
  role: z.enum(["company_admin", "employee"]),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

const roleOptions = [
  { value: "company_admin", label: "Admin" },
  { value: "employee", label: "Employee" },
] as const;

const roleLabel = (role: string) => {
  if (role === "company_admin") return "Admin";
  if (role === "employee") return "Employee";
  if (role === "super_admin") return "Super Admin";
  return role;
};

const roleBadgeClass = (role: string) => {
  if (role === "company_admin") return "bg-violet-500/10 text-violet-300";
  if (role === "super_admin") return "bg-amber-500/10 text-amber-300";
  return "bg-slate-600/10 text-slate-300";
};

const rolePermissions = (role: string) => {
  if (role === "company_admin")
    return "Full access: manage customers, tasks, employees";
  if (role === "employee") return "Standard access: manage customers and tasks";
  if (role === "super_admin") return "Platform-level access";
  return "";
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function EmployeesPage() {
  const [search, setSearch] = useState("");
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [changingRoleFor, setChangingRoleFor] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<Role | "">("");

  const { user } = useAppSelector((state) => state.auth);
  const isAdmin =
    user?.role === "company_admin" || user?.role === "super_admin";

  const { data, isLoading } = useGetEmployeesQuery();
  const [inviteEmployee, { isLoading: isInviting }] =
    useInviteEmployeeMutation();
  const [changeEmployeeRole, { isLoading: isChangingRole }] =
    useChangeEmployeeRoleMutation();

  const employees: AuthUser[] = data?.data ?? [];

  const filtered = employees.filter(
    (emp) =>
      emp.name.toLowerCase().includes(search.toLowerCase()) ||
      emp.email.toLowerCase().includes(search.toLowerCase()),
  );

  // -------------------------------------------------------------------------
  // Invite form
  // -------------------------------------------------------------------------

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { name: "", email: "", role: "employee" },
  });

  const onInvite = async (values: InviteFormValues) => {
    try {
      await inviteEmployee(values).unwrap();
      reset();
      setShowInviteForm(false);
    } catch {
      // errors surfaced by RTK Query toast / global handler
    }
  };

  // -------------------------------------------------------------------------
  // Role change helpers
  // -------------------------------------------------------------------------

  const startRoleChange = (emp: AuthUser) => {
    setChangingRoleFor(emp._id);
    setPendingRole(emp.role);
  };

  const cancelRoleChange = () => {
    setChangingRoleFor(null);
    setPendingRole("");
  };

  const applyRoleChange = async (id: string) => {
    if (!pendingRole) return;
    try {
      await changeEmployeeRole({ id, role: pendingRole as Role }).unwrap();
    } catch {
      // handled globally
    } finally {
      cancelRoleChange();
    }
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 space-y-8">
      {/* ------------------------------------------------------------------ */}
      {/* Header                                                              */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your team members, roles, and permissions.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"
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
            placeholder="Search employees…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg bg-slate-800 pl-9 pr-4 py-2 text-sm placeholder-slate-500 border border-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Invite section — admins only                                        */}
      {/* ------------------------------------------------------------------ */}
      {isAdmin && (
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-medium">Invite a Member</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Send an invitation to add someone to your workspace.
              </p>
            </div>
            <button
              onClick={() => setShowInviteForm((v) => !v)}
              className="flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 transition-colors px-4 py-2 text-sm font-medium"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                {showInviteForm ? (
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
              {showInviteForm ? "Cancel" : "Invite Member"}
            </button>
          </div>

          {showInviteForm && (
            <form onSubmit={handleSubmit(onInvite)} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Name */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                    Name
                  </label>
                  <input
                    {...register("name")}
                    placeholder="Jane Smith"
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                  {errors.name && (
                    <p className="text-xs text-red-400">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                    Email
                  </label>
                  <input
                    {...register("email")}
                    type="email"
                    placeholder="jane@company.com"
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                  {errors.email && (
                    <p className="text-xs text-red-400">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                {/* Role */}
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-400 uppercase tracking-wide">
                    Role
                  </label>
                  <select
                    {...register("role")}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                  >
                    {roleOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {errors.role && (
                    <p className="text-xs text-red-400">
                      {errors.role.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isInviting}
                  className="flex items-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors px-5 py-2 text-sm font-medium"
                >
                  {isInviting ? (
                    <>
                      <svg
                        className="h-4 w-4 animate-spin"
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
                      Sending…
                    </>
                  ) : (
                    "Send Invite"
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Employee list                                                       */}
      {/* ------------------------------------------------------------------ */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-slate-500 text-sm">
          <svg
            className="h-5 w-5 animate-spin mr-2"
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
          Loading team…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500 text-sm gap-2">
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
              d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z"
            />
          </svg>
          {search ? "No employees match your search." : "No team members yet."}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((emp) => {
            const isChanging = changingRoleFor === emp._id;

            return (
              <li key={emp._id}>
                <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                  {/* Top row: identity + permissions */}
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    {/* Left: name / email / badge */}
                    <div className="space-y-1">
                      <p className="text-base font-semibold">{emp.name}</p>
                      <p className="text-sm text-slate-400">{emp.email}</p>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${roleBadgeClass(emp.role)}`}
                      >
                        {roleLabel(emp.role)}
                      </span>
                    </div>

                    {/* Right: permissions info */}
                    <div className="flex items-start gap-2 rounded-lg bg-slate-800/60 border border-slate-700/50 px-3 py-2 max-w-xs">
                      <svg
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
                        />
                      </svg>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {rolePermissions(emp.role)}
                      </p>
                    </div>
                  </div>

                  {/* Bottom row: Change Role button — admins only */}
                  {isAdmin && !isChanging && (
                    <div className="flex items-center gap-3 pt-1 border-t border-slate-800">
                      <button
                        onClick={() => startRoleChange(emp)}
                        className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
                      >
                        <svg
                          className="h-3.5 w-3.5"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M16.862 4.487l1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Z"
                          />
                        </svg>
                        Change Role
                      </button>
                    </div>
                  )}

                  {/* Role change panel — admins only */}
                  {isAdmin && isChanging && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-3 border-t border-slate-800">
                      <p className="text-xs text-slate-400 shrink-0">
                        Assign new role:
                      </p>
                      <select
                        value={pendingRole}
                        onChange={(e) => setPendingRole(e.target.value as Role)}
                        className="rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500"
                      >
                        {roleOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => applyRoleChange(emp._id)}
                          disabled={
                            isChangingRole ||
                            !pendingRole ||
                            pendingRole === emp.role
                          }
                          className="rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors px-3 py-1.5 text-xs font-medium"
                        >
                          {isChangingRole ? "Applying…" : "Apply Role"}
                        </button>
                        <button
                          onClick={cancelRoleChange}
                          disabled={isChangingRole}
                          className="rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 disabled:opacity-50 transition-colors px-3 py-1.5 text-xs font-medium text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
