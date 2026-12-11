import { useEffect, useState } from "react";
import { useBillStore } from "../store/useBillStore";
import PageHeader from "../components/PageHeader";
import {
  FaFilePdf,
  FaTimes,
  FaTrash,
  FaFileDownload,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { PaginationSection } from "../components/TwdTable/PaginationSection";
import { Skeleton } from "../components/TwdTable/ui";
import { useAuthStore } from "../store/useAuthStore";
import toast from "react-hot-toast";
import BillOfLadingPDF from "./test";
import ConfirmAlert from "../components/ConfirmAlert";
import { Loader2 } from "lucide-react";

const AllBills = () => {
  const {
    bills, billsLoading, billsError, billsPagination,
    getAllBills,
    deleteBill,
    downloadManifest,
    manifestLoading,
    downloadMultipleManifest,
  } = useBillStore();
  const navigate = useNavigate();
  const branchId = useAuthStore((state) => state.authUser?.branchId);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [reload, setReload] = useState(0);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewBill, setPreviewBill] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [billToDelete, setBillToDelete] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [loadingBillId, setLoadingBillId] = useState(null);

  const [selectedIds, setSelectedIds] = useState(new Set());

  useEffect(() => {
    const controller = new AbortController();
    setSelectedIds(new Set());
    getAllBills({ page, limit, search: searchQuery }, controller.signal).then((data) => {
      if (data && !controller.signal.aborted && data.pagination.currentPage !== page) setPage(data.pagination.currentPage);
    });
    return () => controller.abort();
  }, [page, limit, searchQuery, branchId, reload, getAllBills]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleEditClick = (bill) => navigate(`/dashboard/allbill/${bill._id}/edit`);
  const handleShowForm = () => navigate("/dashboard/allbill/create");

  const handlePreviewOpen = (bill) => {
    setPreviewBill(bill);
    setIsPreviewOpen(true);
  };

  const handleDownloadManifest = async (bill) => {
    setLoadingBillId(bill._id);
    try {
      await downloadManifest(bill._id);
    } finally {
      setLoadingBillId(null);
    }
  };

  const handleClosePreview = () => {
    setIsPreviewOpen(false);
    setPreviewBill(null);
  };

  const handleDeleteConfirm = (id) => {
    setBillToDelete(id);
    setConfirmDelete(true);
  };

  const handleDelete = async () => {
    try {
      await deleteBill(billToDelete);
      setSelectedIds(new Set());
      setReload((value) => value + 1);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to delete bill");
    } finally {
      setConfirmDelete(false);
      setBillToDelete(null);
    }
  };

  return (
    <div className="p-4">
      <PageHeader
        mainHead="Created Bills"
        subText={`${billsPagination.totalItems} Bills`}
        title="All Bills of Lading"
        searchQuery={searchQuery}
        setSearchQuery={(value) => { setSearchQuery(value); setPage(1); }}
        onCreate={handleShowForm}
        createButtonText="Create Bill"
        showDateFilter={false}
        placeholder="Search by BL Number"
      />

      <div className="mt-4">
        {billsLoading ? (
          <div role="status" aria-label="Loading bills">
            <span className="sr-only">Loading bills...</span>
            <div aria-hidden="true">{Array.from({ length: Math.min(limit, 10) }, (_, index) => (
              <div key={index} className="mb-2.5 flex items-center justify-between gap-4 rounded-xl bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3"><Skeleton className="size-4" /><Skeleton className="h-4 w-40" /></div>
                <div className="flex items-center gap-3"><Skeleton className="hidden h-4 w-36 md:block" /><Skeleton className="h-8 w-16 rounded-xl" /><Skeleton className="h-5 w-16" /></div>
              </div>
            ))}</div>
          </div>
        ) : billsError ? (
          <div role="alert" className="p-4 text-sm text-red-600">{billsError} <button onClick={() => setReload((value) => value + 1)} className="underline">Retry</button></div>
        ) : bills.length > 0 ? (
          bills.map((bill) => (
            <div
              key={bill._id}
              className={`flex rounded-xl items-center justify-between bg-white px-4 py-2.5 mb-2.5 shadow-md
                ${
                  !bill.draft
                    ? "border-l-5 border-green-400"
                    : "border-l-5 border-yellow-400"
                }
            `}
            >
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  className="w-4 h-4 cursor-pointer"
                  onClick={(e) => e.stopPropagation()}
                  onChange={() => toggleSelect(bill._id)}
                  checked={selectedIds.has(bill._id)}
                />
                <p className="text-black text-sm">Bill No: {bill.billNo}</p>
              </div>

              <div className="flex gap-3 items-center">
                <p className="text-gray-500 text-sm">
                  Created Date:{" "}
                  {new Date(bill.createdAt).toLocaleDateString("en-GB")}
                </p>

                <div
                  onClick={() => handleEditClick(bill)}
                  className="rounded-xl border px-2.5 py-1.5 cursor-pointer"
                >
                  Edit
                </div>

                <div
                  className="cursor-pointer"
                  onClick={() => handlePreviewOpen(bill)}
                >
                  <FaFilePdf color="green" />
                </div>

                <div
                  className="cursor-pointer"
                  onClick={() => handleDownloadManifest(bill)}
                >
                  {loadingBillId === bill._id ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <FaFileDownload color="green" />
                  )}
                </div>

                <div
                  className="cursor-pointer"
                  onClick={() => handleDeleteConfirm(bill._id)}
                >
                  <FaTrash color="gray" />
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center p-4 text-gray-500">No Bills Found</div>
        )}
      </div>

      <div className="mt-4 pb-20">
        <PaginationSection count={billsPagination.totalItems} currentPage={page} totalPages={billsPagination.totalPages}
          limit={limit} visibleCount={bills.length} setPage={setPage}
          setLimit={(value) => { setLimit(value); setPage(1); }} loading={billsLoading} />
      </div>

      {selectedIds.size > 0 && (
        <div className="fixed gap-4 flex items-center bottom-10 left-1/2 z-50 bg-black text-white px-5 py-3 rounded-full shadow-2xl">
          <span className="text-sm font-medium">
            {selectedIds.size} selected
          </span>

          <div className="w-px h-4 bg-white/30" />

          <button
            onClick={clearSelection}
            className="text-sm text-gray-300 hover:text-white transition-colors"
          >
            Clear
          </button>

          <button
            onClick={() => downloadMultipleManifest([...selectedIds])}
            className="flex items-center gap-2 bg-green-500 hover:bg-green-600 disabled:opacity-60 disabled:cursor-not-allowed px-4 py-1.5 rounded-full transition-colors text-sm font-medium text-white"
            disabled={manifestLoading}
          >
            {manifestLoading ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <FaFileDownload size={13} />
            )}
            {manifestLoading ? "Downloading..." : "Download Manifest"}
          </button>
        </div>
      )}

      {isPreviewOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] z-50 overflow-y-auto">
          <div className="bg-white p-6 rounded-lg shadow-lg min-w-9/12 max-w-lg relative max-h-[100vh] overflow-y-auto">
            <button
              className="absolute top-0 right-2"
              onClick={handleClosePreview}
            >
              <FaTimes size={25} color="black" className="cursor-pointer" />
            </button>
            <BillOfLadingPDF billData={previewBill} />
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="Are you sure you want to delete this BL?"
            handleSubmit={handleDelete}
            handleClose={() => setConfirmDelete(false)}
          />
        </div>
      )}
    </div>
  );
};

export default AllBills;
