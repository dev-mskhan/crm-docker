import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useGetEmployeesQuery, useInviteEmployeeMutation } from "../../services/employeeApi";
import type { AuthUser, Role } from "../../types/auth.types";

const roles: Role[] = ["admin", "manager", "user"];

const inviteSchema = z.object({
  email: z.string().email("Enter a valid email."),
  role: z.enum(["admin", "manager", "user"]),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

export default function EmployeesPage() {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [inviteEmployee, { isLoading: isInviting, error: inviteError }] = useInviteEmployeeMutation();
  const { data, isLoading } = useGetEmployeesQuery();

  const employees: AuthUser[] = data?.data ?? [];
  const filteredEmployees = useMemo(
    () => employees.filter((employee) => employee.name.toLowerCase().includes(search.toLowerCase()) || employee.email.toLowerCase().includes(search.toLowerCase())),
    [employees, search]
  );

  const { register, handleSubmit, reset, formState: { errors } } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { role: "user" },
  });

  const onSubmit = async (values: InviteFormValues) => {
    await inviteEmployee(values).unwrap();
    reset({ email: "", role: "user" });
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Team</h1>
          <p className="mt-2 text-slate-400">Invite teammates, assign roles, and stay connected across the workspace.</p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search team members"
          className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
        />
      </div>

      <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
        <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Employees</p>
            <h2 className="mt-2 text-xl font-semibold text-white">Active team members</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((open) => !open)}
            className="rounded-3xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            {showForm ? "Hide form" : "Invite member"}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit(onSubmit)} className="mb-6 rounded-3xl border border-slate-800 bg-slate-950/95 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-300">Email</span>
                <input
                  type="email"
                  {...register("email")}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
                />
                {errors.email && <p className="mt-2 text-sm text-rose-400">{errors.email.message}</p>}
              </label>

              <label className="block sm:col-span-2">
                <span className="text-sm font-medium text-slate-300">Role</span>
                <select
                  {...register("role")}
                  className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role.charAt(0).toUpperCase() + role.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {inviteError && (
              <div className="mt-4 rounded-3xl bg-rose-950/70 px-4 py-3 text-sm text-rose-300">
                {(inviteError as any)?.data?.message ?? "Unable to invite employee."}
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
                disabled={isInviting}
                className="rounded-3xl bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 disabled:opacity-60"
              >
                {isInviting ? "Sending…" : "Send invite"}
              </button>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-8 text-center text-slate-400">Loading team…</div>
        ) : (
          <div className="space-y-4">
            {filteredEmployees.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-700 bg-slate-950/80 p-10 text-center text-slate-400">
                No employees added yet.
              </div>
            ) : (
              filteredEmployees.map((employee) => (
                <div key={employee._id} className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 transition hover:border-slate-700">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-slate-400">{employee.role}</p>
                      <h3 className="mt-1 text-xl font-semibold text-white">{employee.name}</h3>
                      <p className="mt-1 text-slate-400">{employee.email}</p>
                    </div>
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
