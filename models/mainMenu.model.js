import mongoose from "mongoose";

const mainMenuSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true },
    path: { type: String, required: true, unique: true, trim: true },
    icon: { type: String, default: "Circle" },
    order: { type: Number, default: 0 },
    status: { type: Number, enum: [0, 1], default: 0 },
    divider: { type: Boolean, default: false },
    titleMenu: { type: Boolean, default: false },
    module: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Module",
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

export default mongoose.model("MainMenu", mainMenuSchema);
