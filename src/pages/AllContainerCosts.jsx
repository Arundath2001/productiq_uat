import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSpreadsheet, Pencil } from "lucide-react";
import { FaFilePdf, FaTimes, FaTrash } from "react-icons/fa";
import { PDFDownloadLink, PDFViewer } from "@react-pdf/renderer";
import PageHeader from "../components/PageHeader";
import ConfirmAlert from "../components/ConfirmAlert";
import { PaginationSection } from "../components/TwdTable/PaginationSection";
import { Skeleton } from "../components/TwdTable/ui";
import { useAuthStore } from "../store/useAuthStore";
import { useContainerCostStore } from "../store/useContainerCostStore";
import { exportContainerCostExcel } from "../lib/containerCostExcel";
import { formatUsdAlways, getColumnTotals } from "../lib/containerCostConfig";
import ContainerCostPDF from "./ContainerCostPDF";

const AllContainerCosts = () => {
  const {
    containerCosts,
    loading,
    error,
    pagination,
    getAllContainerCosts,
    deleteContainerCost,
  } = useContainerCostStore();

  const navigate = useNavigate();
  const branchId = useAuthStore((state) => state.authUser?.branchId);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [reload, setReload] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [previewSheet, setPreviewSheet] = useState(null);
  const [sheetToDelete, setSheetToDelete] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    getAllContainerCosts({ page, limit, search: searchQuery }, controller.signal).then((data) => {
      if (data && !controller.signal.aborted && data.pagination.currentPage !== page) {
        setPage(data.pagination.currentPage);
      }
    });
    return () => controller.abort();
  }, [page, limit, searchQuery, branchId, reload, getAllContainerCosts]);

  const handleConfirmDelete = async () => {
    if (!sheetToDelete) return;
    const ok = await deleteContainerCost(sheetToDelete._id);
    if (ok) {
      setSheetToDelete(null);
      setReload((v) => v + 1);
    }
  };

  return (
    <div>
      <PageHeader
        mainHead="Container Cost Sheets"
        subText={`${pagination.totalItems} ${pagination.totalItems === 1 ? "Sheet" : "Sheets"}`}
        onCreate={() => navigate("/dashboard/container-cost/create")}
        createButtonText="Create Container Cost"
        searchQuery={searchQuery}
        setSearchQuery={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
      />

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}

      {loading ? (
        <div className="mt-4 space-y-2.5">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : containerCosts.length === 0 ? (
        <div className="mt-6 rounded-xl bg-white p-12 text-center text-sm text-gray-500">
          No container cost sheets found. Click &quot;Create Container Cost&quot; to add one.
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {containerCosts.map((sheet) => {
            const { grandTotal } = getColumnTotals(sheet.containers, sheet.extraCharges);
            return (
              <div
                key={sheet._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 shadow-sm"
              >
                <div>
                  <p className="text-sm font-semibold text-gray-900">{sheet.title}</p>
                  <p className="text-xs text-gray-500">
                    {sheet.containers?.length || 0} Containers | Port: {sheet.portName || "-"} | Grand Total:{" "}
                    <span className="font-semibold text-red-600">{formatUsdAlways(grandTotal)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/container-cost/${sheet._id}/edit`)}
                    className="flex items-center gap-1 rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                    title="Edit"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => exportContainerCostExcel(sheet)}
                    className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    title="Download Excel"
                  >
                    <FileSpreadsheet size={14} />
                    Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSheet(sheet)}
                    className="flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                    title="Preview / Download PDF"
                  >
                    <FaFilePdf size={14} />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetToDelete(sheet)}
                    className="p-2 text-gray-400 hover:text-red-600 cursor-pointer"
                    title="Delete"
                  >
                    <FaTrash size={14} />
                  </button>
                </div>
              </div>
            );
          })}

          <div className="mt-4">
            <PaginationSection
              page={pagination.currentPage}
              limit={limit}
              totalCount={pagination.totalItems}
              totalPages={pagination.totalPages}
              onPageChange={setPage}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          </div>
        </div>
      )}

      {previewSheet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="flex h-[90vh] w-full max-w-6xl flex-col rounded-xl bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-semibold text-gray-800">{previewSheet.title}</h2>
              <div className="flex items-center gap-3">
                <PDFDownloadLink
                  document={<ContainerCostPDF sheetData={previewSheet} />}
                  fileName={`${(previewSheet.title || "container_cost").replace(/[<>:"/\\|?*]/g, "_")}.pdf`}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {({ loading: pdfLoading }) => (pdfLoading ? "Preparing PDF..." : "Download PDF")}
                </PDFDownloadLink>
                <button
                  type="button"
                  onClick={() => setPreviewSheet(null)}
                  className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  <FaTimes size={16} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden rounded-lg border">
              <PDFViewer width="100%" height="100%">
                <ContainerCostPDF sheetData={previewSheet} />
              </PDFViewer>
            </div>
          </div>
        </div>
      )}

      {sheetToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#B9B9B969]">
          <ConfirmAlert
            alertInfo={`Delete "${sheetToDelete.title}"?`}
            handleClose={() => setSheetToDelete(null)}
            handleSubmit={handleConfirmDelete}
          />
        </div>
      )}
    </div>
  );
};

export default AllContainerCosts;
