import mongoose from "mongoose";
import MainMenu from "../models/mainMenu.model.js";
import Module from "../models/module.model.js";
import Privilege from "../models/privilege.model.js";
import PrivilegePermission from "../models/privilegePermission.model.js";
import SubMenu from "../models/subMenu.model.js";
import User from "../models/user.model.js";
import { getAllowedNavigation } from "../services/privilege.service.js";

const isObjectId = (value) => mongoose.isValidObjectId(value);
const booleanFields = ["enabled", "view", "create", "edit", "remv"];

const publicUser = (user, privilege) => ({
  _id: user._id,
  username: user.username,
  companyCode: user.companyCode,
  role: user.role,
  adminRoles: user.adminRoles,
  position: user.position,
  phoneNumber: user.phoneNumber,
  email: user.email,
  branchId: user.branchId?._id || user.branchId,
  branchName: user.branchId?.branchName,
  accessibleBranches: user.accessibleBranches,
  privilege,
});

export const allowed = async (req, res) => {
  try {
    const access = await getAllowedNavigation(req.user);
    res.status(200).json({
      user: publicUser(req.user, access.privilege),
      modules: access.modules,
    });
  } catch (error) {
    console.error("Error building allowed navigation:", error);
    res.status(500).json({ message: "Unable to load allowed navigation" });
  }
};

export const list = async (_req, res) => {
  try {
    const data = await Privilege.find({ status: 0 }).sort({ name: 1 }).lean();
    res.status(200).json({ data });
  } catch (error) {
    res.status(500).json({ message: "Unable to load privileges" });
  }
};

export const create = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const code = String(req.body.code || "").trim().toLowerCase().replace(/\s+/g, "_");
    if (!name || !code) return res.status(400).json({ message: "Name and code are required" });
    const privilege = await Privilege.create({ name, code });
    res.status(201).json({ message: "Privilege created", data: privilege });
  } catch (error) {
    const duplicate = error?.code === 11000;
    res.status(duplicate ? 409 : 500).json({ message: duplicate ? "Privilege code already exists" : "Unable to create privilege" });
  }
};

export const update = async (req, res) => {
  try {
    if (!isObjectId(req.params.privilegeId)) return res.status(400).json({ message: "Invalid privilege" });
    const privilege = await Privilege.findById(req.params.privilegeId);
    if (!privilege) return res.status(404).json({ message: "Privilege not found" });
    if (privilege.superAdmin && req.body.status === 1) {
      return res.status(403).json({ message: "Super Admin privilege cannot be disabled" });
    }
    if (req.body.name !== undefined) privilege.name = String(req.body.name).trim();
    if (req.body.status !== undefined) privilege.status = Number(req.body.status);
    await privilege.save();
    res.status(200).json({ message: "Privilege updated", data: privilege });
  } catch (error) {
    res.status(500).json({ message: "Unable to update privilege" });
  }
};

export const remove = async (req, res) => {
  try {
    const privilege = await Privilege.findById(req.params.privilegeId);
    if (!privilege) return res.status(404).json({ message: "Privilege not found" });
    if (privilege.superAdmin) return res.status(403).json({ message: "Super Admin privilege cannot be removed" });
    const assigned = await User.exists({ privilege: privilege._id });
    if (assigned) return res.status(409).json({ message: "Privilege is assigned to users" });
    await PrivilegePermission.deleteMany({ privilege: privilege._id });
    await privilege.deleteOne();
    res.status(200).json({ message: "Privilege removed" });
  } catch (error) {
    res.status(500).json({ message: "Unable to remove privilege" });
  }
};

export const assignUserPrivilege = async (req, res) => {
  try {
    const { userId } = req.params;
    const { privilegeId } = req.body;
    if (!isObjectId(userId) || !isObjectId(privilegeId)) {
      return res.status(400).json({ message: "Valid user and privilege are required" });
    }
    const privilege = await Privilege.findOne({ _id: privilegeId, status: 0 });
    if (!privilege) return res.status(404).json({ message: "Privilege not found" });
    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { privilege: privilege._id } },
      { new: true },
    ).select("-password").populate("privilege", "name code superAdmin");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.status(200).json({ message: "Privilege assigned", data: user });
  } catch (error) {
    res.status(500).json({ message: "Unable to assign privilege" });
  }
};

const permissionValues = (permission) => ({
  enabled: Boolean(permission?.enabled),
  view: Boolean(permission?.view),
  create: Boolean(permission?.create),
  edit: Boolean(permission?.edit),
  remv: Boolean(permission?.remv),
});

export const rulesList = async (req, res) => {
  try {
    const privilegeId = req.query.privilege;
    if (!isObjectId(privilegeId)) return res.status(200).json({ data: [] });
    const moduleFilter = { status: 0 };
    if (isObjectId(req.query.module)) moduleFilter._id = req.query.module;

    const [modules, permissions] = await Promise.all([
      Module.find(moduleFilter).sort({ order: 1 }).lean(),
      PrivilegePermission.find({ privilege: privilegeId }).lean(),
    ]);
    const permissionKey = (type, id) => `${type}:${String(id)}`;
    const permissionMap = new Map(
      permissions.map((permission) => [
        permissionKey(
          permission.type,
          permission.type === 1 ? permission.module : permission.type === 2 ? permission.mainMenu : permission.subMenu,
        ),
        permission,
      ]),
    );

    const data = [];
    for (const module of modules) {
      const menus = await MainMenu.find({ module: module._id, status: 0 }).sort({ order: 1 }).lean();
      const mainMenus = [];
      for (const menu of menus) {
        const subMenus = await SubMenu.find({ mainMenu: menu._id, status: 0 }).sort({ order: 1 }).lean();
        mainMenus.push({
          _id: menu._id,
          name: menu.name,
          path: menu.path,
          icon: menu.icon,
          ...permissionValues(permissionMap.get(permissionKey(2, menu._id))),
          subMenus: subMenus.map((subMenu) => ({
            _id: subMenu._id,
            name: subMenu.name,
            path: subMenu.path,
            icon: subMenu.icon,
            ...permissionValues(permissionMap.get(permissionKey(3, subMenu._id))),
          })),
        });
      }
      data.push({
        _id: module._id,
        name: module.name,
        icon: module.icon,
        moduleStatus: Boolean(permissionMap.get(permissionKey(1, module._id))?.enabled),
        mainMenus,
      });
    }
    res.status(200).json({ data });
  } catch (error) {
    console.error("Error loading rules:", error);
    res.status(500).json({ message: "Unable to load rules" });
  }
};

const normalizePermission = (body) => {
  const data = {};
  for (const field of booleanFields) {
    if (typeof body[field] === "boolean") data[field] = body[field];
  }
  if (data.enabled === false) {
    data.view = false;
    data.create = false;
    data.edit = false;
    data.remv = false;
  }
  if (data.create || data.edit || data.remv) data.view = true;
  return data;
};

const enableModule = (privilegeId, moduleId) => PrivilegePermission.findOneAndUpdate(
  { privilege: privilegeId, type: 1, module: moduleId },
  { $set: { enabled: true }, $setOnInsert: { privilege: privilegeId, type: 1, module: moduleId } },
  { upsert: true, new: true },
);

const enableMenuParent = (privilegeId, moduleId, menuId) => PrivilegePermission.findOneAndUpdate(
  { privilege: privilegeId, type: 2, mainMenu: menuId },
  {
    $set: { enabled: true, view: true },
    $setOnInsert: { privilege: privilegeId, type: 2, module: moduleId, mainMenu: menuId },
  },
  { upsert: true, new: true },
);

export const updateRules = async (req, res) => {
  try {
    const { privilegeId, moduleId, menuId, subMenuId } = req.body;
    const type = Number(req.body.type);
    if (![1, 2, 3, 4].includes(type) || !isObjectId(privilegeId) || !isObjectId(moduleId)) {
      return res.status(400).json({ message: "Invalid permission payload" });
    }
    const privilege = await Privilege.findOne({ _id: privilegeId, status: 0 });
    if (!privilege) return res.status(400).json({ message: "Invalid privilege" });

    if (type === 1) {
      const enabled = Boolean(req.body.status);
      if (!enabled && req.body.fullEnable) {
        await PrivilegePermission.deleteMany({ privilege: privilegeId, module: moduleId });
      } else {
        await PrivilegePermission.findOneAndUpdate(
          { privilege: privilegeId, type: 1, module: moduleId },
          { $set: { enabled }, $setOnInsert: { privilege: privilegeId, type: 1, module: moduleId } },
          { upsert: true },
        );
      }
      if (enabled && req.body.fullEnable) {
        const menus = await MainMenu.find({ module: moduleId, status: 0 }).lean();
        for (const menu of menus) {
          await PrivilegePermission.findOneAndUpdate(
            { privilege: privilegeId, type: 2, mainMenu: menu._id },
            { $set: { module: moduleId, enabled: true, view: true, create: true, edit: true, remv: true }, $setOnInsert: { privilege: privilegeId, type: 2, mainMenu: menu._id } },
            { upsert: true },
          );
          const subMenus = await SubMenu.find({ mainMenu: menu._id, status: 0 }).lean();
          for (const subMenu of subMenus) {
            await PrivilegePermission.findOneAndUpdate(
              { privilege: privilegeId, type: 3, subMenu: subMenu._id },
              { $set: { module: moduleId, mainMenu: menu._id, enabled: true, view: true, create: true, edit: true, remv: true }, $setOnInsert: { privilege: privilegeId, type: 3, subMenu: subMenu._id } },
              { upsert: true },
            );
          }
        }
      }
    } else if (type === 2) {
      if (!isObjectId(menuId)) return res.status(400).json({ message: "Menu is required" });
      await enableModule(privilegeId, moduleId);
      const values = normalizePermission(req.body);
      await PrivilegePermission.findOneAndUpdate(
        { privilege: privilegeId, type: 2, mainMenu: menuId },
        { $set: { ...values, module: moduleId }, $setOnInsert: { privilege: privilegeId, type: 2, mainMenu: menuId } },
        { upsert: true },
      );
      if (values.enabled === false || values.view === false) {
        await PrivilegePermission.updateMany(
          { privilege: privilegeId, type: 3, mainMenu: menuId },
          { $set: { enabled: false, view: false, create: false, edit: false, remv: false } },
        );
      } else if (req.body.fullEnable) {
        const subMenus = await SubMenu.find({ mainMenu: menuId, status: 0 }).lean();
        for (const subMenu of subMenus) {
          await PrivilegePermission.findOneAndUpdate(
            { privilege: privilegeId, type: 3, subMenu: subMenu._id },
            { $set: { module: moduleId, mainMenu: menuId, enabled: true, view: true, create: true, edit: true, remv: true }, $setOnInsert: { privilege: privilegeId, type: 3, subMenu: subMenu._id } },
            { upsert: true },
          );
        }
      }
    } else if (type === 3) {
      if (!isObjectId(menuId) || !isObjectId(subMenuId)) return res.status(400).json({ message: "Menu and submenu are required" });
      await enableModule(privilegeId, moduleId);
      await enableMenuParent(privilegeId, moduleId, menuId);
      const values = normalizePermission(req.body);
      await PrivilegePermission.findOneAndUpdate(
        { privilege: privilegeId, type: 3, subMenu: subMenuId },
        { $set: { ...values, module: moduleId, mainMenu: menuId }, $setOnInsert: { privilege: privilegeId, type: 3, subMenu: subMenuId } },
        { upsert: true },
      );
    } else {
      const values = normalizePermission(req.body);
      delete values.enabled;
      await PrivilegePermission.updateMany(
        { privilege: privilegeId, module: moduleId, type: { $in: [2, 3] }, enabled: true },
        { $set: values },
      );
    }
    res.status(200).json({ message: "Permission updated" });
  } catch (error) {
    console.error("Error updating rules:", error);
    res.status(500).json({ message: "Unable to update permission" });
  }
};
