import mongoose from "mongoose";

const privilegeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true },
    status: { type: Number, enum: [0, 1], default: 0 },
    superAdmin: { type: Boolean, default: false },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Privilege", default: null },
  },
  { timestamps: true },
);

export default mongoose.model("Privilege", privilegeSchema);
