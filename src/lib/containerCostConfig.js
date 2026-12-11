export const EXPENSE_FIELDS = [
  { key: "messina", label: "MESSINA", alwaysYellow: true },
  { key: "messinaDgCharge", label: "MESSINA DG CHARGE" },
  { key: "mapMosaco", label: "MAP / MOSACO" },
  { key: "croCharges", label: "CRO CHARGES" },
  { key: "acceptanceNominationCharges", label: "ACCEPTANCE + NOMINATION CHARGES" },
  { key: "exportThc", label: "EXPORT THC" },
  { key: "apolCharges", label: "APOL (TLUC,ED, GATEPASS)" },
  { key: "oblCharges", label: "OBL CHARGES" },
  { key: "aswaqLaborBill", label: "ASWAQ LABOR / CAR LOADING BILL" },
  { key: "bikeTaxi", label: "BIKE TAXI" },
  { key: "incDxbDgSticker", label: "INC DXB + DG STICKER" },
  { key: "hattahClearance", label: "HATTAH CLEARANCE" },
  { key: "exitChargesExtraOman", label: "EXIT CHARGES EXTRA FROM OMAN", highlightNonZero: true },
  { key: "waitingTollCharge", label: "WAITING CHARGE + TOLL CHARGE", highlightNonZero: true },
  { key: "roadTransport", label: "ROAD TRANSPORT" },
];

export const DEFAULT_EXTRA_CHARGES = [
  { label: "BILL OF LADING & BL SURRENDER", amount: 0 },
  { label: "ADDITIONAL CHARGE - FROM SOHAR PORT", amount: 0 },
  { label: "CANCELLATION CHARGES", amount: 0 },
];

export const createEmptyContainerRow = () => ({
  customerName: "",
  loadedFrom: "",
  containerNumber: "",
  size: "40 FT HC",
  dgType: "NON DG",
  exit: "NO",
  messina: 0,
  messinaDgCharge: 0,
  mapMosaco: 0,
  croCharges: 0,
  acceptanceNominationCharges: 0,
  exportThc: 0,
  apolCharges: 0,
  oblCharges: 0,
  aswaqLaborBill: 0,
  bikeTaxi: 0,
  incDxbDgSticker: 0,
  hattahClearance: 0,
  exitChargesExtraOman: 0,
  waitingTollCharge: 0,
  roadTransport: 0,
});

export const toNumber = (value) => {
  const num = parseFloat(value);
  return Number.isFinite(num) ? num : 0;
};

export const getRowTotal = (row) =>
  EXPENSE_FIELDS.reduce((sum, field) => sum + toNumber(row?.[field.key]), 0);

export const getColumnTotals = (containers = [], extraCharges = []) => {
  const totals = {};
  EXPENSE_FIELDS.forEach((field) => {
    totals[field.key] = containers.reduce((sum, row) => sum + toNumber(row?.[field.key]), 0);
  });
  const extraTotal = extraCharges.reduce((sum, item) => sum + toNumber(item?.amount), 0);
  totals.messina = (totals.messina || 0) + extraTotal;
  const grandTotal = EXPENSE_FIELDS.reduce((sum, field) => sum + (totals[field.key] || 0), 0);
  return { columnTotals: totals, extraTotal, grandTotal };
};

export const formatUsd = (value) => {
  const num = toNumber(value);
  if (num === 0) return "$ -";
  return `$ ${num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatUsdAlways = (value) =>
  `$ ${toNumber(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
