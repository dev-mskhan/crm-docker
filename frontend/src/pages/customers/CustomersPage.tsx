import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import {
  useGetCustomersQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useAddCustomerActivityMutation,
} from "../../services/customerApi";
import type { Customer, CreateCustomerInput } from "../../types/customer.types";

// ─── Schema ────────────────────────────────────────────────────────────────────

const customerSchema = z.object({
  name: z.string().min(2, "Name required"),
  email: z.string().email("Valid email required"),
  phone: z.string().min(7, "Valid phone required"),
  company: z.string().optional(),
  status: z.enum(["active", "inactive", "lead"]),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

// ─── Helpers ───────────────────────────────────────────────────────────────────

const formatDate = (ts: string) => new Date(ts).toLocaleString();

const statusBadgeClass: Record<Customer["status"], string> = {
  active: "bg-emerald-500/10 text-emerald-300",
  inactive: "bg-slate-600/10 text-slate-400",
  lead: "bg-sky-500/10 text-sky-300",
};

// ─── Shared input style ────────────────────────────────────────────────────────

const inputCls =
  "w-full rounded-2xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500";

const errorCls = "mt-1 text-xs text-rose-400";

// ─── Button styles ─────────────────────────────────────────────────────────────

const btnPrimary =
  "rounded-2xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-slate-200";
const btnDanger =
  "rounded-2xl bg-rose-900/50 px-4 py-2 text-sm font-semibold text-rose-300 hover:bg-rose-900 border border-rose-800";
const btnGhost =
  "rounded-2xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800";

// ─── Component ─────────────────────────────────────────────────────────────────

export default function CustomersPage() {
  // ── UI state
  const [search, setSearch] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [timelineId, setTimelineId] = useState<string | null>(null);
  const [activityAction, setActivityAction] = useState("");

  // ── API
  const { data, isLoading } = useGetCustomersQuery();
  const [createCustomer] = useCreateCustomerMutation();
  const [updateCustomer] = useUpdateCustomerMutation();
  const [deleteCustomer] = useDeleteCustomerMutation();
  const [addCustomerActivity] = useAddCustomerActivityMutation();

  // ── Create form
  const createForm = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      status: "lead",
    },
  });

  // ── Edit form
  const editForm = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      company: "",
      status: "lead",
    },
  });

  // ── Derived data
  const customers: Customer[] = data?.data ?? [];
  const filtered = customers.filter((c) => {
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.company?.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q)
    );
  });

  // ── Handlers: create
  const handleCreate = createForm.handleSubmit(async (values) => {
    await createCustomer(values as CreateCustomerInput);
    createForm.reset();
    setShowCreateForm(false);
  });

  // ── Handlers: edit
  const startEdit = (customer: Customer) => {
    setEditingId(customer._id);
    setDeletingId(null);
    editForm.reset({
      name: customer.name,
      email: customer.email ?? "",
      phone: customer.phone ?? "",
      company: customer.company ?? "",
      status: customer.status,
    });
  };

  const handleUpdate = editForm.handleSubmit(async (values) => {
    if (!editingId) return;
    await updateCustomer({ id: editingId, body: values });
    setEditingId(null);
  });

  // ── Handlers: delete
  const handleDelete = async (id: string) => {
    await deleteCustomer(id);
    setDeletingId(null);
  };

  // ── Handlers: activity
  const handleAddActivity = async (id: string) => {
    const action = activityAction.trim();
    if (!action) return;
    await addCustomerActivity({ id, action });
    setActivityAction("");
  };

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-8">
      {/* ── Header ── */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Customers</h1>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            placeholder="Search customers…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={inputCls + " sm:w-64"}
          />
          <button
            className={btnPrimary}
            onClick={() => {
              setShowCreateForm((v) => !v);
              createForm.reset();
            }}
          >
            {showCreateForm ? "Cancel" : "New Customer"}
          </button>
        </div>
      </div>

      {/* ── Create form ── */}
      {showCreateForm && (
        <div className="mb-6 rounded-3xl border border-slate-800 bg-slate-900 p-6">
          <h2 className="mb-4 text-lg font-semibold">New Customer</h2>
          <form onSubmit={handleCreate}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Name */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Name
                </label>
                <input
                  {...createForm.register("name")}
                  placeholder="Jane Doe"
                  className={inputCls}
                />
                {createForm.formState.errors.name && (
                  <p className={errorCls}>
                    {createForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Email
                </label>
                <input
                  {...createForm.register("email")}
                  placeholder="jane@example.com"
                  className={inputCls}
                />
                {createForm.formState.errors.email && (
                  <p className={errorCls}>
                    {createForm.formState.errors.email.message}
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Phone
                </label>
                <input
                  {...createForm.register("phone")}
                  placeholder="+1 555 000 0000"
                  className={inputCls}
                />
                {createForm.formState.errors.phone && (
                  <p className={errorCls}>
                    {createForm.formState.errors.phone.message}
                  </p>
                )}
              </div>

              {/* Company */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Company
                </label>
                <input
                  {...createForm.register("company")}
                  placeholder="Acme Corp"
                  className={inputCls}
                />
              </div>

              {/* Status */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-400">
                  Status
                </label>
                <select {...createForm.register("status")} className={inputCls}>
                  <option value="lead">Lead</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button type="submit" className={btnPrimary}>
                Create Customer
              </button>
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  setShowCreateForm(false);
                  createForm.reset();
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Customer list ── */}
      {isLoading ? (
        <p className="text-slate-500">Loading customers…</p>
      ) : filtered.length === 0 ? (
        <p className="text-slate-500">No customers found.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((customer) => (
            <div
              key={customer._id}
              className="rounded-3xl border border-slate-800 bg-slate-900 p-6"
            >
              {/* ── Row 1: company + status badge ── */}
              <div className="mb-1 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {customer.company ?? "—"}
                </span>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-semibold ${statusBadgeClass[customer.status]}`}
                >
                  {customer.status.charAt(0).toUpperCase() +
                    customer.status.slice(1)}
                </span>
              </div>

              {/* ── Row 2: name + contact ── */}
              <div className="mb-4">
                <h2 className="text-xl font-bold">{customer.name}</h2>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-slate-400">
                  {customer.email && <span>{customer.email}</span>}
                  {customer.phone && <span>{customer.phone}</span>}
                </div>
              </div>

              {/* ── Row 3: action buttons ── */}
              <div className="flex flex-wrap gap-2">
                <button
                  className={btnGhost}
                  onClick={() =>
                    editingId === customer._id
                      ? setEditingId(null)
                      : startEdit(customer)
                  }
                >
                  {editingId === customer._id ? "Cancel Edit" : "Edit"}
                </button>

                <button
                  className={btnDanger}
                  onClick={() =>
                    deletingId === customer._id
                      ? setDeletingId(null)
                      : (setDeletingId(customer._id), setEditingId(null))
                  }
                >
                  Delete
                </button>

                <button
                  className={btnGhost}
                  onClick={() =>
                    setTimelineId(
                      timelineId === customer._id ? null : customer._id,
                    )
                  }
                >
                  Activity ({customer.activityTimeline.length})
                </button>
              </div>

              {/* ── Edit form ── */}
              {editingId === customer._id && (
                <div className="mt-5 rounded-2xl border border-slate-700 bg-slate-800 p-5">
                  <h3 className="mb-4 text-sm font-semibold text-slate-300">
                    Edit Customer
                  </h3>
                  <form onSubmit={handleUpdate}>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {/* Name */}
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          Name
                        </label>
                        <input
                          {...editForm.register("name")}
                          className={inputCls}
                        />
                        {editForm.formState.errors.name && (
                          <p className={errorCls}>
                            {editForm.formState.errors.name.message}
                          </p>
                        )}
                      </div>

                      {/* Email */}
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          Email
                        </label>
                        <input
                          {...editForm.register("email")}
                          className={inputCls}
                        />
                        {editForm.formState.errors.email && (
                          <p className={errorCls}>
                            {editForm.formState.errors.email.message}
                          </p>
                        )}
                      </div>

                      {/* Phone */}
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          Phone
                        </label>
                        <input
                          {...editForm.register("phone")}
                          className={inputCls}
                        />
                        {editForm.formState.errors.phone && (
                          <p className={errorCls}>
                            {editForm.formState.errors.phone.message}
                          </p>
                        )}
                      </div>

                      {/* Company */}
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          Company
                        </label>
                        <input
                          {...editForm.register("company")}
                          className={inputCls}
                        />
                      </div>

                      {/* Status */}
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-400">
                          Status
                        </label>
                        <select
                          {...editForm.register("status")}
                          className={inputCls}
                        >
                          <option value="lead">Lead</option>
                          <option value="active">Active</option>
                          <option value="inactive">Inactive</option>
                        </select>
                      </div>
                    </div>

                    <div className="mt-5 flex gap-3">
                      <button type="submit" className={btnPrimary}>
                        Save Changes
                      </button>
                      <button
                        type="button"
                        className={btnGhost}
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* ── Delete confirmation ── */}
              {deletingId === customer._id && (
                <div className="mt-5 rounded-2xl border border-rose-800 bg-rose-950/30 p-5">
                  <p className="mb-4 text-sm text-rose-200">
                    Are you sure you want to delete{" "}
                    <span className="font-semibold">{customer.name}</span>?
                  </p>
                  <div className="flex gap-3">
                    <button
                      className={btnDanger}
                      onClick={() => handleDelete(customer._id)}
                    >
                      Confirm Delete
                    </button>
                    <button
                      className={btnGhost}
                      onClick={() => setDeletingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {/* ── Activity timeline ── */}
              {timelineId === customer._id && (
                <div className="mt-5 rounded-2xl border border-slate-700 bg-slate-800 p-5">
                  <h3 className="mb-4 text-sm font-semibold text-slate-300">
                    Activity Timeline
                  </h3>

                  {customer.activityTimeline.length === 0 ? (
                    <p className="mb-4 text-sm text-slate-500">
                      No activity recorded yet.
                    </p>
                  ) : (
                    <ol className="mb-5 flex flex-col gap-3">
                      {customer.activityTimeline.map((entry, idx) => (
                        <li key={idx} className="flex flex-col gap-0.5">
                          <span className="text-sm text-slate-200">
                            {entry.action}
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatDate(entry.timestamp)}
                            {entry.performedBy ? ` · ${entry.performedBy}` : ""}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}

                  {/* Add activity */}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <textarea
                      rows={2}
                      placeholder="Describe the activity…"
                      value={activityAction}
                      onChange={(e) => setActivityAction(e.target.value)}
                      className={inputCls + " flex-1 resize-none"}
                    />
                    <button
                      className={btnPrimary + " self-end sm:self-auto"}
                      onClick={() => handleAddActivity(customer._id)}
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
