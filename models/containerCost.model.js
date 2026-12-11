import mongoose from "mongoose";

const containerRowSchema = new mongoose.Schema(
  {
    customerName: { type: String, trim: true, default: "" },
    loadedFrom: { type: String, trim: true, default: "" },
    containerNumber: { type: String, trim: true, default: "" },
    size: { type: String, trim: true, default: "40 FT HC" },
    dgType: { type: String, trim: true, default: "NON DG" },
    exit: { type: String, trim: true, default: "NO" },
    messina: { type: Number, default: 0 },
    messinaDgCharge: { type: Number, default: 0 },
    mapMosaco: { type: Number, default: 0 },
    croCharges: { type: Number, default: 0 },
    acceptanceNominationCharges: { type: Number, default: 0 },
    exportThc: { type: Number, default: 0 },
    apolCharges: { type: Number, default: 0 },
    oblCharges: { type: Number, default: 0 },
    aswaqLaborBill: { type: Number, default: 0 },
    bikeTaxi: { type: Number, default: 0 },
    incDxbDgSticker: { type: Number, default: 0 },
    hattahClearance: { type: Number, default: 0 },
    exitChargesExtraOman: { type: Number, default: 0 },
    waitingTollCharge: { type: Number, default: 0 },
    roadTransport: { type: Number, default: 0 },
  },
  { _id: false }
);

const extraChargeSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, default: "" },
    amount: { type: Number, default: 0 },
  },
  { _id: false }
);

const containerCostSchema = new mongoose.Schema(
  {
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    seaVoyageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SeaVoyage",
      default: null,
    },
    title: { type: String, required: true, trim: true },
    voyageName: { type: String, trim: true, default: "" },
    portName: { type: String, trim: true, default: "SOHAR" },
    containers: { type: [containerRowSchema], default: [] },
    extraCharges: {
      type: [extraChargeSchema],
      default: [
        { label: "BILL OF LADING & BL SURRENDER", amount: 0 },
        { label: "ADDITIONAL CHARGE - FROM SOHAR PORT", amount: 0 },
        { label: "CANCELLATION CHARGES", amount: 0 },
      ],
    },
  },
  { timestamps: true }
);

containerCostSchema.index({ branchId: 1, createdAt: -1 });

const ContainerCost = mongoose.model("ContainerCost", containerCostSchema);

export default ContainerCost;
