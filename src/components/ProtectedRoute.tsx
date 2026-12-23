import { Navigate } from "react-router-dom";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: string[];
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  const token = localStorage.getItem("token");

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  // belum login
  if (!token) {
    return <Navigate to="/login" />;
  }

  // role tidak sesuai
  const userRole = user?.role?.name?.trim().toLowerCase();
  const normalizedAllowedRoles = allowedRoles.map((role) =>
    role.trim().toLowerCase(),
  );

  if (!userRole || !normalizedAllowedRoles.includes(userRole)) {
    return <Navigate to="/login" />;
  }

  return children;
}
