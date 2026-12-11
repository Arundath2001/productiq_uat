import { useCallback, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import toast from "react-hot-toast";
import {
  Box,
  Eye,
  Image as ImageIcon,
  Loader,
  Package,
  Search,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import ImagePreview from "../components/ImagePreview.jsx";
import TwdTable from "../components/TwdTable";
import { useTrackProduct } from "../store/useTrackProductStore.js";

function normalizeHeaderKey(key) {
  return String(key || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function pickTrackingNumber(row, fallbackKey) {
  const entries = Object.entries(row || {});
  const candidates = [
    "Tracking No.",
    "Tracking No",
    "Tracking Number",
    "trackingNumber",
    "Tracking",
    "AWB",
  ];

  for (const candidate of candidates) {
    const target = normalizeHeaderKey(candidate);
    const match = entries.find(([k]) => normalizeHeaderKey(k) === target);
    if (match && String(match[1] ?? "").trim() !== "") {
      return String(match[1]).trim();
    }
  }

  return fallbackKey ? String(row[fallbackKey] ?? "").trim() : "";
}

function parseExcelTrackingNumbers(rawRows) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) return [];

  const firstKeys = Object.keys(rawRows[0] || {});
  const fallbackTrackKey =
    firstKeys.find((k) => /track/i.test(k)) || firstKeys[0] || "";

  const unique = new Set();
  for (const row of rawRows) {
    const tn = pickTrackingNumber(row, fallbackTrackKey);
    if (tn) unique.add(tn);
  }

  return Array.from(unique);
}

function parseTokens(input) {
  return [
    ...new Set(
      String(input || "")
        .split(/[\s,;\n\r]+/)
        .map((t) => t.trim())
        .filter(Boolean)
    ),
  ];
}

function formatDate(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
    timeZone: "Asia/Dubai",
  });
}

const TrackProduct = () => {
  const fileInputRef = useRef(null);

  const [selectedNumbers, setSelectedNumbers] = useState([]);
  const [inputText, setInputText] = useState("");
  const [trackedNumbers, setTrackedNumbers] = useState([]);
  const [dbResultsByTracking, setDbResultsByTracking] = useState({});
  const [hasChecked, setHasChecked] = useState(false);

  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedProductCode, setSelectedProductCode] = useState(null);
  const [selectedQuantityNumber, setSelectedQuantityNumber] = useState(null);

  const [tableQuery, setTableQuery] = useState({
    filters: {},
    page: 1,
    limit: 50,
    sort: {},
  });

  const { checkBulkTrackingStatus, isBulkLoading } = useTrackProduct();

  const runSearch = useCallback(
    async (numbers) => {
      const clean = [
        ...new Set(
          (numbers || []).map((n) => String(n || "").trim()).filter(Boolean)
        ),
      ];

      if (clean.length === 0) return;

      setTrackedNumbers(clean);
      setHasChecked(false);

      try {
        const res = await checkBulkTrackingStatus(clean);
        const grouped = {};
        for (const product of res?.result || []) {
          const tn = product.trackingNumber;
          if (!grouped[tn]) grouped[tn] = [];
          grouped[tn].push(product);
        }
        setDbResultsByTracking(grouped);
        setHasChecked(true);
      } catch {
        setHasChecked(true);
      }
    },
    [checkBulkTrackingStatus]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    const extraTokens = parseTokens(inputText);
    const merged = [...new Set([...selectedNumbers, ...extraTokens])];
    if (merged.length === 0) return;

    if (extraTokens.length > 0) {
      setSelectedNumbers(merged);
      setInputText("");
    }

    await runSearch(merged);
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (val.includes(",")) {
      const parts = val.split(",");
      const remainder = parts.pop() || "";
      const committed = parseTokens(parts.join(","));
      if (committed.length > 0) {
        setSelectedNumbers((prev) => [...new Set([...prev, ...committed])]);
      }
      setInputText(remainder.trimStart());
    } else {
      setInputText(val);
    }
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "Backspace" && !inputText && selectedNumbers.length > 0) {
      const next = selectedNumbers.slice(0, -1);
      setSelectedNumbers(next);
      if (trackedNumbers.length > 0) {
        setTrackedNumbers((prev) => prev.filter((item) => next.includes(item)));
      }
    }
  };

  const handlePaste = (e) => {
    const text = e.clipboardData?.getData("text");
    if (text && /[,;\n\r]/.test(text)) {
      e.preventDefault();
      const pasted = parseTokens(text);
      if (pasted.length > 0) {
        setSelectedNumbers((prev) => [...new Set([...prev, ...pasted])]);
      }
    }
  };

  const removeBubble = (tn) => {
    setSelectedNumbers((prev) => prev.filter((item) => item !== tn));
    setTrackedNumbers((prev) => prev.filter((item) => item !== tn));
  };

  const handleClearAll = () => {
    setSelectedNumbers([]);
    setInputText("");
    setTrackedNumbers([]);
    setDbResultsByTracking({});
    setHasChecked(false);
  };

  const handleFileUpload = async (file) => {
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        toast.error("No sheets found in uploaded file");
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawJson = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      const parsed = parseExcelTrackingNumbers(rawJson);

      if (parsed.length === 0) {
        toast.error("No tracking numbers found in the uploaded file");
        return;
      }

      setSelectedNumbers(parsed);
      setInputText("");
      await runSearch(parsed);
    } catch (error) {
      console.error("Failed to parse file:", error);
      toast.error("Failed to read Excel/CSV file");
    }
  };

  const onFileInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
    e.target.value = "";
  };

  const handleShowImagePreview = useCallback((product) => {
    const imageData = product.images || product.image;
    setSelectedImage(imageData);
    setSelectedProductCode(product.productCode);
    setSelectedQuantityNumber(product.quantityNumber);
    setShowImageModal(true);
  }, []);

  const allRows = useMemo(() => {
    return trackedNumbers.map((tn) => {
      const matchedList = dbResultsByTracking[tn] || [];
      const primary = matchedList[0] || null;
      const isReceived = matchedList.length > 0;
      const isExported = primary?.status === "completed";

      let receiveStatus;
      let statusKey;
      if (!hasChecked && !isReceived) {
        receiveStatus = { label: "Checking...", color: "neutral" };
        statusKey = "unchecked";
      } else if (!isReceived) {
        receiveStatus = { label: "Not Received", color: "error" };
        statusKey = "not_received";
      } else if (isExported) {
        receiveStatus = { label: "Exported", color: "info" };
        statusKey = "exported";
      } else {
        receiveStatus = { label: "Received", color: "success" };
        statusKey = "received";
      }

      const isReceivedBadge =
        !hasChecked && !isReceived
          ? { label: "-", color: "neutral" }
          : isReceived
            ? { label: "Received", color: "success" }
            : { label: "Not Received", color: "error" };

      return {
        _id: tn,
        trackingNumber: tn,
        statusKey,
        isReceived,
        receiveStatus,
        isReceivedBadge,
        productCode: primary?.productCode || "",
        sequenceNumber: primary?.sequenceNumber ?? "",
        voyageNumber: primary?.voyageNumber || "",
        weight: primary?.weight ?? "",
        clientCompany: primary?.clientCompany || "",
        uploadedDate: primary?.uploadedDate || "",
        exportedDate: primary?.exportedDate || "",
        primaryProduct: primary,
      };
    });
  }, [trackedNumbers, dbResultsByTracking, hasChecked]);

  const filteredRows = useMemo(() => {
    const filters = tableQuery.filters || {};
    const search = String(filters.search || "").toLowerCase().trim();
    const statusFilter = filters.statusKey;

    let list = allRows.filter((row) => {
      if (statusFilter && row.statusKey !== statusFilter) return false;

      if (search) {
        const haystack = [
          row.trackingNumber,
          row.productCode,
          row.voyageNumber,
          row.clientCompany,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }

      return true;
    });

    const sortBy = tableQuery.sort?.sortBy;
    const sortDir = tableQuery.sort?.sortByIn;
    if (sortBy) {
      list = [...list].sort((a, b) => {
        const va =
          typeof a[sortBy] === "object" && a[sortBy] !== null
            ? a[sortBy].label ?? ""
            : a[sortBy] ?? "";
        const vb =
          typeof b[sortBy] === "object" && b[sortBy] !== null
            ? b[sortBy].label ?? ""
            : b[sortBy] ?? "";
        const cmp = String(va).localeCompare(String(vb), undefined, {
          numeric: true,
        });
        return sortDir === "desc" ? -cmp : cmp;
      });
    }

    return list;
  }, [allRows, tableQuery]);

  const paginatedRows = useMemo(() => {
    const page = tableQuery.page || 1;
    const limit = tableQuery.limit || 50;
    const start = (page - 1) * limit;
    return filteredRows.slice(start, start + limit);
  }, [filteredRows, tableQuery.page, tableQuery.limit]);

  const handleExportRows = (rowsToExport = filteredRows) => {
    const exportData = rowsToExport.map((row, idx) => ({
      "#": idx + 1,
      "Tracking No.": row.trackingNumber,
      "Received Or Not": row.isReceived ? "Received" : "Not Received",
      Status: row.receiveStatus?.label || "-",
      "Product Code": row.productCode || "-",
      Quantity: row.sequenceNumber || "-",
      Voyage: row.voyageNumber || "-",
      Weight: row.weight || "-",
      Company: row.clientCompany || "-",
      "Received Date": row.uploadedDate ? formatDate(row.uploadedDate) : "-",
      "Exported Date": row.exportedDate ? formatDate(row.exportedDate) : "-",
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Tracking Status");
    XLSX.writeFile(wb, "tracking-status.xlsx");
  };

  const columns = useMemo(
    () => [
      {
        label: "Tracking No.",
        field: "trackingNumber",
        type: "id",
        copy: true,
        highlight: true,
        enableSorting: true,
      },
      {
        label: "Product Code",
        field: "productCode",
        enableHiding: true,
        enableSorting: true,
      },
      {
        label: "Qty",
        field: "sequenceNumber",
        enableHiding: true,
        enableSorting: true,
      },
      {
        label: "Voyage",
        field: "voyageNumber",
        enableHiding: true,
        enableSorting: true,
      },
      {
        label: "Weight",
        field: "weight",
        enableHiding: true,
        enableSorting: true,
      },
      {
        label: "Company",
        field: "clientCompany",
        enableHiding: true,
        enableSorting: true,
      },
      {
        label: "Received Date",
        field: "uploadedDate",
        type: "date",
        enableHiding: true,
        enableSorting: true,
      },
      {
        label: "Exported Date",
        field: "exportedDate",
        type: "date",
        enableHiding: true,
        defaultHiding: true,
        enableSorting: true,
      },
      {
        label: "Status",
        field: "receiveStatus",
        type: "badge",
        enableSorting: true,
        className: "text-center",
      },
      {
        label: "Actions",
        field: "actions",
        actions: [
          {
            tooltip: true,
            tooltipContent: "View Image",
            icon: <ImageIcon className="h-3.5 w-3.5" />,
            hidden: ({ doc }) => {
              const p = doc?.primaryProduct;
              return !(
                p?.image ||
                (Array.isArray(p?.images) && p.images.length > 0)
              );
            },
            onClick: ({ doc }) => {
              if (doc?.primaryProduct) {
                handleShowImagePreview(doc.primaryProduct);
              }
            },
          },
          {
            tooltip: true,
            tooltipContent: "View Details",
            icon: <Eye className="h-3.5 w-3.5" />,
            drawer: true,
            children: ({ doc }) => {
              const p = doc.primaryProduct;
              const pkg = p?.packageDetails;

              return (
                <div className="space-y-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                      Tracking Details
                    </p>
                    <h3 className="mt-1 font-mono text-lg font-bold text-blue-600">
                      {doc.trackingNumber}
                    </h3>
                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${doc.isReceived
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                          }`}
                      >
                        {doc.isReceived ? "Received" : "Not Received"}
                      </span>
                      <span className="text-xs text-slate-500">
                        ({doc.receiveStatus?.label})
                      </span>
                    </div>
                  </div>

                  {p ? (
                    <>
                      <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-2.5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
                          Product Information
                        </p>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div>
                            <p className="text-slate-400">Product Code</p>
                            <p className="font-semibold text-slate-800">
                              {p.productCode}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Quantity No.</p>
                            <p className="font-semibold text-slate-800">
                              {p.sequenceNumber}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Voyage</p>
                            <p className="font-semibold text-slate-800">
                              {p.voyageNumber}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Weight</p>
                            <p className="font-semibold text-slate-800">
                              {p.weight} kg
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Company</p>
                            <p className="font-semibold text-slate-800">
                              {p.clientCompany || "-"}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Uploaded By</p>
                            <p className="font-semibold text-slate-800">
                              {p.uploadedBy?.username || "-"}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Received Date</p>
                            <p className="font-semibold text-slate-800">
                              {formatDate(p.uploadedDate)}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-400">Exported Date</p>
                            <p className="font-semibold text-slate-800">
                              {formatDate(p.exportedDate)}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
                        <div className="flex items-center gap-2">
                          <Box className="h-4 w-4 text-indigo-500" />
                          <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                            Package Details
                          </p>
                        </div>
                        {pkg ? (
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <p className="text-slate-400">Goni Name</p>
                              <p className="font-semibold text-slate-800">
                                {pkg.goniId?.goniName || "-"}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-400">Goni Number</p>
                              <p className="font-semibold text-slate-800">
                                {pkg.goniNumber}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-400">Package Weight</p>
                              <p className="font-semibold text-slate-800">
                                {pkg.packageWeight} kg
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-400">Packaged By</p>
                              <p className="font-semibold text-slate-800">
                                {pkg.packagedBy?.username || "-"}
                              </p>
                            </div>
                            <div className="col-span-2">
                              <p className="text-slate-400">Packaged Date</p>
                              <p className="font-semibold text-slate-800">
                                {formatDate(pkg.packagedDate)}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">
                            Not yet added to any package
                          </p>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 text-xs text-rose-700">
                      This tracking number has not been received in the warehouse yet.
                    </div>
                  )}
                </div>
              );
            },
          },
        ],
      },
    ],
    [handleShowImagePreview]
  );

  const tableConfig = useMemo(
    () => ({
      columns,
      rows: paginatedRows,
    }),
    [columns, paginatedRows]
  );

  const filterActions = useMemo(
    () => [
      {
        type: "text",
        icon: Search,
        name: "search",
        placeholder: "Search tracking, code, voyage...",
      },
      {
        type: "select",
        name: "statusKey",
        title: "Status",
        options: [
          { label: "Received", value: "received" },
          { label: "Exported", value: "exported" },
          { label: "Not Received", value: "not_received" },
        ],
      },
    ],
    []
  );

  const getBubbleStyle = (tn) => {
    if (!hasChecked) return "border-blue-200 bg-blue-50 text-blue-700";
    const matched = dbResultsByTracking[tn] || [];
    if (matched.length === 0) return "border-rose-200 bg-rose-50 text-rose-700";
    if (matched[0]?.status === "completed")
      return "border-sky-200 bg-sky-50 text-sky-700";
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  };

  const hasQuery = selectedNumbers.length > 0 || inputText.trim().length > 0;

  return (
    <div>
      <div className="mb-6">
        <p className="text-2xl font-semibold mb-4 text-slate-900">
          Track Product
        </p>

        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200/80">
          <form
            onSubmit={handleSubmit}
            className="flex items-start gap-2.5"
          >
            <div className="relative flex flex-1 flex-wrap items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 max-h-36 overflow-y-auto focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
              <Search className="text-gray-400 h-4 w-4 shrink-0 mr-1" />

              {selectedNumbers.map((tn) => (
                <span
                  key={tn}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-medium ${getBubbleStyle(
                    tn
                  )}`}
                >
                  <span>{tn}</span>
                  <button
                    type="button"
                    onClick={() => removeBubble(tn)}
                    aria-label={`Remove ${tn}`}
                    className="rounded-full p-0.5 hover:bg-black/10 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              <input
                className="min-w-[180px] flex-1 bg-transparent text-sm outline-none placeholder-gray-400"
                type="text"
                placeholder={
                  selectedNumbers.length === 0
                    ? "Enter tracking number(s) separated by comma..."
                    : "Add more..."
                }
                value={inputText}
                onChange={handleInputChange}
                onKeyDown={handleInputKeyDown}
                onPaste={handlePaste}
                disabled={isBulkLoading}
              />

              {hasQuery && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  title="Clear"
                  className="p-1 hover:bg-gray-100 rounded-full transition-colors cursor-pointer shrink-0"
                >
                  <XCircle className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                </button>
              )}
            </div>

            <button
              className="inline-flex h-[44px] items-center justify-center gap-2 px-6 text-sm font-medium bg-black text-white rounded-xl hover:bg-slate-800 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed cursor-pointer shrink-0"
              type="submit"
              disabled={isBulkLoading || !hasQuery}
            >
              {isBulkLoading ? (
                <>
                  <Loader className="h-4 w-4 animate-spin" />
                  <span>Tracking...</span>
                </>
              ) : (
                <span>Track</span>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={onFileInputChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={isBulkLoading}
              onClick={() => fileInputRef.current?.click()}
              title="Upload Excel / CSV"
              aria-label="Upload Excel or CSV"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-gray-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Upload className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {trackedNumbers.length === 0 && !isBulkLoading && (
        <div className="bg-white p-8 rounded-xl text-center shadow-sm border border-slate-200/80">
          <Package className="h-14 w-14 text-gray-400 mx-auto mb-3" />
          <p className="text-lg font-medium text-gray-700 mb-1">
            Track Your Product
          </p>
          <p className="text-sm text-gray-500">
            Enter tracking number(s) separated by comma or upload an Excel / CSV file
          </p>
        </div>
      )}

      {trackedNumbers.length > 0 && (
        <TwdTable
          data={tableConfig}
          count={filteredRows.length}
          defaultLimit={50}
          loading={isBulkLoading}
          onSortChange={() => { }}
          facedFilter={filterActions}
          export={{
            label: "Export Excel",
            onExport: () => handleExportRows(filteredRows),
          }}
          handleFilterChange={(filters, page, limit, sort) => {
            setTableQuery({ filters, page, limit, sort });
          }}
        />
      )}

      {showImageModal && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-opacity-50 z-50"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.75)" }}
        >
          <ImagePreview
            selectedImage={selectedImage}
            productCode={selectedProductCode}
            quantityNumber={selectedQuantityNumber}
            onClose={() => setShowImageModal(false)}
          />
        </div>
      )}
    </div>
  );
};

export default TrackProduct;
