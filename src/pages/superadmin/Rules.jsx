/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { axiosInstance } from "../../lib/axios";

const permissionColumns = [
  ["enabled", "Enabled"],
  ["view", "View"],
  ["create", "Create"],
  ["edit", "Edit"],
  ["remv", "Delete"],
];

const Rules = () => {
  const [privileges, setPrivileges] = useState([]);
  const [privilegeId, setPrivilegeId] = useState("");
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(false);
  const [newPrivilege, setNewPrivilege] = useState({ name: "", code: "" });

  const loadPrivileges = useCallback(async () => {
    const response = await axiosInstance.get("/privilege");
    const list = response.data?.data || [];
    setPrivileges(list);
    setPrivilegeId((current) => current || list[0]?._id || "");
  }, []);

  const loadRules = useCallback(async () => {
    if (!privilegeId) {
      setModules([]);
      return;
    }
    try {
      setLoading(true);
      const response = await axiosInstance.get("/module/rules", {
        params: { privilege: privilegeId },
      });
      setModules(response.data?.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load permissions");
    } finally {
      setLoading(false);
    }
  }, [privilegeId]);

  useEffect(() => {
    loadPrivileges().catch(() => toast.error("Unable to load privileges"));
  }, [loadPrivileges]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const updatePermission = async ({ module, item, menu, field, checked }) => {
    try {
      if (!item) {
        const fullEnable = window.confirm(
          `${checked ? "Grant" : "Remove"} access for this module and all its menus?`,
        );
        await axiosInstance.post("/module/rules", {
          privilegeId,
          moduleId: module._id,
          type: 1,
          status: checked,
          fullEnable,
        });
      } else {
        const isSubMenu = Boolean(menu);
        const values = {
          enabled: item.enabled,
          view: item.view,
          create: item.create,
          edit: item.edit,
          remv: item.remv,
          [field]: checked,
        };
        if (field === "enabled" && !checked) {
          values.view = false;
          values.create = false;
          values.edit = false;
          values.remv = false;
        }
        if (["create", "edit", "remv"].includes(field) && checked) {
          values.enabled = true;
          values.view = true;
        }
        if (field === "view" && !checked) {
          values.create = false;
          values.edit = false;
          values.remv = false;
        }
        await axiosInstance.post("/module/rules", {
          privilegeId,
          moduleId: module._id,
          menuId: isSubMenu ? menu._id : item._id,
          ...(isSubMenu ? { subMenuId: item._id, type: 3 } : { type: 2 }),
          ...values,
        });
      }
      await loadRules();
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update permission");
    }
  };

  const createPrivilege = async (event) => {
    event.preventDefault();
    try {
      await axiosInstance.post("/privilege", newPrivilege);
      setNewPrivilege({ name: "", code: "" });
      await loadPrivileges();
      toast.success("Privilege created");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to create privilege");
    }
  };

  const PermissionRow = ({ module, item, menu = null, disabled = false }) => (
    <tr className="border-t border-gray-100">
      <td className={`py-3 pr-4 text-sm text-gray-700 ${menu ? "pl-10" : "pl-4"}`}>
        {menu && <span className="mr-2 text-gray-400">↳</span>}
        {item.name}
      </td>
      {permissionColumns.map(([field]) => (
        <td key={field} className="px-3 py-3 text-center">
          <input
            type="checkbox"
            checked={Boolean(item[field])}
            disabled={disabled || (field !== "enabled" && !item.enabled)}
            onChange={(event) => updatePermission({
              module,
              item,
              menu,
              field,
              checked: event.target.checked,
            })}
            className="h-4 w-4 cursor-pointer accent-blue-600 disabled:cursor-not-allowed"
          />
        </td>
      ))}
    </tr>
  );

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
        <select
          value={privilegeId}
          onChange={(event) => setPrivilegeId(event.target.value)}
          className="min-w-56 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
        >
          {privileges.map((privilege) => (
            <option key={privilege._id} value={privilege._id}>{privilege.name}</option>
          ))}
        </select>
      </div>

      <form onSubmit={createPrivilege} className="flex flex-wrap gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <input
          value={newPrivilege.name}
          onChange={(event) => setNewPrivilege((current) => ({ ...current, name: event.target.value }))}
          placeholder="Privilege name"
          required
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <input
          value={newPrivilege.code}
          onChange={(event) => setNewPrivilege((current) => ({ ...current, code: event.target.value }))}
          placeholder="Privilege code"
          required
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <button className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          Add Privilege
        </button>
      </form>

      {loading ? (
        <div className="py-16 text-center text-gray-500">Loading permissions…</div>
      ) : modules.map((module) => (
        <div key={module._id} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between bg-gray-50 px-4 py-3">
            <h2 className="font-semibold text-gray-800">{module.name}</h2>
            <label className="flex items-center gap-2 text-sm text-gray-600">
              Module enabled
              <input
                type="checkbox"
                checked={module.moduleStatus}
                onChange={(event) => updatePermission({ module, checked: event.target.checked })}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px]">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-4 py-3">Menu</th>
                  {permissionColumns.map(([field, label]) => (
                    <th key={field} className="px-3 py-3 text-center">{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {module.mainMenus.flatMap((menu) => [
                  <PermissionRow key={menu._id} module={module} item={menu} disabled={!module.moduleStatus} />,
                  ...menu.subMenus.map((subMenu) => (
                    <PermissionRow
                      key={subMenu._id}
                      module={module}
                      item={subMenu}
                      menu={menu}
                      disabled={!module.moduleStatus || !menu.enabled}
                    />
                  )),
                ])}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
};

export default Rules;
