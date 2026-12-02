import mongoose from "mongoose";

const moduleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true },
    path: { type: String, required: true, unique: true, trim: true },
    icon: { type: String, default: "LayoutGrid" },
    order: { type: Number, default: 0 },
    status: { type: Number, enum: [0, 1], default: 0 },
  },
  { timestamps: true },
);

export default mongoose.model("Module", moduleSchema);
