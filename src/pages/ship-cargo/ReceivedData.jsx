import { useCallback, useEffect, useMemo, useState } from "react";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import toast from "react-hot-toast";
import { Calendar, Container, Image, Pencil, Search, Trash2 } from "lucide-react";
import { useSeaBatch } from "../../store/useSeaBatch";
import { useAuthStore } from "../../store/useAuthStore";
import QuantityTooltip from "../../components/QuantityTooltip";
import ConfirmAlert from "../../components/ConfirmAlert";
import ReceivedEditForm from "../../components/ReceivedEditForm";
import ImagePreview from "../../components/ImagePreview";
import TwdTable from "../../components/TwdTable";
import { Badge } from "../../components/TwdTable/ui";

function formatDate(dateString) {
  if (!dateString) return "-";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "-";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

function mapSeaBatchRow(seaBatch) {
  const containers = Array.isArray(seaBatch.seaContainers)
    ? seaBatch.seaContainers
    : [];
  const assignments = Array.isArray(seaBatch.containerAssignments)
    ? seaBatch.containerAssignments
    : [];

  const totalQty = Number(seaBatch.totalQuantity) || 0;
  const loadedQty =
    seaBatch.loadedQty != null
      ? Number(seaBatch.loadedQty) || 0
      : assignments.length > 0
        ? Number(seaBatch.assignedQuantity) ||
          assignments.reduce((sum, a) => sum + (Number(a.quantityLoaded) || 0), 0)
        : Number(seaBatch.loadedQuantity) || 0;
  const remainingQty =
    seaBatch.remainingQty != null
      ? Number(seaBatch.remainingQty) || 0
      : Math.max(0, totalQty - loadedQty);

  const hasContainer =
    typeof seaBatch.hasContainer === "boolean"
      ? seaBatch.hasContainer
      : containers.length > 0 || loadedQty > 0;

  let containerState = Number(seaBatch.containerState);
  if (![1, 2, 3].includes(containerState)) {
    if (hasContainer && remainingQty > 0) containerState = 2;
    else if (hasContainer && remainingQty === 0) containerState = 3;
    else if (seaBatch.loadingStatus === "partially-loaded") containerState = 2;
    else if (seaBatch.loadingStatus === "fully-loaded") containerState = 3;
    else containerState = 1;
  }

  const assignmentStatusBadge =
    containerState === 1
      ? { label: `Not Added (0/${totalQty})`, color: "error" }
      : containerState === 2
        ? {
            label: `Partial (${loadedQty}/${totalQty} · ${remainingQty} left)`,
            color: "warning",
          }
        : { label: `Added (${loadedQty}/${totalQty})`, color: "success" };

  const containerList =
    assignments.length > 0
      ? Object.values(
          assignments.reduce((acc, item) => {
            const num = item.containerNumber || "Unknown";
            if (!acc[num]) {
              acc[num] = { containerNumber: num, quantityLoaded: 0 };
            }
            acc[num].quantityLoaded += Number(item.quantityLoaded) || 0;
            return acc;
          }, {})
        )
      : containers.map((c) => ({
          containerNumber: c.seaContainerNumber,
          quantityLoaded: null,
        }));

  return {
    ...seaBatch,
    hasContainer,
    containerState,
    totalQty,
    loadedQty,
    remainingQty,
    containerList,
    assignmentStatusBadge,
    containerNumbersText:
      containerList.length > 0
        ? containerList
            .map((c) =>
              c.quantityLoaded != null
                ? `${c.containerNumber} (${c.quantityLoaded})`
                : c.containerNumber
            )
            .join(", ")
        : "No Container",
    voyageNumbersText:
      seaBatch.voyageNumbers?.length > 0
        ? seaBatch.voyageNumbers
            .map((voyage) => voyage.seaVoyageNumber)
            .join(", ")
        : "No Voyage",
  };
}

const ReceivedData = () => {
  const {
    getSeaBatchesByBranch,
    exportSeaBatchesByBranch,
    seaBatches,
    seaBatchesLoading,
    paginationData,
    deleteSeaBatch,
    isDeleting,
    updateSeaBatch,
    isUpdating,
  } = useSeaBatch();

  const { authUser } = useAuthStore();

  const [queryParams, setQueryParams] = useState({
    search: "",
    containerState: "",
    fromDate: "",
    toDate: "",
    page: 1,
    limit: 50,
    sortBy: "",
    sortByIn: "",
  });
  const [isExporting, setIsExporting] = useState(false);

  const [showDelete, setShowDelete] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [batchId, setBatchId] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedProductCode, setSelectedProductCode] = useState(null);

  useEffect(() => {
    if (!authUser?.branchId) return;
    getSeaBatchesByBranch(
      authUser.branchId,
      queryParams.search,
      "active",
      queryParams.page,
      queryParams.limit,
      queryParams.containerState,
      queryParams.sortBy,
      queryParams.sortByIn,
      queryParams.fromDate,
      queryParams.toDate
    );
  }, [authUser?.branchId, queryParams, getSeaBatchesByBranch]);

  const handleShowDelete = useCallback((seaBatchId) => {
    setShowDelete(true);
    setBatchId(seaBatchId);
  }, []);

  const handleShowEdit = useCallback((seaBatch) => {
    setShowEdit(true);
    setBatchId(seaBatch._id);
    setSelectedBatch(seaBatch);
  }, []);

  const handleDeleteBatch = async () => {
    try {
      if (batchId) {
        const result = await deleteSeaBatch(batchId);
        if (result.success) {
          setShowDelete(false);
          setBatchId(null);
        }
      }
    } catch (error) {
      console.error("Error deleting batch:", error);
    }
  };

  const handleUpdateBatch = async (targetBatchId, formData) => {
    try {
      const updateData = {
        deliveryPaperNumber: formData.deliveryPaperNumber,
        supplierName: formData.supplierName,
        totalCBM: parseFloat(formData.totalCBM),
        itemName: formData.itemName,
        ...(formData.containerNumber && {
          seaContainers: [
            {
              seaContainerNumber: formData.containerNumber,
            },
          ],
        }),
        ...(formData.voyageNumber && {
          voyageNumbers: [
            {
              seaVoyageNumber: formData.voyageNumber,
            },
          ],
        }),
      };

      const result = await updateSeaBatch(targetBatchId, updateData);

      if (result.success) {
        setShowEdit(false);
        setBatchId(null);
        setSelectedBatch(null);
      }
    } catch (error) {
      console.error("Error updating batch:", error);
    }
  };

  const handleShowImagePreview = useCallback((seaBatch) => {
    const imageData = [
      ...(seaBatch.deliveryPaperImages || []),
      ...(seaBatch.productImages || []),
    ];
    setSelectedImage(imageData);
    setSelectedProductCode(seaBatch.productCode);
    setShowImagePreview(true);
  }, []);

  const mappedRows = useMemo(
    () => (seaBatches || []).map(mapSeaBatchRow),
    [seaBatches]
  );

  const handleExport = useCallback(async () => {
    if (!authUser?.branchId) return;
    setIsExporting(true);
    try {
      const rawList = await exportSeaBatchesByBranch(authUser.branchId, {
        search: queryParams.search,
        status: "active",
        containerState: queryParams.containerState,
        sortBy: queryParams.sortBy,
        sortByIn: queryParams.sortByIn,
        fromDate: queryParams.fromDate,
        toDate: queryParams.toDate,
      });

      const rowsToExport = rawList.map(mapSeaBatchRow);

      const labelMap = { 1: "not-added", 2: "partially-added", 3: "added" };
      const filterLabelMap = {
        1: "Not Added",
        2: "Partially Added",
        3: "Added",
      };
      const filterText = queryParams.containerState
        ? queryParams.containerState
            .split(",")
            .map((s) => filterLabelMap[s.trim()] || s.trim())
            .join(", ")
        : "All";

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Received Data", {
        views: [{ state: "frozen", ySplit: 3 }],
      });

      const columnsDef = [
        { header: "#", key: "sl", width: 6, align: "center" },
        { header: "Received Date", key: "receivedDate", width: 15, align: "center" },
        { header: "Product Code", key: "productCode", width: 18, align: "left" },
        { header: "D.No", key: "deliveryPaperNumber", width: 16, align: "left" },
        { header: "Supplier", key: "supplierName", width: 22, align: "left" },
        { header: "Container Status", key: "containerStatus", width: 18, align: "center" },
        { header: "Container Number", key: "containerNumber", width: 26, align: "left" },
        { header: "Assigned Qty", key: "assignedQty", width: 14, align: "right" },
        { header: "Remaining Qty", key: "remainingQty", width: 15, align: "right" },
        { header: "Total Qty", key: "totalQty", width: 13, align: "right" },
        { header: "Voyage Number", key: "voyageNumber", width: 22, align: "left" },
        { header: "Total CBM", key: "totalCBM", width: 13, align: "right" },
        { header: "Item Type", key: "itemType", width: 22, align: "left" },
      ];

      // Title Row (Row 1)
      worksheet.mergeCells(1, 1, 1, columnsDef.length);
      const titleCell = worksheet.getCell(1, 1);
      titleCell.value = `Received Items Report — Filter: ${filterText}`;
      titleCell.font = { name: "Calibri", size: 14, bold: true, color: { argb: "FFFFFFFF" } };
      titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
      titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      worksheet.getRow(1).height = 30;

      // Subtitle Row (Row 2)
      worksheet.mergeCells(2, 1, 2, columnsDef.length);
      const subtitleCell = worksheet.getCell(2, 1);
      subtitleCell.value = `Generated on ${new Date().toLocaleString("en-GB")}  |  Total Records: ${rowsToExport.length}`;
      subtitleCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF475569" } };
      subtitleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      subtitleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      worksheet.getRow(2).height = 22;

      // Header Row (Row 3)
      const headerRow = worksheet.getRow(3);
      headerRow.height = 26;
      columnsDef.forEach((col, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = col.header;
        cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
        cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
        cell.border = {
          top: { style: "thin", color: { argb: "FF1E40AF" } },
          bottom: { style: "medium", color: { argb: "FF1E40AF" } },
          left: { style: "thin", color: { argb: "FF3B82F6" } },
          right: { style: "thin", color: { argb: "FF3B82F6" } },
        };
      });

      const maxLengths = columnsDef.map((c) => c.width);

      // Data Rows
      let sumAssigned = 0;
      let sumRemaining = 0;
      let sumTotal = 0;
      let sumCBM = 0;

      rowsToExport.forEach((row, idx) => {
        const statusLabel =
          row.containerState === 3
            ? "Added"
            : row.containerState === 2
              ? "Partially Added"
              : "Not Added";

        const cbmVal = Number(row.totalCBM) || 0;
        sumAssigned += Number(row.loadedQty) || 0;
        sumRemaining += Number(row.remainingQty) || 0;
        sumTotal += Number(row.totalQty) || 0;
        sumCBM += cbmVal;

        const values = [
          idx + 1,
          formatDate(row.createdAt),
          row.productCode || "-",
          row.deliveryPaperNumber || "-",
          row.supplierName || "-",
          statusLabel,
          row.containerNumbersText || "No Container",
          row.loadedQty,
          row.remainingQty,
          row.totalQty,
          row.voyageNumbersText || "No Voyage",
          cbmVal,
          row.itemName || "-",
        ];

        const excelRow = worksheet.addRow(values);
        excelRow.height = 22;
        const isEven = idx % 2 === 1;

        values.forEach((val, colIdx) => {
          const cell = excelRow.getCell(colIdx + 1);
          const colDef = columnsDef[colIdx];

          const strLen = String(val ?? "").length + 4;
          if (strLen > maxLengths[colIdx]) {
            maxLengths[colIdx] = Math.min(strLen, 42);
          }

          cell.font = { name: "Calibri", size: 10, color: { argb: "FF1E293B" } };
          cell.alignment = {
            vertical: "middle",
            horizontal: colDef.align || "left",
            wrapText: true,
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FFE2E8F0" } },
            bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
            left: { style: "thin", color: { argb: "FFE2E8F0" } },
            right: { style: "thin", color: { argb: "FFE2E8F0" } },
          };

          if (colDef.key === "containerStatus") {
            const statusPalette =
              row.containerState === 3
                ? { bg: "FFDCFCE7", fg: "FF166534" }
                : row.containerState === 2
                  ? { bg: "FFFEF3C7", fg: "FF92400E" }
                  : { bg: "FFFEE2E2", fg: "FF991B1B" };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: statusPalette.bg } };
            cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: statusPalette.fg } };
          } else if (isEven) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
          }

          if (colDef.key === "totalCBM") {
            cell.numFmt = "0.00";
          } else if (["assignedQty", "remainingQty", "totalQty"].includes(colDef.key)) {
            cell.numFmt = "#,##0";
          }
        });
      });

      // Totals Summary Row
      const totalRow = worksheet.addRow([
        "",
        "",
        "TOTAL",
        "",
        "",
        "",
        "",
        sumAssigned,
        sumRemaining,
        sumTotal,
        "",
        Number(sumCBM.toFixed(2)),
        "",
      ]);
      totalRow.height = 24;
      columnsDef.forEach((colDef, colIdx) => {
        const cell = totalRow.getCell(colIdx + 1);
        cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
        cell.alignment = { vertical: "middle", horizontal: colDef.align || "left" };
        cell.border = {
          top: { style: "medium", color: { argb: "FF94A3B8" } },
          bottom: { style: "medium", color: { argb: "FF94A3B8" } },
          left: { style: "thin", color: { argb: "FFCBD5E1" } },
          right: { style: "thin", color: { argb: "FFCBD5E1" } },
        };
        if (colDef.key === "totalCBM") cell.numFmt = "0.00";
        else if (["assignedQty", "remainingQty", "totalQty"].includes(colDef.key)) {
          cell.numFmt = "#,##0";
        }
      });

      // Apply column widths & AutoFilter on header row
      columnsDef.forEach((_, idx) => {
        worksheet.getColumn(idx + 1).width = maxLengths[idx];
      });
      worksheet.autoFilter = {
        from: { row: 3, column: 1 },
        to: { row: 3, column: columnsDef.length },
      };

      const suffix = queryParams.containerState
        ? queryParams.containerState
            .split(",")
            .map((s) => labelMap[s.trim()] || s.trim())
            .join("-")
        : "all";

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      saveAs(blob, `received-data-${suffix}.xlsx`);
    } catch (error) {
      console.error("Failed to export received data:", error);
      toast.error("Failed to export Excel");
    } finally {
      setIsExporting(false);
    }
  }, [authUser?.branchId, exportSeaBatchesByBranch, queryParams]);

  const columns = useMemo(
    () => [
      {
        label: "Received Date",
        field: "createdAt",
        type: "date",
        enableSorting: true,
        enableHiding: true,
      },
      {
        label: "Product Code",
        field: "productCode",
        type: "id",
        copy: true,
        highlight: true,
        enableSorting: true,
      },
      {
        label: "D.No",
        field: "deliveryPaperNumber",
        enableSorting: true,
        enableHiding: true,
      },
      {
        label: "Supplier",
        field: "supplierName",
        enableSorting: true,
        enableHiding: true,
      },
      {
        label: "Container Status",
        field: "assignmentStatusBadge",
        type: "badge",
        enableSorting: true,
        enableHiding: true,
        className: "text-center",
      },
      {
        label: "Container Number",
        field: "containerNumbersText",
        enableSorting: true,
        enableHiding: true,
        render: ({ row }) => {
          const { containerState, containerList } = row.original;
          if (containerState === 1 || containerList.length === 0) {
            return (
              <Badge color="error" variant="soft" dot className="whitespace-nowrap">
                No Container
              </Badge>
            );
          }

          return (
            <div className="flex flex-wrap items-center gap-1">
              {containerList.map((container, idx) => (
                <Badge
                  key={`${container.containerNumber}-${idx}`}
                  color={containerState === 2 ? "warning" : "success"}
                  variant="soft"
                  dot
                  className="whitespace-nowrap"
                >
                  {container.quantityLoaded != null
                    ? `${container.containerNumber} (${container.quantityLoaded})`
                    : container.containerNumber}
                </Badge>
              ))}
            </div>
          );
        },
      },
      {
        label: "Voyage Number",
        field: "voyageNumbersText",
        enableSorting: true,
        enableHiding: true,
      },
      {
        label: "Total Qty",
        field: "totalQuantity",
        enableSorting: true,
        enableHiding: true,
        render: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-800">
              {row.original.totalQuantity ?? "-"}
            </span>
            <QuantityTooltip quantityTypes={row.original.quantityTypes} />
          </div>
        ),
      },
      {
        label: "Total CBM",
        field: "totalCBM",
        enableSorting: true,
        enableHiding: true,
      },
      {
        label: "Item Type",
        field: "itemName",
        enableSorting: true,
        enableHiding: true,
      },
      {
        label: "Actions",
        field: "actions",
        actions: [
          {
            tooltip: true,
            tooltipContent: "View Images",
            icon: <Image className="h-3.5 w-3.5 text-slate-600" />,
            onClick: ({ doc }) => handleShowImagePreview(doc),
          },
          {
            tooltip: true,
            tooltipContent: "Edit",
            icon: <Pencil className="h-3.5 w-3.5 text-slate-600" />,
            onClick: ({ doc }) => handleShowEdit(doc),
          },
          {
            tooltip: true,
            tooltipContent: "Delete",
            icon: <Trash2 className="h-3.5 w-3.5 text-rose-500" />,
            onClick: ({ doc }) => handleShowDelete(doc._id),
          },
        ],
      },
    ],
    [handleShowDelete, handleShowEdit, handleShowImagePreview]
  );

  const tableConfig = useMemo(
    () => ({
      columns,
      rows: mappedRows,
    }),
    [columns, mappedRows]
  );

  const filterActions = useMemo(
    () => [
      {
        type: "text",
        icon: Search,
        name: "search",
        placeholder: "Search code, D.No, supplier, container...",
      },
      {
        type: "select",
        icon: Container,
        name: "containerState",
        title: "Container",
        isMulti: true,
        options: [
          { label: "Not Added", value: "1" },
          { label: "Partially Added", value: "2" },
          { label: "Added", value: "3" },
        ],
      },
      {
        type: "date",
        icon: Calendar,
        name: "dateRange",
        title: "Received Date",
        options: { mode: "range" },
      },
    ],
    []
  );

  const totalItems = paginationData?.totalItems || 0;

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <h1 className="text-black font-medium text-base px-1.5">
          Received items
        </h1>
        <p className="text-xs text-blue-500 font-medium">
          {totalItems} {totalItems === 1 ? "item" : "items"}
        </p>
      </div>

      <TwdTable
        data={tableConfig}
        count={totalItems}
        defaultLimit={50}
        initialRender={false}
        loading={seaBatchesLoading}
        onSortChange={() => {}}
        facedFilter={filterActions}
        export={{
          label: "Export Excel",
          exporting: isExporting,
          onExport: handleExport,
        }}
        handleFilterChange={(filters, page, limit, sort) => {
          const rawState = filters?.containerState;
          const containerState = Array.isArray(rawState)
            ? rawState.join(",")
            : rawState || "";

          setQueryParams({
            search: filters?.search || "",
            containerState,
            fromDate: filters?.dateRange?.from || "",
            toDate: filters?.dateRange?.to || "",
            page: page || 1,
            limit: limit || 50,
            sortBy: sort?.sortBy || "",
            sortByIn: sort?.sortByIn || "",
          });
        }}
      />

      {showDelete && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="Do you want to delete this batch ?"
            handleClose={() => setShowDelete(false)}
            handleSubmit={handleDeleteBatch}
            isDeleting={isDeleting}
          />
        </div>
      )}

      {showEdit && selectedBatch && (
        <ReceivedEditForm
          batchId={batchId}
          batchData={selectedBatch}
          onClose={() => {
            setShowEdit(false);
            setBatchId(null);
            setSelectedBatch(null);
          }}
          onSave={handleUpdateBatch}
          isUpdating={isUpdating}
        />
      )}

      {showImagePreview && (
        <div
          className="fixed inset-0 flex items-center justify-center bg-opacity-50 z-50"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.75)" }}
        >
          <ImagePreview
            selectedImage={selectedImage}
            productCode={selectedProductCode}
            onClose={() => setShowImagePreview(false)}
          />
        </div>
      )}
    </div>
  );
};

export default ReceivedData;
