import mongoose from "mongoose";

const subMenuSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true },
    path: { type: String, required: true, unique: true, trim: true },
    icon: { type: String, default: "Circle" },
    order: { type: Number, default: 0 },
    status: { type: Number, enum: [0, 1], default: 0 },
    mainMenu: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MainMenu",
      required: true,
      index: true,
    },
  },
  { timestamps: true },
);

export default mongoose.model("SubMenu", subMenuSchema);
