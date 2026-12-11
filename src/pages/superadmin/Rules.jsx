/* eslint-disable react/prop-types */
import { useCallback, useEffect, useRef, useState } from "react";
import { CornerDownRight, Plus, ShieldCheck, X } from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../../lib/axios";
import SearchableDropdown from "../../components/SearchableDropdown .jsx";
import InputLine from "../../components/InputLine.jsx";

const checkAllPermissionStatuses = (menus = []) => {
  const keys = ["enabled", "view", "create", "edit", "remv"];
  const result = {};

  keys.forEach((key) => {
    let total = 0;
    let trueCount = 0;

    const check = (items) => {
      items.forEach((item) => {
        if (typeof item[key] === "boolean" && item.enabled) {
          total++;
          if (item[key]) trueCount++;
        }
        if (Array.isArray(item.subMenus) && item.subMenus.length > 0) {
          check(item.subMenus);
        }
      });
    };

    check(menus);

    if (trueCount === 0) result[key] = "none";
    else if (trueCount === total) result[key] = "full";
    else result[key] = "some";
  });

  return result;
};

const areAllPermissions = (menus = [], expectedValue = true) => {
  const keys = ["enabled", "create", "view", "edit", "remv"];
  return menus.every((menu) => {
    const hasAll = keys.every((key) => menu[key] === expectedValue);
    const subAll = (menu.subMenus || []).every((sub) =>
      keys.every((key) => sub[key] === expectedValue)
    );
    return hasAll && subAll;
  });
};

const Checkbox = ({ checked, indeterminate = false, disabled = false, onChange, title }) => {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = Boolean(indeterminate);
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      title={title}
      checked={Boolean(checked)}
      disabled={disabled}
      onChange={onChange}
      className="h-4 w-4 rounded border-gray-300 accent-blue-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
    />
  );
};

const Switch = ({ checked, disabled = false, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={Boolean(checked)}
    disabled={disabled}
    onClick={() => !disabled && onChange?.(!checked)}
    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none ${
      checked ? "bg-blue-600" : "bg-gray-300"
    } ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
  >
    <span
      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
        checked ? "translate-x-4.5" : "translate-x-1"
      }`}
    />
  </button>
);

const Rules = () => {
  const [privileges, setPrivileges] = useState([]);
  const [privilegeId, setPrivilegeId] = useState("");
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newPrivilege, setNewPrivilege] = useState({ name: "", code: "" });

  const loadPrivileges = useCallback(async () => {
    const response = await axiosInstance.get("/privilege");
    const list = response.data?.data || [];
    setPrivileges(list);
    setPrivilegeId((current) => current || list[0]?._id || "");
  }, []);

  const loadRules = useCallback(async ({ silent = false } = {}) => {
    if (!privilegeId) {
      setModules([]);
      return;
    }
    try {
      if (!silent) setLoading(true);
      const response = await axiosInstance.get("/module/rules", {
        params: { privilege: privilegeId },
      });
      setModules(response.data?.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load permissions");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [privilegeId]);

  useEffect(() => {
    loadPrivileges().catch(() => toast.error("Unable to load privileges"));
  }, [loadPrivileges]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const normalizePerms = (perms) => {
    const next = { ...perms };
    if (next.enabled === false) {
      next.view = false;
      next.create = false;
      next.edit = false;
      next.remv = false;
    }
    if (next.create || next.edit || next.remv) {
      next.view = true;
    }
    if (next.view === false) {
      next.create = false;
      next.edit = false;
      next.remv = false;
    }
    return next;
  };

  const handleAccess = async ({ e, key, item, isSub = false, moduleId, menuId = null }) => {
    const checked = Boolean(e?.target?.checked);
    const snapshot = modules;

    try {
      let payload;

      if (key === "full") {
        if ((item?.subMenus || []).length > 0) {
          const confirmed = window.confirm(
            !checked
              ? "Removing full access will revoke permissions from all sub menus as well. Continue?"
              : "Granting full access will automatically include permissions for all sub menus. Continue?"
          );
          if (!confirmed) return;

          payload = {
            privilegeId,
            moduleId,
            menuId: item._id,
            type: 2,
            enabled: true,
            view: checked,
            create: checked,
            edit: checked,
            remv: checked,
            fullEnable: true,
          };
        } else {
          payload = {
            privilegeId,
            moduleId,
            ...(isSub ? { subMenuId: item._id, type: 3 } : { menuId: item._id, type: 2 }),
            ...(menuId ? { menuId } : {}),
            enabled: item?.enabled ?? true,
            view: checked,
            create: checked,
            edit: checked,
            remv: checked,
          };
        }
      } else if (key === "bulk_enabled") {
        payload = {
          ...item,
          privilegeId,
          moduleId,
          status: checked,
          type: 4,
        };
      } else {
        payload = {
          privilegeId,
          moduleId,
          ...(isSub ? { subMenuId: item._id, type: 3 } : { menuId: item._id, type: 2 }),
          ...(menuId ? { menuId } : {}),
          enabled: item?.enabled ?? false,
          view: item?.view ?? false,
          create: item?.create ?? false,
          edit: item?.edit ?? false,
          remv: item?.remv ?? false,
          [key]: checked,
        };
      }

      // Optimistic UI update without reloading the page
      setModules((prev) =>
        prev.map((mod) => {
          if (mod._id !== moduleId) return mod;

          if (key === "bulk_enabled") {
            return {
              ...mod,
              mainMenus: (mod.mainMenus || []).map((menu) => {
                const updatedMenu = menu.enabled
                  ? normalizePerms({ ...menu, ...item })
                  : menu;
                return {
                  ...updatedMenu,
                  subMenus: (menu.subMenus || []).map((sub) =>
                    sub.enabled ? normalizePerms({ ...sub, ...item }) : sub
                  ),
                };
              }),
            };
          }

          return {
            ...mod,
            moduleStatus: true,
            mainMenus: (mod.mainMenus || []).map((menu) => {
              if (!isSub && menu._id === item._id) {
                const updated = normalizePerms({
                  ...menu,
                  ...(key === "full"
                    ? { enabled: payload.enabled, view: checked, create: checked, edit: checked, remv: checked }
                    : { [key]: checked }),
                });
                const subMenus =
                  updated.enabled === false || updated.view === false
                    ? (menu.subMenus || []).map((sub) => ({
                        ...sub,
                        enabled: false,
                        view: false,
                        create: false,
                        edit: false,
                        remv: false,
                      }))
                    : payload.fullEnable
                      ? (menu.subMenus || []).map((sub) => ({
                          ...sub,
                          enabled: true,
                          view: true,
                          create: true,
                          edit: true,
                          remv: true,
                        }))
                      : menu.subMenus;
                return { ...updated, subMenus };
              }

              if (isSub && menu._id === menuId) {
                return {
                  ...menu,
                  enabled: true,
                  view: true,
                  subMenus: (menu.subMenus || []).map((sub) =>
                    sub._id === item._id
                      ? normalizePerms({
                          ...sub,
                          ...(key === "full"
                            ? { view: checked, create: checked, edit: checked, remv: checked }
                            : { [key]: checked }),
                        })
                      : sub
                  ),
                };
              }

              return menu;
            }),
          };
        })
      );

      await axiosInstance.post("/module/rules", payload);
      loadRules({ silent: true });
    } catch (error) {
      setModules(snapshot);
      toast.error(error.response?.data?.message || "Unable to update permission");
    }
  };

  const enableModule = async ({ checked, module }) => {
    const snapshot = modules;
    try {
      const allTrue = areAllPermissions(module?.mainMenus || [], true);
      const allFalse = areAllPermissions(module?.mainMenus || [], false);

      let fullEnable = false;
      if ((!allTrue && checked) || (!checked && !allFalse)) {
        fullEnable = window.confirm(
          `${checked ? "Give" : "Remove"} full access including all Main Menus and Sub Menus? (Click Cancel to update only the module)`
        );
      }

      setModules((prev) =>
        prev.map((mod) => {
          if (mod._id !== module._id) return mod;
          if (!fullEnable) return { ...mod, moduleStatus: checked };
          return {
            ...mod,
            moduleStatus: checked,
            mainMenus: (mod.mainMenus || []).map((menu) => ({
              ...menu,
              enabled: checked,
              view: checked,
              create: checked,
              edit: checked,
              remv: checked,
              subMenus: (menu.subMenus || []).map((sub) => ({
                ...sub,
                enabled: checked,
                view: checked,
                create: checked,
                edit: checked,
                remv: checked,
              })),
            })),
          };
        })
      );

      await axiosInstance.post("/module/rules", {
        privilegeId,
        moduleId: module._id,
        status: checked,
        type: 1,
        fullEnable,
      });
      loadRules({ silent: true });
    } catch (error) {
      setModules(snapshot);
      toast.error(error.response?.data?.message || "Unable to update module access");
    }
  };

  const createPrivilege = async (event) => {
    event.preventDefault();
    try {
      setCreating(true);
      const response = await axiosInstance.post("/privilege", newPrivilege);
      const createdId = response.data?.data?._id;
      setNewPrivilege({ name: "", code: "" });
      setIsAddModalOpen(false);
      await loadPrivileges();
      if (createdId) setPrivilegeId(createdId);
      toast.success("Privilege created");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to create privilege");
    } finally {
      setCreating(false);
    }
  };

  const renderRow = ({
    item,
    isDisabled,
    isSub = false,
    moduleId = "",
    menuId = null,
    isSubMenusHave = false,
  }) => {
    const hasFullAccess = Boolean(item?.view && item?.create && item?.edit && item?.remv);

    return (
      <tr
        key={item._id || item.name}
        className={`border-y border-transparent border-b-gray-200 ${
          isDisabled ? "cursor-not-allowed bg-gray-50" : "hover:bg-gray-50/60"
        }`}
      >
        <td className={`p-2.5 text-sm text-gray-700 ${isSub ? "pl-8" : "pl-4"}`}>
          <div className="flex items-center gap-2">
            <Checkbox
              title="Enable/Disable"
              checked={item.enabled}
              disabled={isDisabled}
              onChange={(e) =>
                handleAccess({
                  e,
                  key: "enabled",
                  item,
                  isSub,
                  moduleId,
                  menuId,
                })
              }
            />
            {isSub && <CornerDownRight className="size-4 text-gray-400 shrink-0" />}
            <span
              className={`w-72 truncate ${
                isDisabled ? "cursor-not-allowed text-gray-400" : "cursor-pointer"
              }`}
              onClick={() => {
                if (isDisabled) return;
                handleAccess({
                  e: { target: { checked: !item.enabled } },
                  key: "enabled",
                  item,
                  isSub,
                  moduleId,
                  menuId,
                });
              }}
            >
              {item.name}
            </span>
          </div>
        </td>

        {isSubMenusHave ? (
          <td colSpan={5} className="p-2.5">
            <Switch
              checked={item?.view || false}
              disabled={isDisabled}
              onChange={(checked) =>
                handleAccess({
                  e: { target: { checked } },
                  key: "full",
                  item,
                  isSub,
                  moduleId,
                  menuId,
                })
              }
            />
          </td>
        ) : (
          ["full", "view", "create", "edit", "remv"].map((key) => {
            const checked = key === "full" ? hasFullAccess : Boolean(item?.[key]);
            const viewLocked = key === "view" && Boolean(item?.create || item?.edit || item?.remv);

            return (
              <td key={key} className="p-2.5">
                <Checkbox
                  title={
                    viewLocked
                      ? "Disabled while Create, Edit, or Delete is enabled"
                      : undefined
                  }
                  checked={checked}
                  indeterminate={key === "full" && Boolean(item?.view) && !checked}
                  disabled={isDisabled || viewLocked}
                  onChange={(e) =>
                    handleAccess({
                      e,
                      key,
                      item,
                      isSub,
                      moduleId,
                      menuId,
                    })
                  }
                />
              </td>
            );
          })
        )}
      </tr>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
            <ShieldCheck className="h-6 w-6 text-blue-600" />
            Privilege Rules
          </h1>
          <p className="mt-1 text-sm text-gray-500">Configure module, menu and CRUD access.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-56">
            <SearchableDropdown
              placeholder="Select privilege"
              options={privileges}
              value={privileges.find((p) => p._id === privilegeId) || null}
              onSelect={(item) => setPrivilegeId(item?._id || "")}
            />
          </div>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer transition-colors"
          >
            <Plus className="size-4" />
            Add Privilege
          </button>
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Add Privilege</h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="size-5" />
              </button>
            </div>

            <form onSubmit={createPrivilege} className="mt-4 space-y-4">
              <InputLine
                label="Privilege Name"
                name="name"
                value={newPrivilege.name}
                onChange={(event) =>
                  setNewPrivilege((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Privilege name"
                required
              />
              <InputLine
                label="Privilege Code"
                name="code"
                value={newPrivilege.code}
                onChange={(event) =>
                  setNewPrivilege((current) => ({ ...current, code: event.target.value }))
                }
                placeholder="Privilege code"
                required
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {creating ? "Adding..." : "Add Privilege"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-gray-500">Loading permissions…</div>
      ) : modules.length === 0 ? (
        <div className="flex h-20 w-full items-center justify-center text-sm text-gray-500">
          No privilege selected. Please choose one.
        </div>
      ) : (
        <div className="space-y-4">
          {modules.map((module) => {
            const isDisabled = !(module?.moduleStatus || false);
            const _status = checkAllPermissionStatuses(module?.mainMenus || []);

            return (
              <div
                key={module._id}
                className="min-w-full overflow-x-auto rounded-lg border border-gray-200 bg-white"
              >
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-y border-transparent border-b-gray-200 bg-gray-50/70">
                      <th colSpan={6} className="p-3 font-semibold text-gray-800 capitalize">
                        <div className="flex items-center space-x-8">
                          <h2 className="text-base">{module?.name || ""}</h2>
                          <Switch
                            checked={module?.moduleStatus || false}
                            onChange={(checked) => enableModule({ checked, module })}
                          />
                        </div>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-y border-transparent border-b-gray-200">
                      <td className="p-2.5" />
                      {[
                        { label: "Full Access", value: "enabled" },
                        { label: "View", value: "view" },
                        { label: "Create", value: "create" },
                        { label: "Edit", value: "edit" },
                        { label: "Delete", value: "remv" },
                      ].map((head) => (
                        <td key={head.value} className="p-2.5 align-top">
                          <div className="flex flex-col gap-2">
                            <h3 className="text-sm font-semibold text-gray-700">{head.label}</h3>
                            {head.label === "Full Access" ? (
                              <span>&nbsp;</span>
                            ) : (
                              <div>
                                <Checkbox
                                  title={`${head.label} Access`}
                                  disabled={
                                    isDisabled ||
                                    ["remv", "edit", "create"].some(
                                      (key) =>
                                        ["full", "some"].includes(_status[key]) &&
                                        head.value === "view" &&
                                        _status[head.value] === "full"
                                    )
                                  }
                                  indeterminate={_status[head.value] === "some"}
                                  checked={_status[head.value] === "full"}
                                  onChange={(e) =>
                                    handleAccess({
                                      e,
                                      key: "bulk_enabled",
                                      moduleId: module._id,
                                      item: {
                                        [head.value]: e?.target?.checked ?? false,
                                      },
                                    })
                                  }
                                />
                              </div>
                            )}
                          </div>
                        </td>
                      ))}
                    </tr>

                    {(module.mainMenus || []).flatMap((menu) => [
                      renderRow({
                        item: menu,
                        isDisabled,
                        moduleId: module._id,
                        isSubMenusHave: (menu.subMenus || []).length > 0,
                      }),
                      ...(menu.subMenus || []).map((sub) =>
                        renderRow({
                          item: sub,
                          isDisabled: isDisabled || !menu?.enabled,
                          isSub: true,
                          moduleId: module._id,
                          menuId: menu._id,
                        })
                      ),
                    ])}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Rules;
