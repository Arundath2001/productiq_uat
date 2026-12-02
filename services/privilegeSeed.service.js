import Module from "../models/module.model.js";
import MainMenu from "../models/mainMenu.model.js";
import Privilege from "../models/privilege.model.js";
import PrivilegePermission from "../models/privilegePermission.model.js";
import User from "../models/user.model.js";

const modules = [
  { name: "Administration", code: "administration", path: "/dashboard/administration", icon: "ShieldCheck", order: 10 },
  { name: "Air Cargo", code: "air-cargo", path: "/dashboard/air-cargo", icon: "PlaneTakeoff", order: 20 },
  { name: "Sea Cargo", code: "sea-cargo", path: "/dashboard/sea-cargo", icon: "Ship", order: 30 },
];

const menus = [
  { name: "Analytics", code: "analytics", path: "/dashboard/analytics", icon: "BarChart3", module: "administration", order: 5 },
  { name: "Branches", code: "branches", path: "/dashboard/branches", icon: "LayoutDashboard", module: "administration", order: 10 },
  { name: "Administrators", code: "administrators", path: "/dashboard/administrators", icon: "Users", module: "administration", order: 20 },
  { name: "Clients", code: "clients", path: "/dashboard/clients", icon: "Building2", module: "administration", order: 30 },
  { name: "Customer Code", code: "customer-code", path: "/dashboard/customercode", icon: "UserPlus", module: "administration", order: 40 },
  { name: "App Images", code: "app-images", path: "/dashboard/app-images", icon: "Images", module: "administration", order: 50 },
  { name: "User Activity", code: "user-activities", path: "/dashboard/user-activities", icon: "Activity", module: "administration", order: 60 },
  { name: "Rules", code: "rules", path: "/dashboard/rules", icon: "ShieldCheck", module: "administration", order: 70 },

  { name: "Air Voyages", code: "air-voyages", path: "/dashboard/voyage", icon: "PlaneTakeoff", module: "air-cargo", order: 10 },
  { name: "Completed Voyages", code: "completed-air-voyages", path: "/dashboard/completed", icon: "CheckCircle", module: "air-cargo", order: 20 },
  { name: "Track Product", code: "track-product", path: "/dashboard/trackproduct", icon: "Truck", module: "air-cargo", order: 30 },
  { name: "All Product QR", code: "all-product-qr", path: "/dashboard/allproduct", icon: "QrCode", module: "air-cargo", order: 40 },
  { name: "Employee List", code: "employees", path: "/dashboard/employee", icon: "Users", module: "air-cargo", order: 50 },
  { name: "Packing List", code: "packing-list", path: "/dashboard/packages", icon: "Package", module: "air-cargo", order: 60 },
  { name: "Airlines", code: "airlines", path: "/dashboard/airlines", icon: "PlaneTakeoff", module: "air-cargo", order: 70 },
  { name: "Airports", code: "airports", path: "/dashboard/airports", icon: "MapPin", module: "air-cargo", order: 80 },

  { name: "Sea Voyages", code: "sea-voyages", path: "/dashboard/sea-voyage", icon: "Ship", module: "sea-cargo", order: 10 },
  { name: "Completed Voyages", code: "completed-sea-voyages", path: "/dashboard/completed-sea-voyage", icon: "CheckCircle", module: "sea-cargo", order: 20 },
  { name: "Shipping Line", code: "shipping-lines", path: "/dashboard/lines", icon: "Route", module: "sea-cargo", order: 30 },
  { name: "Received Data", code: "received-data", path: "/dashboard/received-data", icon: "File", module: "sea-cargo", order: 40 },
  { name: "Product Type", code: "product-type", path: "/dashboard/product-type", icon: "PackageCheck", module: "sea-cargo", order: 50 },
  { name: "Bill of Lading (BL)", code: "bill-of-lading", path: "/dashboard/allbill", icon: "FileText", module: "sea-cargo", order: 60 },
];

const privilegeMenus = {
  superadmin: ["analytics", "branches", "administrators", "clients", "customer-code", "app-images", "user-activities", "rules"],
  air_cargo_admin: ["air-voyages", "completed-air-voyages", "track-product", "all-product-qr", "employees", "clients", "customer-code", "packing-list", "airlines", "airports"],
  ship_cargo_admin: ["sea-voyages", "completed-sea-voyages", "shipping-lines", "received-data", "product-type", "bill-of-lading"],
  approve: ["clients", "customer-code"],
  bl: ["bill-of-lading"],
  invoice: ["bill-of-lading"],
  shipment: ["air-voyages", "completed-air-voyages"],
};

const privilegeName = (code) => code
  .split("_")
  .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
  .join(" ");

let seedPromise;

export const seedPrivilegeSetup = async () => {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    await Module.bulkWrite(modules.map((item) => ({
      updateOne: {
        filter: { code: item.code },
        update: { $setOnInsert: { ...item, status: 0 } },
        upsert: true,
      },
    })));
    const moduleDocs = await Module.find({ code: { $in: modules.map((item) => item.code) } }).lean();
    const moduleByCode = Object.fromEntries(moduleDocs.map((item) => [item.code, item]));

    await MainMenu.bulkWrite(menus.map(({ module: moduleCode, ...item }) => ({
      updateOne: {
        filter: { code: item.code },
        update: { $setOnInsert: { ...item, module: moduleByCode[moduleCode]._id, status: 0 } },
        upsert: true,
      },
    })));
    const menuDocs = await MainMenu.find({ code: { $in: menus.map((item) => item.code) } }).lean();
    const menuByCode = Object.fromEntries(menuDocs.map((item) => [item.code, item]));

    const privilegeCodes = Object.keys(privilegeMenus);
    await Privilege.bulkWrite(privilegeCodes.map((code) => ({
      updateOne: {
        filter: { code },
        update: {
          $setOnInsert: {
            name: privilegeName(code),
            code,
            status: 0,
            superAdmin: code === "superadmin",
          },
        },
        upsert: true,
      },
    })));
    const privilegeDocs = await Privilege.find({ code: { $in: privilegeCodes } }).lean();
    const privilegeByCode = Object.fromEntries(privilegeDocs.map((item) => [item.code, item]));

    const operations = [];
    for (const [privilegeCode, menuCodes] of Object.entries(privilegeMenus)) {
      const privilege = privilegeByCode[privilegeCode];
      const moduleIds = new Set();
      for (const menuCode of menuCodes) {
        const menu = menuByCode[menuCode];
        if (!menu) continue;
        moduleIds.add(String(menu.module));
        operations.push({
          updateOne: {
            filter: { privilege: privilege._id, type: 2, mainMenu: menu._id },
            update: {
              $setOnInsert: {
                privilege: privilege._id,
                type: 2,
                module: menu.module,
                mainMenu: menu._id,
                enabled: true,
                view: true,
                create: true,
                edit: true,
                remv: true,
              },
            },
            upsert: true,
          },
        });
      }
      for (const moduleId of moduleIds) {
        operations.push({
          updateOne: {
            filter: { privilege: privilege._id, type: 1, module: moduleId },
            update: {
              $setOnInsert: {
                privilege: privilege._id,
                type: 1,
                module: moduleId,
                enabled: true,
              },
            },
            upsert: true,
          },
        });
      }
    }
    if (operations.length) await PrivilegePermission.bulkWrite(operations);

    const usersWithoutPrivilege = await User.find({
      $or: [{ privilege: null }, { privilege: { $exists: false } }],
      "adminRoles.0": { $exists: true },
    }).select("_id adminRoles").lean();
    const userUpdates = usersWithoutPrivilege
      .map((user) => ({ user, privilege: privilegeByCode[user.adminRoles[0]] }))
      .filter(({ privilege }) => Boolean(privilege))
      .map(({ user, privilege }) => ({
        updateOne: {
          filter: { _id: user._id },
          update: { $set: { privilege: privilege._id } },
        },
      }));
    if (userUpdates.length) await User.bulkWrite(userUpdates);
  })().catch((error) => {
    seedPromise = null;
    throw error;
  });

  return seedPromise;
};

export default seedPrivilegeSetup;
