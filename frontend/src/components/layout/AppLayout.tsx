import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { clearUser } from "../../features/auth/authSlice";
import { toggleSidebar } from "../../features/ui/uiSlice";
import { useLogoutMutation } from "../../services/authApi";

const navItems = [
  { name: "Dashboard", path: "/dashboard" },
  { name: "Customers", path: "/customers" },
  { name: "Tasks", path: "/tasks" },
  { name: "Employees", path: "/employees" },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { sidebarOpen } = useAppSelector((state) => state.ui);
  const { user } = useAppSelector((state) => state.auth);
  const [logout, { isLoading }] = useLogoutMutation();

  const handleLogout = async () => {
    await logout();
    dispatch(clearUser());
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="lg:flex lg:min-h-screen">
        <aside className={`${sidebarOpen ? "block" : "hidden"} lg:block lg:w-72 xl:w-80`}>
          <div className="flex h-full flex-col border-r border-slate-800 bg-slate-950/95 px-5 py-8 shadow-xl shadow-slate-950/20 backdrop-blur-xl">
            <div className="mb-10 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-500">CRM SaaS</p>
                <h1 className="mt-2 text-2xl font-semibold text-white">Workspace</h1>
              </div>
              <button
                onClick={() => dispatch(toggleSidebar())}
                className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-slate-700 hover:bg-slate-800"
                aria-label="Toggle navigation"
              >
                ≡
              </button>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    `block rounded-3xl px-4 py-3 text-sm font-medium transition ${
                      isActive ? "bg-slate-900 text-white shadow-sm shadow-slate-950/20" : "text-slate-400 hover:bg-slate-900/80 hover:text-slate-100"
                    }`
                  }
                >
                  {item.name}
                </NavLink>
              ))}
            </nav>

            <div className="mt-auto rounded-3xl border border-slate-800 bg-slate-900/95 p-4">
              <p className="text-sm text-slate-400">Signed in as</p>
              <p className="mt-2 text-base font-semibold text-white">{user?.name ?? "Team member"}</p>
              <p className="text-sm text-slate-500">{user?.email}</p>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoading}
                className="mt-4 w-full rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 disabled:opacity-60"
              >
                Sign out
              </button>
            </div>
          </div>
        </aside>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mb-6 flex items-center justify-between gap-4 rounded-3xl border border-slate-800 bg-slate-900/95 p-5 shadow-lg shadow-slate-950/20">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-slate-500">Dashboard</p>
              <h2 className="mt-2 text-2xl font-semibold text-white">Welcome back{user ? `, ${user.name}` : ""}.</h2>
            </div>
            <button
              type="button"
              onClick={() => dispatch(toggleSidebar())}
              className="inline-flex items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-100 transition hover:border-slate-700 hover:bg-slate-900"
            >
              Toggle sidebar
            </button>
          </div>

          <Outlet />
        </main>
      </div>
    </div>
  );
}
