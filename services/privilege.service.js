import MainMenu from "../models/mainMenu.model.js";
import Module from "../models/module.model.js";
import Privilege from "../models/privilege.model.js";
import PrivilegePermission from "../models/privilegePermission.model.js";
import SubMenu from "../models/subMenu.model.js";
import User from "../models/user.model.js";
import { seedPrivilegeSetup } from "./privilegeSeed.service.js";

const methodPermission = {
  GET: "view",
  HEAD: "view",
  OPTIONS: "view",
  POST: "create",
  PUT: "edit",
  PATCH: "edit",
  DELETE: "remv",
};

export const resolveUserPrivilege = async (user) => {
  await seedPrivilegeSetup();
  if (user?.privilege?._id) return user.privilege.status === 0 ? user.privilege : null;
  if (user?.privilege) return Privilege.findOne({ _id: user.privilege, status: 0 }).lean();
  return null;
};

const permissionObject = (permission) => ({
  enabled: Boolean(permission?.enabled),
  create: Boolean(permission?.create),
  view: Boolean(permission?.view),
  edit: Boolean(permission?.edit),
  remv: Boolean(permission?.remv),
});

export const getAllowedNavigation = async (user) => {
  const privilege = await resolveUserPrivilege(user);
  if (!privilege) return { modules: [], privilege: null };

  const modulePermissions = await PrivilegePermission.find({
    privilege: privilege._id,
    type: 1,
    enabled: true,
  }).sort({ createdAt: 1 }).lean();
  const modules = await Module.find({
    _id: { $in: modulePermissions.map((item) => item.module) },
    status: 0,
  }).sort({ order: 1 }).lean();

  const result = [];
  for (const module of modules) {
    const menuPermissions = await PrivilegePermission.find({
      privilege: privilege._id,
      type: 2,
      module: module._id,
      enabled: true,
      view: true,
    }).lean();
    const mainMenus = await MainMenu.find({
      _id: { $in: menuPermissions.map((item) => item.mainMenu) },
      status: 0,
    }).sort({ order: 1 }).lean();
    const menuPermissionById = new Map(
      menuPermissions.map((item) => [String(item.mainMenu), item]),
    );

    const childs = [];
    for (const menu of mainMenus) {
      const subPermissions = await PrivilegePermission.find({
        privilege: privilege._id,
        type: 3,
        mainMenu: menu._id,
        enabled: true,
        view: true,
      }).lean();
      const subMenus = await SubMenu.find({
        _id: { $in: subPermissions.map((item) => item.subMenu) },
        status: 0,
      }).sort({ order: 1 }).lean();
      const subPermissionById = new Map(
        subPermissions.map((item) => [String(item.subMenu), item]),
      );

      childs.push({
        _id: menu._id,
        id: String(menu._id),
        title: menu.name,
        label: menu.name,
        path: menu.path,
        code: menu.code,
        icon: menu.icon,
        divider: menu.divider,
        titleMenu: menu.titleMenu,
        permissions: permissionObject(menuPermissionById.get(String(menu._id))),
        type: subMenus.length ? "collapse" : "item",
        order: menu.order,
        childs: subMenus.map((subMenu) => ({
          _id: subMenu._id,
          id: String(subMenu._id),
          title: subMenu.name,
          label: subMenu.name,
          path: subMenu.path,
          code: subMenu.code,
          icon: subMenu.icon,
          permissions: permissionObject(subPermissionById.get(String(subMenu._id))),
          type: "item",
          order: subMenu.order,
        })),
      });
    }

    result.push({
      _id: module._id,
      id: String(module._id),
      title: module.name,
      label: module.name,
      path: module.path,
      code: module.code,
      Icon: module.icon,
      icon: module.icon,
      type: "root",
      order: module.order,
      childs,
    });
  }

  return {
    modules: result,
    privilege: {
      _id: privilege._id,
      name: privilege.name,
      code: privilege.code,
      superAdmin: privilege.superAdmin,
    },
  };
};

const apiMenuPaths = {
  "/api/voyage": "/dashboard/voyage",
  "/api/printedqr": "/dashboard/allproduct",
  "/api/savedcode": "/dashboard/customercode",
  "/api/billoflading": "/dashboard/allbill",
  "/api/container-cost": "/dashboard/container-cost",
  "/api/companycode": "/dashboard/clients",
  "/api/branch": "/dashboard/branches",
  "/api/goni": "/dashboard/packages",
  "/api/package": "/dashboard/packages",
  "/api/app": "/dashboard/app-images",
  "/api/sea-voyage": "/dashboard/sea-voyage",
  "/api/sea-container": "/dashboard/sea-voyage",
  "/api/line": "/dashboard/lines",
  "/api/container-company": "/dashboard/lines",
  "/api/sea-batch": "/dashboard/received-data",
  "/api/sea-batch-assignment": "/dashboard/received-data",
  "/api/product-type": "/dashboard/product-type",
  "/api/user-activity": "/dashboard/user-activities",
  "/api/airline": "/dashboard/airlines",
  "/api/airport": "/dashboard/airports",
  "/api/dashboard": "/dashboard/analytics",
  "/api/module": "/dashboard/rules",
  "/api/privilege": "/dashboard/rules",
};

export const resolveRequestMenuPath = (req) => {
  if (req.baseUrl === "/api/voyage" && req.path === "/dashboard") return "/dashboard/air-dashboard";
  if (req.baseUrl === "/api/sea-voyage" && req.path === "/dashboard") return "/dashboard/sea-dashboard";
  if (req.baseUrl === "/api/branch" && req.path === "/all-admins") return "/dashboard/administrators";
  if (req.baseUrl !== "/api/auth") return apiMenuPaths[req.baseUrl] || null;
  const path = req.path || "";
  if (path === "/create-admin") return "/dashboard/administrators";
  if (path === "/usersdata") return "/dashboard/clients";
  if (/\/register$/.test(path) || path.includes("getEmployee") || path.startsWith("/delete/") || path.startsWith("/edit/")) {
    return "/dashboard/employee";
  }
  if (path.includes("client")) return "/dashboard/clients";
  return null;
};

export const canPerformRequest = async (user, menuPath, method) => {
  if (!menuPath) return true;
  if (user?.role === "employee" || user?.role === "client") return true;
  const privilege = await resolveUserPrivilege(user);
  if (!privilege) return false;
  if (privilege.superAdmin) return true;

  const menu = await MainMenu.findOne({ path: menuPath, status: 0 }).select("_id module").lean();
  if (!menu) return false;
  const moduleEnabled = await PrivilegePermission.exists({
    privilege: privilege._id, type: 1, module: menu.module, enabled: true,
  });
  if (!moduleEnabled) return false;
  const permission = await PrivilegePermission.findOne({
    privilege: privilege._id,
    type: 2,
    mainMenu: menu._id,
    enabled: true,
  }).lean();
  const action = methodPermission[String(method || "GET").toUpperCase()] || "view";
  return Boolean(permission?.[action]);
};

export const isMasterUser = async (user) => {
  const privilege = await resolveUserPrivilege(user);
  return Boolean(privilege?.superAdmin);
};
