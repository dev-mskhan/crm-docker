import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useCreateCustomerMutation, useGetCustomersQuery } from "../../services/customerApi";
import type { Customer, CreateCustomerInput } from "../../types/customer.types";

const statusClasses: Record<"active" | "inactive" | "lead", string> = {
  active: "bg-emerald-500/10 text-emerald-300",
  inactive: "bg-slate-600/10 text-slate-200",
  lead: "bg-sky-500/10 text-sky-300",
};

const customerSchema = z.object({
  name: z.string().min(2, "Name is required."),
  company: z.string().min(2, "Company is required."),
  email: z.string().email("Enter a valid email."),
  phone: z.string().optional(),
  address: z.string().optional(),
  status: z.enum(["active", "inactive", "lead"]),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [createCustomer, { isLoading: isCreating, error: createError }] = useCreateCustomerMutation();
  const { data, isLoading } = useGetCustomersQuery();

  const customers: Customer[] = data?.data ?? [];
  const filteredCustomers = useMemo(
    () => customers.filter((customer) => customer.name.toLowerCase().includes(search.toLowerCase()) || customer.email.toLowerCase().includes(search.toLowerCase())),
    [customers, search]
  );

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: { status: "active" },
  });

  const onSubmit = async (values: CustomerFormValues) => {
    await createCustomer(values as CreateCustomerInput).unwrap();
    reset({ name: "", company: "", email: "", phone: "", address: "", status: "active" });
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Customers</h1>
          <p className="mt-2 text-slate-400">Track every account, contract, and customer relationship in one place.</p>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search customers"
            className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
          />
          <button
            type="button"
            onClick={() => setShowForm((value) => !value)}
            className="rounded-3xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            {showForm ? "Hide form" : "New customer"}
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit(onSubmit)} className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-sm font-medium text-slate-300">Name</span>
              <input
                type="text"
                {...register("name")}
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
              />
              {errors.name && <p className="mt-2 text-sm text-rose-400">{errors.name.message}</p>}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-300">Company</span>
              <input
                type="text"
                {...register("company")}
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
              />
              {errors.company && <p className="mt-2 text-sm text-rose-400">{errors.company.message}</p>}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-300">Email</span>
              <input
                type="email"
                {...register("email")}
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
              />
              {errors.email && <p className="mt-2 text-sm text-rose-400">{errors.email.message}</p>}
            </label>

            <label className="block">
              <span className="text-sm font-medium text-slate-300">Phone</span>
              <input
                type="tel"
                {...register("phone")}
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-sm font-medium text-slate-300">Address</span>
              <input
                type="text"
                {...register("address")}
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="text-sm font-medium text-slate-300">Status</span>
              <select
                {...register("status")}
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
              >
                <option value="active">Active</option>
                <option value="lead">Lead</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
          </div>

          {createError && (
            <div className="mt-4 rounded-3xl bg-rose-950/70 px-4 py-3 text-sm text-rose-300">
              {(createError as any)?.data?.message ?? "Unable to create customer."}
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
              {isCreating ? "Saving…" : "Create customer"}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Customer list</p>
            <h2 className="mt-2 text-xl font-semibold text-white">Accounts and contacts</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((value) => !value)}
            className="rounded-3xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
          >
            {showForm ? "Hide form" : "New customer"}
          </button>
        </div>

        {isLoading ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-8 text-center text-slate-400">Loading customers…</div>
        ) : (
          <div className="space-y-4">
            {filteredCustomers.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-700 bg-slate-950/80 p-10 text-center text-slate-400">
                No customers match your search.
              </div>
            ) : (
              filteredCustomers.map((customer) => (
                <div key={customer._id} className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5 transition hover:border-slate-700">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-slate-400">{customer.company}</p>
                      <h3 className="mt-1 text-xl font-semibold text-white">{customer.name}</h3>
                      <p className="mt-1 text-slate-400">{customer.email}</p>
                    </div>
                    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${statusClasses[customer.status]}`}>
                      {customer.status}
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
