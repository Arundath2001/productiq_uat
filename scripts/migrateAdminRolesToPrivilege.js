import "dotenv/config";
import mongoose from "mongoose";
import { connectDb } from "../lib/db.js";
import Privilege from "../models/privilege.model.js";
import User from "../models/user.model.js";
import { seedPrivilegeSetup } from "../services/privilegeSeed.service.js";

const run = async () => {
  try {
    await connectDb();
    await seedPrivilegeSetup();

    const privileges = await Privilege.find({ status: 0 }).lean();
    const privilegeByCode = new Map(
      privileges.map((item) => [String(item.code || "").trim().toLowerCase(), item._id])
    );

    const usersWithAdminRoles = await User.collection
      .find({ adminRoles: { $exists: true } })
      .project({ _id: 1, username: 1, role: 1, adminRoles: 1, privilege: 1 })
      .toArray();

    let migratedPrivilegeCount = 0;
    let unsetAdminRolesCount = 0;
    const skippedMissingPrivilege = [];

    for (const user of usersWithAdminRoles) {
      const updateOps = { $unset: { adminRoles: "" } };

      if (!user.privilege && Array.isArray(user.adminRoles) && user.adminRoles.length > 0) {
        const legacyCode = String(user.adminRoles[0] || "").trim().toLowerCase();
        const privilegeId = privilegeByCode.get(legacyCode);
        if (privilegeId) {
          updateOps.$set = { privilege: privilegeId };
          migratedPrivilegeCount += 1;
        } else if (user.role === "admin") {
          skippedMissingPrivilege.push({
            _id: String(user._id),
            username: user.username,
            adminRoles: user.adminRoles,
          });
        }
      }

      await User.collection.updateOne({ _id: user._id }, updateOps);
      unsetAdminRolesCount += 1;
    }

    console.log("Migration complete:");
    console.log(`- Users processed (adminRoles removed): ${unsetAdminRolesCount}`);
    console.log(`- Users assigned privilege from adminRoles[0]: ${migratedPrivilegeCount}`);
    if (skippedMissingPrivilege.length > 0) {
      console.warn(
        "- Admin users without matching Privilege code (assign manually in Admin Management):",
        skippedMissingPrivilege
      );
    }
  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
