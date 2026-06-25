import { Navigate, Outlet } from "react-router-dom";
import { useAppSelector } from "../../app/hooks";
import LoadingSpinner from "../shared/LoadingSpinner";

export default function ProtectedRoute() {
  const auth = useAppSelector((state) => state.auth);

  if (auth.isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!auth.isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
