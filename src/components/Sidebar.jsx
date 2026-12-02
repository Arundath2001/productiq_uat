/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, useLocation } from "react-router-dom";
import { FaSignOutAlt } from "react-icons/fa";
import * as LucideIcons from "lucide-react";
import { ChevronDown, X } from "lucide-react";
import ConfirmAlert from "./ConfirmAlert";
import Tooltip from "./Tooltip";
import { useAuthStore } from "../store/useAuthStore.js";

const pathMatches = (menuPath, pathname) => {
  if (!menuPath) return false;
  return pathname === menuPath || pathname.startsWith(`${menuPath}/`);
};

const moduleContainsPath = (module, pathname) =>
  (module?.childs || []).some(
    (menu) =>
      pathMatches(menu.path, pathname) ||
      (menu.childs || []).some((subMenu) => pathMatches(subMenu.path, pathname)),
  );

const iconFor = (name) => LucideIcons[name] || LucideIcons.Circle;

const Sidebar = ({ isCollapsed, setIsCollapsed }) => {
  const { pathname } = useLocation();
  const { authUser, logout, modules, isLoadingAccess } = useAuthStore();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState(null);
  const [openMenus, setOpenMenus] = useState({});

  const routeModule = useMemo(
    () => modules?.find((module) => moduleContainsPath(module, pathname)),
    [modules, pathname],
  );

  useEffect(() => {
    setSelectedModuleId((currentModuleId) => {
      if (routeModule?.id) return routeModule.id;
      if (modules?.some((module) => module.id === currentModuleId)) {
        return currentModuleId;
      }
      return modules?.[0]?.id || null;
    });
  }, [modules, routeModule]);

  useEffect(() => {
    const activeParent = modules
      ?.flatMap((module) => module.childs || [])
      .find((menu) =>
        (menu.childs || []).some((subMenu) => pathMatches(subMenu.path, pathname)),
      );
    if (activeParent) {
      setOpenMenus((current) => ({ ...current, [activeParent.id]: true }));
    }
  }, [modules, pathname]);

  const selectedModule =
    modules?.find((module) => module.id === selectedModuleId) || modules?.[0];

  const selectModule = (module) => {
    setSelectedModuleId(module.id);
    if (isCollapsed) setIsCollapsed?.(false);
  };

  const toggleMenu = (menuId) => {
    setOpenMenus((current) => ({ ...current, [menuId]: !current[menuId] }));
  };

  return (
    <>
      <aside
        className="relative z-10 flex h-full shrink-0 bg-white shadow-sm"
        onMouseLeave={() => setIsCollapsed?.(true)}
      >
        <div className="flex w-16 shrink-0 flex-col border-r border-gray-200 bg-white px-2 py-4">
          <nav className="flex flex-1 flex-col items-center gap-2 overflow-visible py-1">
            {modules?.map((module) => {
              const Icon = iconFor(module.Icon || module.icon);
              const isSelected = selectedModule?.id === module.id;
              return (
                <Tooltip key={module.id} text={module.title} position="right">
                  <button
                    type="button"
                    onClick={() => selectModule(module)}
                    aria-label={module.title}
                    className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl transition-all ${
                      isSelected
                        ? "bg-blue-50 text-blue-600 shadow-sm ring-1 ring-blue-100"
                        : "text-gray-500 hover:bg-blue-50 hover:text-blue-600"
                    }`}
                  >
                    <Icon className="h-6 w-6 shrink-0" />
                  </button>
                </Tooltip>
              );
            })}
          </nav>

          <Tooltip text="Logout" position="right">
            <button
              type="button"
              onClick={() => setIsLogoutModalOpen(true)}
              aria-label="Logout"
              className="mt-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-gray-500 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <FaSignOutAlt className="h-5 w-5" />
            </button>
          </Tooltip>
        </div>

        <div
          className={`flex h-full flex-col overflow-hidden bg-white transition-[width,opacity] duration-300 ${
            isCollapsed
              ? "w-0 border-r-0 opacity-0"
              : "w-64 border-r border-gray-200 opacity-100"
          }`}
        >
          <div className="flex h-16 min-w-64 items-center justify-between border-b border-gray-100 px-4">
            <h2 className="min-w-0 truncate text-base font-semibold text-gray-900">
              {selectedModule?.title || "Navigation"}
            </h2>
            <Tooltip text="Close menu" position="left">
              <button
                type="button"
                onClick={() => setIsCollapsed?.(true)}
                aria-label="Close menu"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </Tooltip>
          </div>

          <nav className="min-w-64 flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {(selectedModule?.childs || []).map((menu) => {
              const Icon = iconFor(menu.icon);
              const hasChildren = Boolean(menu.childs?.length);
              const parentActive =
                pathMatches(menu.path, pathname) ||
                menu.childs?.some((subMenu) => pathMatches(subMenu.path, pathname));
              const isOpen = openMenus[menu.id] ?? parentActive;

              if (!hasChildren) {
                return (
                  <NavLink
                    key={menu.id}
                    to={menu.path}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive || parentActive
                          ? "bg-blue-50 text-blue-700 shadow-sm ring-1 ring-blue-100"
                          : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                      }`
                    }
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="truncate">{menu.title}</span>
                  </NavLink>
                );
              }

              return (
                <div key={menu.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleMenu(menu.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                      parentActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-left">{menu.title}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="ml-5 space-y-1 border-l border-gray-200 pl-3">
                      {menu.childs.map((subMenu) => {
                        const SubIcon = iconFor(subMenu.icon);
                        return (
                          <NavLink
                            key={subMenu.id}
                            to={subMenu.path}
                            className={({ isActive }) =>
                              `flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                                isActive
                                  ? "bg-blue-50 font-medium text-blue-700"
                                  : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                              }`
                            }
                          >
                            <SubIcon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{subMenu.title}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {!isLoadingAccess && !selectedModule?.childs?.length && (
              <p className="px-3 py-4 text-sm text-gray-400">No menus assigned.</p>
            )}
          </nav>

          <div className="min-w-64 border-t border-gray-100 p-3">
            <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                {authUser?.username?.slice(0, 2).toUpperCase() || "US"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-gray-900">{authUser?.username || "User"}</p>
                <p className="truncate text-xs text-gray-500">
                  {authUser?.privilege?.name || authUser?.branchName || "User"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {isLogoutModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <ConfirmAlert
              alertInfo="Are you sure you want to log out of your account?"
              handleClose={() => setIsLogoutModalOpen(false)}
              handleSubmit={() => {
                setIsLogoutModalOpen(false);
                logout();
              }}
              title="Confirm Logout"
              confirmText="Log out"
              cancelText="Cancel"
            />
          </div>,
          document.body,
        )}
    </>
  );
};

export default Sidebar;
