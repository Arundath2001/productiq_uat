import { PaginationSection } from "../../components/TwdTable/PaginationSection";
import SeaListSkeleton from "../../components/SeaListSkeleton";
import PageHeader from "../../components/PageHeader";
import { useLineStore } from "../../store/useLineStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useEffect } from "react";
import { Eye, Trash2 } from "lucide-react";
import { useState } from "react";
import CreateLineForm from "../../components/CreateLineForm";
import ConfirmAlert from "../../components/ConfirmAlert";
import { useNavigate } from "react-router-dom";

const Lines = () => {
  const {
    lines,
    lineLoading,
    lineError,
    isCreating,
    isDeleting,
    getLines,
    createLine,
    paginationData,
    deleteLine,
  } = useLineStore();

  const { authUser } = useAuthStore();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");

  const [showCreateLine, setShowCreateLine] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedLineId, setSelectedLineId] = useState(null);
  const [selectedLineName, setSelectedLineName] = useState(null);

  const navigate = useNavigate();

  useEffect(() => { setPage(1); }, [authUser?.branchId]);
  useEffect(() => {
    const controller = new AbortController();
    if (authUser?.branchId) getLines(authUser.branchId, { page, limit, search: searchQuery }, controller.signal);
    return () => controller.abort();
  }, [authUser?.branchId, page, limit, searchQuery, getLines]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const handleShowDeleteConfirm = (lineId, lineName) => {
    setShowDeleteConfirm(true);
    setSelectedLineId(lineId);
    setSelectedLineName(lineName);
  };

  const handleDeleteLine = async () => {
    try {
      if (selectedLineId) {
        const result = await deleteLine(selectedLineId);
        if (result.success) {
          setShowDeleteConfirm(false);
          const nextPage = Math.min(page, Math.max(1, Math.ceil((paginationData.totalItems - 1) / limit)));
          if (nextPage !== page) setPage(nextPage);
          else await getLines(authUser.branchId, { page, limit, search: searchQuery });
        }
      }
    } catch (error) { console.error("Failed to delete record:", error); }
  };

  const handleCreateLine = () => {
    setShowCreateLine(true);
  };

  const handleViewClick = (lineId) => {
    navigate(`/dashboard/lines/${lineId}/container-company`);
  };

  const renderContent = () => {
    if (lineLoading) return <SeaListSkeleton limit={limit} label="Loading shipping lines" />;
    if (lineError) return <p role="alert" className="mt-4 text-sm text-red-600">{lineError}</p>;
    if (!lines.length) return <p className="py-12 text-center text-sm text-gray-500">No shipping lines match your search.</p>;

    return (
      <div className="mt-4">
        {lines.map((line) => (
          <div
            key={line._id}
            className="bg-white p-4 rounded-xl shadow-sm hover:shadow-gray-500 flex justify-between items-center px-4 py-2.5 mb-2.5"
          >
            <p className="text-sm font-semibold text-gray-800">
              {line.lineName}
            </p>

            <div className="flex gap-3 items-center">
              <p className="text-[12px] text-gray-500">
                Created Date : {formatDate(line.createdAt)}
              </p>

              <div
                onClick={() => handleViewClick(line._id)}
                className="flex text-sm items-center gap-1.5 rounded-xl border px-2 py-1.5 hover:bg-blue-50 hover:border-blue-400 hover:text-blue-600 transition-all duration-200 cursor-pointer"
              >
                <Eye size={16} />
                <span>View</span>
              </div>

              <div
                onClick={() => handleShowDeleteConfirm(line._id, line.lineName)}
              >
                <Trash2
                  size={16}
                  className="text-gray-500 hover:text-red-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div>
      <div>
        <PageHeader
          mainHead="Created Lines"
          subText={`${paginationData.totalItems} ${
            paginationData.totalItems > 1 ? "lines" : "line"
          } `}
          searchQuery={searchQuery}
          setSearchQuery={(value) => { setSearchQuery(value); setPage(1); }}
          onCreate={handleCreateLine}
          createButtonText="Create Line"
        />
      </div>
      {renderContent()}

      <div className="mt-4">
        <PaginationSection count={paginationData.totalItems} currentPage={page} totalPages={paginationData.totalPages}
          limit={limit} visibleCount={lines.length} setPage={setPage}
          setLimit={(value) => { setLimit(value); setPage(1); }} loading={lineLoading} />
      </div>

      {showCreateLine && (
        <CreateLineForm
          onCreateLine={(data) => createLine(data, { page, limit, search: searchQuery })}
          setShowCreateLine={setShowCreateLine}
          isCreating={isCreating}
        />
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo={`Do you want to delete Line ${selectedLineName} ?`}
            handleClose={() => setShowDeleteConfirm(false)}
            handleSubmit={handleDeleteLine}
            isDeleting={isDeleting}
          />
        </div>
      )}
    </div>
  );
};

export default Lines;
