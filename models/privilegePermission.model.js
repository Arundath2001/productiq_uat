import mongoose from "mongoose";

const privilegePermissionSchema = new mongoose.Schema(
  {
    type: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
      description: "1 - module, 2 - main menu, 3 - sub menu",
    },
    privilege: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Privilege",
      required: true,
      index: true,
    },
    module: { type: mongoose.Schema.Types.ObjectId, ref: "Module", index: true },
    mainMenu: { type: mongoose.Schema.Types.ObjectId, ref: "MainMenu", index: true },
    subMenu: { type: mongoose.Schema.Types.ObjectId, ref: "SubMenu", index: true },
    enabled: { type: Boolean, default: false },
    create: { type: Boolean, default: false },
    view: { type: Boolean, default: false },
    edit: { type: Boolean, default: false },
    remv: { type: Boolean, default: false },
  },
  { timestamps: true },
);

privilegePermissionSchema.index(
  { privilege: 1, type: 1, module: 1, mainMenu: 1, subMenu: 1 },
  { unique: true },
);

export default mongoose.model("PrivilegePermission", privilegePermissionSchema);
