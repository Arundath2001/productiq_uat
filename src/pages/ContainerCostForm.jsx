import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, Edit, FileSpreadsheet, Plus, Trash2 } from "lucide-react";
import { FaFilePdf, FaTimes } from "react-icons/fa";
import { PDFDownloadLink, PDFViewer } from "@react-pdf/renderer";
import toast from "react-hot-toast";
import InputLine from "../components/InputLine";
import SearchableDropdown from "../components/SearchableDropdown .jsx";
import { axiosInstance } from "../lib/axios";
import { useContainerCostStore } from "../store/useContainerCostStore";
import { exportContainerCostExcel } from "../lib/containerCostExcel";
import ContainerCostPDF from "./ContainerCostPDF";
import "./BillofLading.css";
import {
  createEmptyContainerRow,
  DEFAULT_EXTRA_CHARGES,
  EXPENSE_FIELDS,
  formatUsdAlways,
  getColumnTotals,
  getRowTotal,
  toNumber,
} from "../lib/containerCostConfig";

export default function ContainerCostForm({ initialData = null, onClose }) {
  const { createContainerCost, updateContainerCost, saving } = useContainerCostStore();
  const isEditing = Boolean(initialData?._id);

  const [voyages, setVoyages] = useState([]);
  const [seaVoyageId, setSeaVoyageId] = useState(
    initialData?.seaVoyageId?._id || initialData?.seaVoyageId || ""
  );
  const [title, setTitle] = useState(initialData?.title || "");
  const [voyageName, setVoyageName] = useState(initialData?.voyageName || "");
  const [portName, setPortName] = useState(initialData?.portName || "SOHAR");
  const [containers, setContainers] = useState(
    initialData?.containers?.length ? initialData.containers : [createEmptyContainerRow()]
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [extraCharges, setExtraCharges] = useState(
    initialData?.extraCharges?.length ? initialData.extraCharges : DEFAULT_EXTRA_CHARGES
  );
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  useEffect(() => {
    axiosInstance
      .get("/container-cost/voyages")
      .then(({ data }) => setVoyages(data?.voyages || []))
      .catch(() => {});
  }, []);

  const voyageOptions = voyages.map((v) => ({
    _id: v._id,
    name: `${v.seaVoyageNumber}${v.seaVoyageName ? ` - ${v.seaVoyageName}` : ""}`,
  }));
  const selectedVoyageOption = voyageOptions.find((v) => v._id === seaVoyageId) || null;

  const handleVoyageSelect = (option) => {
    if (!option?._id) {
      setSeaVoyageId("");
      return;
    }

    const selected = voyages.find((v) => v._id === option._id);
    setSeaVoyageId(option._id);
    if (selected?.seaVoyageNumber) {
      setVoyageName(selected.seaVoyageNumber);
    }
  };

  const activeRow = containers[activeIndex] || containers[0] || createEmptyContainerRow();

  const updateContainerField = (index, field, value) => {
    setContainers((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const addContainerRow = () => {
    setContainers((prev) => {
      const next = [...prev, createEmptyContainerRow()];
      setActiveIndex(next.length - 1);
      return next;
    });
  };

  const duplicateContainerRow = (index) => {
    setContainers((prev) => {
      const copy = { ...prev[index], containerNumber: "" };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      setActiveIndex(index + 1);
      return next;
    });
  };

  const removeContainerRow = (index) => {
    if (containers.length <= 1) return;
    setContainers((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      setActiveIndex((curr) => Math.min(curr, next.length - 1));
      return next;
    });
  };

  const updateExtraCharge = (index, field, value) => {
    setExtraCharges((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const addExtraCharge = () => {
    setExtraCharges((prev) => [...prev, { label: "", amount: 0 }]);
  };

  const removeExtraCharge = (index) => {
    setExtraCharges((prev) => prev.filter((_, idx) => idx !== index));
  };

  const computedTitle =
    title.trim() ||
    `${voyageName ? `${voyageName} ` : ""}TOTAL COST for ${containers.length} containers${
      portName ? ` - ${portName}` : ""
    }`;

  const sheetPayload = {
    seaVoyageId: seaVoyageId || null,
    title: computedTitle,
    voyageName: voyageName.trim(),
    portName: portName.trim(),
    containers: containers.map((row) => {
      const normalized = { ...row };
      EXPENSE_FIELDS.forEach((f) => {
        normalized[f.key] = toNumber(row[f.key]);
      });
      return normalized;
    }),
    extraCharges: extraCharges.map((item) => ({
      label: item.label || "",
      amount: toNumber(item.amount),
    })),
  };

  const { columnTotals, grandTotal } = getColumnTotals(
    sheetPayload.containers,
    sheetPayload.extraCharges
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!sheetPayload.title) {
      return toast.error("Sheet title is required");
    }
    if (isEditing) {
      await updateContainerCost(initialData._id, sheetPayload);
    } else {
      await createContainerCost(sheetPayload);
    }
    onClose?.();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {/* Section 1: Voyage & Sheet Details */}
      <fieldset disabled={saving} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <p className="bill-form-heading">Voyage &amp; Sheet Details</p>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col">
            <SearchableDropdown
              label="Sea Voyage"
              placeholder="Select Sea Voyage"
              options={voyageOptions}
              value={selectedVoyageOption}
              onSelect={handleVoyageSelect}
            />
          </div>
          <InputLine
            label="Sheet Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. MS-9 TOTAL COST for 28 containers - SOHAR"
            required
          />
          <InputLine
            label="Voyage / Reference"
            value={voyageName}
            onChange={(e) => setVoyageName(e.target.value)}
            placeholder="e.g. MS-9"
          />
          <InputLine
            label="Port Name"
            value={portName}
            onChange={(e) => setPortName(e.target.value)}
            placeholder="e.g. SOHAR"
          />
        </div>
      </fieldset>

      {/* Section 2: Active Container Expense Editor */}
      <fieldset disabled={saving} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <div>
            <p className="text-base font-semibold text-slate-800">
              Container #{activeIndex + 1} of {containers.length}
              {activeRow.containerNumber ? ` — ${activeRow.containerNumber}` : ""}
            </p>
            <p className="text-xs text-slate-500">
              Row Total:{" "}
              <span className="font-semibold text-slate-900">
                {formatUsdAlways(getRowTotal(activeRow))}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              disabled={activeIndex === 0}
              className="flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex((i) => Math.min(containers.length - 1, i + 1))}
              disabled={activeIndex >= containers.length - 1}
              className="flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => duplicateContainerRow(activeIndex)}
              className="flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <Copy size={13} /> Duplicate
            </button>
            <button
              type="button"
              onClick={addContainerRow}
              className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus size={14} /> Add Container
            </button>
          </div>
        </div>

        {/* Container Identity Fields */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <InputLine
                label="Customer Name"
                value={activeRow.customerName}
                onChange={(e) => updateContainerField(activeIndex, "customerName", e.target.value)}
                placeholder="e.g. M3839 or MIX"
              />
              <InputLine
                label="Loaded From"
                value={activeRow.loadedFrom}
                onChange={(e) => updateContainerField(activeIndex, "loadedFrom", e.target.value)}
                placeholder="e.g. WADI SIJI"
              />
              <InputLine
                label="Container Number"
                value={activeRow.containerNumber}
                onChange={(e) => updateContainerField(activeIndex, "containerNumber", e.target.value)}
                placeholder="e.g. HMCU9031070"
              />
              <InputLine
                label="Size"
                value={activeRow.size}
                onChange={(e) => updateContainerField(activeIndex, "size", e.target.value)}
                placeholder="e.g. 40 FT HC"
              />
              <div className="flex flex-col">
                <label className="text-gray-500 text-xs mb-1">DG / NON DG</label>
                <select
                  value={activeRow.dgType}
                  onChange={(e) => updateContainerField(activeIndex, "dgType", e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-blue-600 focus:outline-none"
                >
                  <option value="NON DG">NON DG</option>
                  <option value="DG">DG</option>
                </select>
              </div>
              <InputLine
                label="Exit"
                value={activeRow.exit}
                onChange={(e) => updateContainerField(activeIndex, "exit", e.target.value)}
                placeholder="YES / NO / YES [2]"
              />
            </div>

            {/* Expense in USD Fields */}
            <p className="bill-form-heading pt-1">Expense in USD</p>
            <div className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {EXPENSE_FIELDS.map((field) => {
                const val = toNumber(activeRow[field.key]);
                const isYellow = field.alwaysYellow || (field.highlightNonZero && val > 0);
                return (
                  <div key={field.key} className="flex flex-col">
                    <label className="text-gray-500 text-[11px] font-medium mb-1 truncate" title={field.label}>
                      {field.label}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={activeRow[field.key]}
                      onChange={(e) => updateContainerField(activeIndex, field.key, e.target.value)}
                      className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-right text-sm text-gray-800 focus:border-blue-600 focus:outline-none ${
                        isYellow ? "bg-yellow-100" : "bg-white"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
      </fieldset>

      {/* Container Summary List (BL Goods List style) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold text-slate-800">
          Containers Summary ({containers.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-left text-slate-600">
                <th className="border border-slate-200 px-2.5 py-2">SL</th>
                <th className="border border-slate-200 px-2.5 py-2">Customer</th>
                <th className="border border-slate-200 px-2.5 py-2">Loaded From</th>
                <th className="border border-slate-200 px-2.5 py-2">Container No</th>
                <th className="border border-slate-200 px-2.5 py-2">Size</th>
                <th className="border border-slate-200 px-2.5 py-2">DG</th>
                <th className="border border-slate-200 px-2.5 py-2">Exit</th>
                <th className="border border-slate-200 px-2.5 py-2 text-right">Messina</th>
                <th className="border border-slate-200 px-2.5 py-2 text-right">Total USD</th>
                <th className="border border-slate-200 px-2.5 py-2 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {containers.map((row, idx) => (
                <tr
                  key={idx}
                  onClick={() => setActiveIndex(idx)}
                  className={`cursor-pointer ${
                    idx === activeIndex ? "bg-blue-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <td className="border border-slate-200 px-2.5 py-2 font-medium">{idx + 1}</td>
                  <td className="border border-slate-200 px-2.5 py-2">{row.customerName || "-"}</td>
                  <td className="border border-slate-200 px-2.5 py-2">{row.loadedFrom || "-"}</td>
                  <td className="border border-slate-200 px-2.5 py-2 font-medium">{row.containerNumber || "-"}</td>
                  <td className="border border-slate-200 px-2.5 py-2">{row.size || "-"}</td>
                  <td className="border border-slate-200 px-2.5 py-2">{row.dgType}</td>
                  <td className="border border-slate-200 px-2.5 py-2">{row.exit}</td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right bg-yellow-100/70">
                    {formatUsdAlways(row.messina)}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-right font-semibold">
                    {formatUsdAlways(getRowTotal(row))}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-2 text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className="text-blue-600 hover:text-blue-800 cursor-pointer"
                        title="Edit container"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeContainerRow(idx)}
                        disabled={containers.length <= 1}
                        className="text-red-500 hover:text-red-700 disabled:opacity-30 cursor-pointer"
                        title="Remove container"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 3: Additional Charges */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-800">Additional Charges (USD)</h2>
          <button
            type="button"
            onClick={addExtraCharge}
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            <Plus size={14} />
            Add Charge
          </button>
        </div>
        <div className="space-y-2.5">
          {extraCharges.map((extra, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-3">
              <input
                value={extra.label}
                onChange={(e) => updateExtraCharge(idx, "label", e.target.value)}
                placeholder="Charge description"
                className="flex-1 min-w-60 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
              <input
                type="number"
                step="0.01"
                value={extra.amount}
                onChange={(e) => updateExtraCharge(idx, "amount", e.target.value)}
                className="w-40 rounded-lg border border-gray-300 bg-yellow-100 px-3 py-2 text-right text-sm focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => removeExtraCharge(idx)}
                className="p-2 text-gray-400 hover:text-red-600 cursor-pointer"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Summary & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="text-sm text-gray-700">
          <span className="font-medium">MESSINA Total (incl. additional charges): </span>
          <span className="font-semibold">{formatUsdAlways(columnTotals.messina)}</span>
          <span className="mx-3 text-gray-300">|</span>
          <span className="font-medium">Grand Total in USD: </span>
          <span className="text-base font-bold text-red-600">{formatUsdAlways(grandTotal)}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportContainerCostExcel(sheetPayload)}
            className="flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
          >
            <FileSpreadsheet size={16} />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => setShowPdfPreview(true)}
            className="flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 cursor-pointer"
          >
            <FaFilePdf size={16} />
            Preview / PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving..." : isEditing ? "Update Sheet" : "Save Sheet"}
          </button>
        </div>
      </div>

      {showPdfPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex h-[90vh] w-full max-w-6xl flex-col rounded-xl bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-semibold text-gray-800">{sheetPayload.title}</h2>
              <div className="flex items-center gap-3">
                <PDFDownloadLink
                  document={<ContainerCostPDF sheetData={sheetPayload} />}
                  fileName={`${sheetPayload.title.replace(/[<>:"/\\|?*]/g, "_")}.pdf`}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {({ loading }) => (loading ? "Preparing PDF..." : "Download PDF")}
                </PDFDownloadLink>
                <button
                  type="button"
                  onClick={() => setShowPdfPreview(false)}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  <FaTimes size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden rounded-lg border">
              <PDFViewer width="100%" height="100%">
                <ContainerCostPDF sheetData={sheetPayload} />
              </PDFViewer>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
