import { useEffect, useState } from "react";
import { Ship } from "lucide-react";
import { useSeaVoyageStore } from "../../store/useSeaVoyageStore";
import { useAuthStore } from "../../store/useAuthStore";
import PageHeader from "../../components/PageHeader";
import CreateVoyage from "../../components/CreateVoyage";
import ConfirmAlert from "../../components/ConfirmAlert";
import { useNavigate } from "react-router-dom";
import { PaginationSection } from "../../components/TwdTable/PaginationSection";
import { Skeleton } from "../../components/TwdTable/ui";
import VoyageCard from "../../components/VoyageCard";
import EmptyState from "../../components/EmptyState";

const Shipment = () => {
  const { authUser } = useAuthStore();
  const {
    getSeaVoyages,
    seaVoyages,
    seaVoyageError,
    paginationData,
    seaVoyageLoading,
    createSeaVoyage,
    deleteSeaVoyage,
    isCreating,
    isDeleting,
    resetVoyages,
  } = useSeaVoyageStore();

  const navigate = useNavigate();

  const [showCreateSeaVoyage, setShowCreateSeaVoyage] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [selectedSeaVoyageId, setSelectedSeaVoyageId] = useState(null);
  const [selectedSeaVoyageNum, setSelectedSeaVoyageNum] = useState(null);

  const status = "pending";

  useEffect(() => {
    resetVoyages();
    setPage(1);
  }, [authUser?.branchId, resetVoyages]);

  useEffect(() => {
    if (authUser?.branchId) {
      getSeaVoyages(status, false, page, searchQuery, limit);
    }
  }, [authUser?.branchId, page, limit, searchQuery, getSeaVoyages]);

  const handleCreateSeaVoyage = () => {
    setShowCreateSeaVoyage(true);
  };

  const handleShowDeleteConfirm = (seaVoyageId, seaVoyageNumber) => {
    setShowDeleteConfirm(true);
    setSelectedSeaVoyageId(seaVoyageId);
    setSelectedSeaVoyageNum(seaVoyageNumber);
  };

  const handleDeleteSeaVoyage = async () => {
    try {
      if (selectedSeaVoyageId) {
        const result = await deleteSeaVoyage(selectedSeaVoyageId);

        if (result.success) {
          setShowDeleteConfirm(false);
          const nextPage = Math.min(page, Math.max(1, Math.ceil((paginationData.totalItems - 1) / limit)));
          if (nextPage !== page) setPage(nextPage);
          else await getSeaVoyages(status, false, page, searchQuery, limit);
        }
      }
    } catch (error) {
      console.error("Failed to delete sea voyage:", error);
    }
  };

  const handleViewClick = (seaVoageId, lineId) => {
    navigate(`/dashboard/sea-voyage/${seaVoageId}/container/${lineId}`);
  };

  const renderContent = () => {
    if (seaVoyageLoading) {
      return (
        <div className="mt-4" role="status" aria-label="Loading sea voyages">
          <span className="sr-only">Loading sea voyages...</span>
          <div aria-hidden="true">
            {Array.from({ length: Math.min(limit, 10) }, (_, index) => (
              <div key={index} className="mb-2.5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Skeleton className="size-9 shrink-0 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-48 max-w-full" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Skeleton className="hidden h-3 w-36 lg:block" />
                  <Skeleton className="h-8 w-20 rounded-xl" />
                  <Skeleton className="size-4 rounded" />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (seaVoyageError) {
      return <p role="alert" className="mt-4 text-sm text-red-600">{seaVoyageError}</p>;
    }

    if (!seaVoyageLoading && seaVoyages.length === 0) {
      return (
        <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
          <EmptyState
            Icon={Ship}
            title="No Sea voyages found"
            description={
              searchQuery
                ? "No sea voyages match your search criteria. Try adjusting your filters."
                : "Start by creating your first sea voyage to manage your shipments."
            }
          />
        </div>
      );
    }

    return (
      <div className="mt-4">
        {seaVoyages.map((voyage) => (
          <VoyageCard
            key={voyage._id}
            voyage={voyage}
            type="sea"
            onDelete={handleShowDeleteConfirm}
            onViewClick={handleViewClick}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        mainHead="Created sea-voyages"
        subText={`${paginationData?.totalItems} ${
          paginationData.totalItems > 1 ? "Voyages" : "Voyage"
        } `}
        onCreate={handleCreateSeaVoyage}
        searchQuery={searchQuery}
        setSearchQuery={(value) => { setSearchQuery(value); setPage(1); }}
      />

      <div className="flex-1">{renderContent()}</div>

      <div className="mt-4">
        <PaginationSection
          count={paginationData.totalItems}
          currentPage={page}
          totalPages={paginationData.totalPages}
          limit={limit}
          visibleCount={seaVoyages.length}
          setPage={setPage}
          setLimit={(value) => { setLimit(value); setPage(1); }}
          loading={seaVoyageLoading}
        />
      </div>

      {showCreateSeaVoyage && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <div className="bg-white p-6 rounded-xl shadow-lg w-96 relative">
            <CreateVoyage
              setShowCreateVoyage={setShowCreateSeaVoyage}
              onCreateVoyage={(voyageData) => createSeaVoyage(voyageData, { page, limit, search: searchQuery })}
              isCreating={isCreating}
              voyageType="sea"
            />
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo={`Do you want to delete sea voyage ${selectedSeaVoyageNum} ?`}
            handleClose={() => setShowDeleteConfirm(false)}
            handleSubmit={handleDeleteSeaVoyage}
            isDeleting={isDeleting}
          />
        </div>
      )}
    </div>
  );
};

export default Shipment;
