import { useGetCustomersQuery } from "../../services/customerApi";
import { useGetTasksQuery } from "../../services/taskApi";

export default function DashboardPage() {
  const { data: customersData, isLoading: customersLoading } = useGetCustomersQuery();
  const { data: tasksData, isLoading: tasksLoading } = useGetTasksQuery();

  const customerCount = customersData?.data.length ?? 0;
  const taskCount = tasksData?.data.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-slate-400">Overview</p>
            <h2 className="mt-2 text-3xl font-semibold text-white">Team performance</h2>
          </div>
          <span className="rounded-full bg-slate-800 px-4 py-2 text-sm text-slate-300">Updated now</span>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5">
            <p className="text-sm text-slate-400">Active customers</p>
            <p className="mt-4 text-4xl font-semibold text-white">{customersLoading ? "..." : customerCount}</p>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5">
            <p className="text-sm text-slate-400">Open tasks</p>
            <p className="mt-4 text-4xl font-semibold text-white">{tasksLoading ? "..." : taskCount}</p>
          </div>
          <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-5">
            <p className="text-sm text-slate-400">Current workflow</p>
            <p className="mt-4 text-4xl font-semibold text-white">{taskCount + customerCount}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
          <h3 className="text-lg font-semibold text-white">Product spotlight</h3>
          <p className="mt-3 text-slate-400">Use the CRM workspace to keep customer details in sync while your team closes more deals.</p>
        </section>

        <section className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6 shadow-lg shadow-slate-950/20">
          <h3 className="text-lg font-semibold text-white">Team activity</h3>
          <p className="mt-3 text-slate-400">View customers, tasks, and employee assignments in a single dashboard. Everything is built for fast navigation.</p>
        </section>
      </div>
    </div>
  );
}
