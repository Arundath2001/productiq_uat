import { useState } from "react";
import Sidebar from "../components/Sidebar";
import TopNavbar from "../components/TopNavbar";
import { Outlet, useLocation } from "react-router-dom";

const DashboardLayout = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { pathname } = useLocation();
  const normalizedPath = pathname.replace(/\/$/, "");
  const isCargoDashboard =
    normalizedPath === "/dashboard/sea-dashboard" ||
    normalizedPath === "/dashboard/air-dashboard";

  return (
    <div className="fixed inset-0 flex h-dvh flex-col overflow-hidden">
      <TopNavbar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />

      <div className="flex-1 flex min-h-0 min-w-0 overflow-hidden">
        <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />

        <main className={`flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain ${isCargoDashboard ? "bg-[#f5f6fa]" : "p-6"}`}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
