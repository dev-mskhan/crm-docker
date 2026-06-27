import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { setUser, clearUser, setLoading } from "../features/auth/authSlice";
import { useMeQuery } from "../services/authApi";
import AppLayout from "../components/layout/AppLayout";
import ProtectedRoute from "../components/layout/ProtectedRoute";
import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import VerifyEmailPage from "../pages/auth/VerifyEmailPage";
import DashboardPage from "../pages/dashboard/DashboardPage";
import CustomersPage from "../pages/customers/CustomersPage";
import TasksPage from "../pages/tasks/TasksPage";
import EmployeesPage from "../pages/employees/EmployeesPage";
import NotFoundPage from "../pages/not-found/NotFoundPage";

function AppRoutes() {
  const dispatch = useAppDispatch();
  const auth = useAppSelector((state) => state.auth);
  const { data, isLoading, isSuccess, isError } = useMeQuery(undefined, {
    skip: auth.isAuthenticated,
  });

  useEffect(() => {
    if (isSuccess && data?.data) {
      dispatch(setUser(data.data));
    }

    if (isError && !auth.isAuthenticated) {
      dispatch(clearUser());
    }

    if (!isLoading) {
      dispatch(setLoading(false));
    }
  }, [data, isSuccess, isError, isLoading, auth.isAuthenticated, dispatch]);

  if (isLoading && !auth.isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-10 text-center shadow-2xl shadow-slate-950/20">
          <p className="text-lg font-semibold">Loading workspace…</p>
          <p className="mt-2 text-slate-400">
            Checking your session and restoring state.
          </p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/" element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="employees" element={<EmployeesPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function Router() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
