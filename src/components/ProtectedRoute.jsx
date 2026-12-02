/* eslint-disable react/prop-types */
import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../store/useAuthStore";
import { Loader } from "lucide-react";

const ProtectedRoute = ({
  children,
  redirectBasedOnRole = false,
  permissionCode,
}) => {
  const {
    authUser,
    isCheckingAuth,
    isLoadingAccess,
    routePermissions,
    defaultPath,
    permissions,
  } = useAuthStore();
  const location = useLocation();

  if (isCheckingAuth || isLoadingAccess) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader className="size-15 animate-spin" />
      </div>
    );
  }

  if (!authUser) {
    return <Navigate to="/login" replace />;
  }

  if (redirectBasedOnRole) {
    return defaultPath
      ? <Navigate to={defaultPath} replace />
      : <Navigate to="/login" replace />;
  }

  const normalizePath = (path) => String(path || "").replace(/\/$/, "");
  const currentPath = normalizePath(location.pathname);
  const matchedPermission = permissionCode
    ? permissions[permissionCode]
    : [...routePermissions]
        .sort((a, b) => b.path.length - a.path.length)
        .find((item) => {
          const itemPath = normalizePath(item.path);
          return currentPath === itemPath || currentPath.startsWith(`${itemPath}/`);
        })?.permissions;

  const isDashboardRoot = currentPath === "/dashboard";
  if (!isDashboardRoot && (!matchedPermission?.enabled || !matchedPermission?.view)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h2 className="mb-2 text-2xl font-bold text-red-600">Access Denied</h2>
          <p className="text-gray-600">You do not have permission to access this page.</p>
        </div>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
