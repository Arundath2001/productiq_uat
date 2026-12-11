import { PaginationSection } from "../../components/TwdTable/PaginationSection";
import SeaListSkeleton from "../../components/SeaListSkeleton";
import PageHeader from "../../components/PageHeader";
import { useAuthStore } from "../../store/useAuthStore";
import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import ConfirmAlert from "../../components/ConfirmAlert";
import { useContainerCompanyStore } from "../../store/useContainerCompany";
import CreateContainerCompanyForm from "../../components/CreateContainerCompanyForm";

const ContainerCompanies = () => {
  const {
    containerCompanies,
    containerCompanyLoading,
    containerCompanyError,
    isCreating,
    isDeleting,
    getContainerCompanies,
    createContainerCompany,
    paginationData,
    deleteContainerCompany,
  } = useContainerCompanyStore();

  const { authUser } = useAuthStore();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");

  const { lineId } = useParams();

  const [showCreateContainerCompany, setShowCreateContainerCompany] =
    useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectedContainerCompanyId, setSelectedContainerCompanyId] =
    useState(null);
  const [selectedConatinerCompanyName, setSelectedConatinerCompanyName] =
    useState(null);

  useEffect(() => { setPage(1); }, [authUser?.branchId, lineId]);
  useEffect(() => {
    const controller = new AbortController();
    if (authUser?.branchId && lineId) getContainerCompanies(authUser.branchId, lineId, { page, limit, search: searchQuery }, controller.signal);
    return () => controller.abort();
  }, [authUser?.branchId, lineId, page, limit, searchQuery, getContainerCompanies]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const handleShowDeleteConfirm = (contnrCmpId, contnrCmpName) => {
    setShowDeleteConfirm(true);
    setSelectedContainerCompanyId(contnrCmpId);
    setSelectedConatinerCompanyName(contnrCmpName);
  };

  const handleDeleteContainerCompany = async () => {
    try {
      if (selectedContainerCompanyId) {
        const result = await deleteContainerCompany(selectedContainerCompanyId);
        if (result.success) {
          setShowDeleteConfirm(false);
          const nextPage = Math.min(page, Math.max(1, Math.ceil((paginationData.totalItems - 1) / limit)));
          if (nextPage !== page) setPage(nextPage);
          else await getContainerCompanies(authUser.branchId, lineId, { page, limit, search: searchQuery });
        }
      }
    } catch (error) { console.error("Failed to delete record:", error); }
  };

  const handleCreateContainerCompany = () => {
    setShowCreateContainerCompany(true);
  };

  const renderContent = () => {
    if (containerCompanyLoading) return <SeaListSkeleton limit={limit} label="Loading container companies" />;
    if (containerCompanyError) return <p role="alert" className="mt-4 text-sm text-red-600">{containerCompanyError}</p>;
    if (!containerCompanies.length) return <p className="py-12 text-center text-sm text-gray-500">No container companies match your search.</p>;

    return (
      <div className="mt-4">
        {containerCompanies.map((cntrCmpny) => (
          <div
            key={cntrCmpny._id}
            className="bg-white p-4 rounded-xl shadow-sm hover:shadow-gray-500 flex justify-between items-center px-4 py-4 mb-2.5"
          >
            <p className="text-sm font-semibold text-gray-800">
              {cntrCmpny.containerCompanyName}
            </p>

            <div className="flex gap-3 items-center">
              <p className="text-[12px] text-gray-500">
                Created Date : {formatDate(cntrCmpny.createdAt)}
              </p>

              <div
                onClick={() =>
                  handleShowDeleteConfirm(
                    cntrCmpny._id,
                    cntrCmpny.containerCompanyName,
                  )
                }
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
          mainHead="Created container-company"
          subText={`${paginationData.totalItems} ${
            paginationData.totalItems > 1 ? "companies" : "company"
          } `}
          searchQuery={searchQuery}
          setSearchQuery={(value) => { setSearchQuery(value); setPage(1); }}
          onCreate={handleCreateContainerCompany}
          createButtonText="Create Container Company"
        />
      </div>
      {renderContent()}

      <div className="mt-4">
        <PaginationSection count={paginationData.totalItems} currentPage={page} totalPages={paginationData.totalPages}
          limit={limit} visibleCount={containerCompanies.length} setPage={setPage}
          setLimit={(value) => { setLimit(value); setPage(1); }} loading={containerCompanyLoading} />
      </div>

      {showCreateContainerCompany && (
        <CreateContainerCompanyForm
          onCreateContainerCompany={(data) => createContainerCompany(data, { page, limit, search: searchQuery })}
          setShowCreateContainerCompany={setShowCreateContainerCompany}
          isCreating={isCreating}
          lineId={lineId}
        />
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo={`Do you want to delete container-company ${selectedConatinerCompanyName} ?`}
            handleClose={() => setShowDeleteConfirm(false)}
            handleSubmit={handleDeleteContainerCompany}
            isDeleting={isDeleting}
          />
        </div>
      )}
    </div>
  );
};

export default ContainerCompanies;
