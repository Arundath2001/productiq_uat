import { useEffect, useMemo, useState } from "react";
import { PencilIcon, Trash2Icon } from "lucide-react";
import BranchAdminForm from "../../components/BranchAdminForm";
import PageHeader from "../../components/PageHeader";
import TwdTable from "../../components/TwdTable";
import { axiosInstance } from "../../lib/axios";

const AdminManagement = () => {
  const [showAdminForm, setShowAdminForm] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState(null);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const fetchAdmins = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get("/branch/all-admins");
      setAdmins(res.data?.admins || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, []);

  const filteredAdmins = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return admins;
    return admins.filter(
      (admin) =>
        admin.username?.toLowerCase().includes(query) ||
        admin.privilege?.name?.toLowerCase().includes(query)
    );
  }, [admins, searchQuery]);

  const paginatedAdmins = useMemo(() => {
    const start = (page - 1) * limit;
    return filteredAdmins.slice(start, start + limit);
  }, [filteredAdmins, page, limit]);

  const columns = [
    {
      field: "username",
      label: "Admin Name",
      render: ({ row }) => (
        <span className="font-medium text-gray-900">{row.original.username}</span>
      ),
    },
    {
      field: "privilege",
      label: "Privilege",
      render: ({ row }) => row.original.privilege?.name || "-",
    },
    {
      field: "access",
      label: "Access",
      render: ({ row }) => `${row.original.accessibleBranches?.length || 1} Branches`,
    },
    {
      field: "actions",
      label: "Actions",
      render: ({ row }) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingAdmin(row.original);
              setShowAdminForm(true);
            }}
            className="p-1 text-gray-400 hover:text-blue-600 transition-colors cursor-pointer"
          >
            <PencilIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="p-1 text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
          >
            <Trash2Icon className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        mainHead="Administrator Management"
        subText={`${filteredAdmins.length} ${
          filteredAdmins.length === 1 ? "Administrator" : "Administrators"
        }`}
        onCreate={() => {
          setEditingAdmin(null);
          setShowAdminForm(true);
        }}
        createButtonText="Add Administrator"
        searchQuery={searchQuery}
        setSearchQuery={(value) => {
          setSearchQuery(value);
          setPage(1);
        }}
      />

      <div className="mt-4">
        <TwdTable
          data={{ columns, rows: paginatedAdmins }}
          count={filteredAdmins.length}
          defaultLimit={limit}
          initialRender={false}
          loading={loading}
          toolbar={false}
          showViewSwitcher={false}
          onSortChange={() => {}}
          handleFilterChange={(_filters, nextPage, nextLimit) => {
            setPage(nextPage);
            setLimit(nextLimit);
          }}
        />
      </div>

      {showAdminForm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="w-full max-w-lg">
            <BranchAdminForm
              setShowAdminForm={(open) => {
                setShowAdminForm(open);
                if (!open) setEditingAdmin(null);
              }}
              isSuperAdminView={true}
              initialData={editingAdmin}
              onSuccess={() => {
                setShowAdminForm(false);
                setEditingAdmin(null);
                fetchAdmins();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminManagement;
