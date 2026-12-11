import { useEffect, useState } from "react";
import { useAuthStore } from "../store/useAuthStore.js";
import PageHeader from "../components/PageHeader";
import { FaPen, FaPlus, FaTrash } from "react-icons/fa";
import UserForm from "../components/UserForm.jsx";
import ConfirmAlert from "../components/ConfirmAlert.jsx";
import TwdTable from "../components/TwdTable";

const EmployeeList = () => {
  const {
    getEmployee,
    usersData,
    employeesPagination,
    deleteUser,
    authUser,
    employeesLoading,
  } = useAuthStore();
  const [showUserForm, setShowUserForm] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [tableQuery, setTableQuery] = useState({
    filters: {},
    page: 1,
    limit: 25,
    sort: {},
  });

  const [showConfirm, setShowConfirm] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);

  useEffect(() => {
    if (authUser?.branchId) {
      const { search = "" } = tableQuery.filters || {};
      getEmployee(authUser.branchId, {
        page: tableQuery.page,
        limit: tableQuery.limit,
        search,
        sortBy: tableQuery.sort?.sortBy || "createdAt",
        sortByIn: tableQuery.sort?.sortByIn || "desc",
      });
    }
  }, [authUser?.branchId, tableQuery, getEmployee]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return `${date.getDate().toString().padStart(2, "0")}-${(
      date.getMonth() + 1
    )
      .toString()
      .padStart(2, "0")}-${date.getFullYear()}`;
  };

  const handleShowForm = (user = null, changePassword = false) => {
    setSelectedUser(user ? { ...user, changePassword } : null);
    setShowUserForm(true);
  };

  const rows = usersData?.employees || [];

  const handleConfirm = (userId) => {
    setSelectedUserId(userId);
    setShowConfirm(true);
  };

  const confirmDelete = async () => {
    if (selectedUserId) {
      await deleteUser(selectedUserId, "employee");
      setShowConfirm(false);
      setSelectedUserId(null);
    }
  };

  const columns = [
    { field: "username", label: "Employee Username", enableSorting: true },
    { field: "position", label: "Position", enableSorting: true },
    {
      field: "createdAt",
      label: "Created Date",
      enableSorting: true,
      render: ({ row }) => formatDate(row.original.createdAt),
    },
    {
      field: "createdBy",
      label: "Created By",
      render: ({ row }) => row.original.createdBy?.username || "-",
    },
    {
      field: "actions",
      label: "Actions",
      render: ({ row }) => {
        const data = row.original;
        return (
          <div className="flex gap-3.5">
            <FaTrash
              className="cursor-pointer text-gray-500 hover:text-red-500 transition-colors"
              onClick={() => handleConfirm(data._id)}
            />
            <FaPen
              className="cursor-pointer text-gray-500 hover:text-blue-500 transition-colors"
              onClick={() => handleShowForm(data)}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        mainHead="Employee List"
        subText={`${employeesPagination.totalItems} Employees`}
        showSearch={false}
        showDateFilter={false}
      />

      <div className="mt-5">
        <TwdTable
          data={{ columns, rows }}
          count={employeesPagination.totalItems}
          defaultLimit={25}
          initialRender={false}
          loading={employeesLoading}
          onSortChange={() => {}}
          facedFilter={[
            { type: "text", name: "search", placeholder: "Search by employee username..." },
          ]}
          handleFilterChange={(filters, page, limit, sort) =>
            setTableQuery({ filters, page, limit, sort })
          }
        />
      </div>

      <div
        onClick={() => handleShowForm()}
        className="bg-black p-3 bottom-10 right-10 rounded-full fixed cursor-pointer"
      >
        <FaPlus size={25} color="#FFFFFF" />
      </div>

      {showUserForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <UserForm
            formTitile="ENTER EMPLOYEE DETAILS"
            role="employee"
            closeForm={setShowUserForm}
            userData={selectedUser}
          />
        </div>
      )}
      {showConfirm && (
        <div className="fixed inset-0 flex items-center justify-center bg-[#B9B9B969] bg-opacity-50 z-50">
          <ConfirmAlert
            alertInfo="You want to delete this user ?"
            handleClose={() => setShowConfirm(false)}
            handleSubmit={confirmDelete}
          />
        </div>
      )}
    </div>
  );
};

export default EmployeeList;
