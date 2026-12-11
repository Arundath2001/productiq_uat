import Select from "react-select";
import React from "react";
import { useAuthStore } from "../store/useAuthStore.js";
import { Menu, Bell } from "lucide-react";
import { useNavigate } from "react-router-dom";

const TopNavbar = ({ isCollapsed, setIsCollapsed }) => {
  const { authUser, switchBranch, isSwitchingBranch } = useAuthStore();
  const navigate = useNavigate();

  const userRole = authUser?.privilege?.name || authUser?.privilege?.code;
    
  const currentBranchId = authUser?.branchId?._id || authUser?.branchId || "";
  const branchName = authUser?.branchName || "No branch selected";
  const branches = Array.from(new Map([
    ...(currentBranchId ? [{ _id: currentBranchId, branchName }] : []),
    ...(authUser?.accessibleBranches || []).filter(branch => branch?._id && branch.branchName),
  ].map(branch => [String(branch._id), branch])).values());

  const branchOptions = branches.map(branch => ({ value: String(branch._id), label: branch.branchName }));
  const selectedBranchOption = branchOptions.find(opt => opt.value === String(currentBranchId)) || null;

  const handleBranchChange = async (option) => {
    if (!option?.value) return;
    if (await switchBranch(option.value)) navigate("/dashboard", { replace: true });
  };
  
  // Format role name nicely (e.g., "air_cargo_admin" -> "Air Cargo Admin")
  const formattedRole = userRole
    ? userRole
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : "User";

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  return (
    <header className="h-20 shrink-0 bg-white border-b border-gray-200 px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Left side: Hamburger and Logo */}
      <div className="flex items-center gap-6">
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-2 -ml-2 rounded-lg text-blue-500 hover:bg-gray-100 transition-colors cursor-pointer"
          aria-label="Toggle Sidebar"
        >
          <Menu className="w-6 h-6" />
        </button>
        <h1 className="text-2xl font-bold bg-gradient-to-r from-[#6FB5FF] via-[#FFC79C] to-[#C39EF2] text-transparent bg-clip-text">
          Aswaq Forwarder
        </h1>
      </div>

      {/* Right side: Branch, Profile, Notifications */}
      <div className="flex items-center gap-6">
        <div className="min-w-36 max-w-48 text-sm">
            <Select
              name="header-branch"
              aria-label="Current branch"
              value={selectedBranchOption}
              onChange={handleBranchChange}
              options={branchOptions}
              isDisabled={isSwitchingBranch || branches.length <= 1}
              placeholder="Select branch"
              isClearable={false}
              classNamePrefix="react-select"
              styles={{
                control: (base) => ({
                  ...base,
                  borderRadius: "8px",
                }),
                menu: (base) => ({
                  ...base,
                  borderRadius: "8px",
                }),
              }}
            />
        </div>
        {/* User Info */}
        <div className="hidden md:block text-left">
          <p className="text-sm text-gray-800">
            {getGreeting()}, <span className="font-bold text-black">{authUser?.username || "User"}</span>
          </p>
          <p className="text-xs text-gray-500">{formattedRole}</p>
        </div>

        {/* Icons & Avatar */}
        <div className="flex items-center gap-4">
          <button className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors cursor-pointer">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1.5 right-2 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>
          
          <div className="w-10 h-10 rounded-full bg-blue-200 flex items-center justify-center text-blue-700 font-bold text-sm shadow-sm">
            {authUser?.username ? authUser.username.substring(0, 2).toUpperCase() : "US"}
          </div>
        </div>
      </div>
    </header>
  );
};

export default TopNavbar;
