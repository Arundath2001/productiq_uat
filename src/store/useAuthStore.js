import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js"
import toast from "react-hot-toast";
import { io } from "socket.io-client";

const BASE_URL = import.meta.env.VITE_BASE_URL;

export const useAuthStore = create((set, get) => ({
    authUser: null,
    activeRole: null,
    switchingToRole: null,
    modules: [],
    permissions: {},
    routePermissions: [],
    defaultPath: null,
    isLoadingAccess: false,
    can: (code, action = "view") => {
        const permission = get().permissions[code];
        return Boolean(permission?.enabled && permission?.[action]);
    },
    setActiveRole: (role) => set({ activeRole: role }),
    setSwitchingToRole: (role) => set({ switchingToRole: role }),
    loadAllowedNavigation: async () => {
        try {
            set({ isLoadingAccess: true });
            const res = await axiosInstance.get("/auth/check-allowed");
            const modules = res.data?.modules || [];
            const routePermissions = modules.flatMap((module) =>
                (module.childs || []).flatMap((menu) => [menu, ...(menu.childs || [])])
            );
            const permissions = Object.fromEntries(
                routePermissions.map((item) => [item.code, item.permissions || {}])
            );
            set({
                authUser: { ...get().authUser, ...res.data?.user },
                activeRole: res.data?.user?.privilege?.code || null,
                modules,
                permissions,
                routePermissions,
                defaultPath: modules[0]?.childs?.[0]?.path || null,
            });
            return res.data;
        } catch (error) {
            console.error("Error loading allowed navigation", error);
            set({ modules: [], permissions: {}, routePermissions: [], defaultPath: null });
            return null;
        } finally {
            set({ isLoadingAccess: false });
        }
    },
    
    isSwitchingBranch: false,
    switchBranch: async (branchId) => {
        const currentBranchId = get().authUser?.branchId?._id || get().authUser?.branchId;
        if (!branchId || branchId === currentBranchId || get().isSwitchingBranch) return false;
        try {
            set({ isCheckingAuth: true, isSwitchingBranch: true });
            const { data } = await axiosInstance.put(`/auth/switch-branch/${branchId}`);
            set({ authUser: { ...get().authUser, branchId: data.branchId, branchName: data.branchName } });
            await get().loadAllowedNavigation();
            toast.success("Branch switched successfully");
            return true;
        } catch (error) {
            console.error("Error switching branch:", error);
            toast.error(error.response?.data?.message || "Failed to switch branch");
            return false;
        } finally {
            set({ isCheckingAuth: false, isSwitchingBranch: false });
        }
    },


    isSigningUp: false,
    isLoggingIn: false,
    isUpdatingProfile: false,
    isApprovingClient: false,
    isRejectingClient: false,
    isResubmittingClient: false,
    usersLoading: false,
    employeesLoading: false,
    usersData: {
        employees: [],
        clients: []
    },
    employeesPagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 25,
    },
    clientsPagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 25,
    },
    clientCompanyOptions: [],
    lastEmployeeQuery: {},
    lastClientQuery: {},
    pendingClients: [],
    approvedClients: [],
    rejectedClients: [],
    socket: null,


    isCheckingAuth: true,

    checkAuth: async () => {
        try {
            const res = await axiosInstance.get("/auth/check");

            set({ authUser: res.data })
            await get().loadAllowedNavigation();

            get().connectSocket();

        } catch (error) {
            set({ authUser: null, activeRole: null, modules: [], permissions: {}, routePermissions: [], defaultPath: null })
            console.log("Error in checkAuth", error);

        } finally {
            set({ isCheckingAuth: false })
        }
    },

    login: async (data) => {
        set({ isLoggingIn: true })
        try {
            const res = await axiosInstance.post("/auth/adminlogin", data);
            set({ authUser: res.data });
            await get().loadAllowedNavigation();
            toast.success("Admin login successful");

            get().connectSocket();

            return res.data;


        } catch (error) {
            toast.error(error.response?.data?.message || "Login failed");
            throw error;
        } finally {
            set({ isLoggingIn: false })
        }
    },

    logout: async () => {
        try {
            await axiosInstance.post("/auth/logout");
            set({ authUser: null, activeRole: null, modules: [], permissions: {}, routePermissions: [], defaultPath: null });
            toast.success("Logged out successfully")
            get().disconnectSocket();
        } catch (error) {
            toast.error(error.response.data.message);
        }
    },

    getUsersData: async (query = {}) => {
        set({ usersLoading: true, lastClientQuery: query });
        try {
            const res = await axiosInstance.get(`/auth/usersdata`, { params: query });
            set({
                usersData: res.data,
                clientsPagination: res.data.pagination || {
                    currentPage: query.page || 1,
                    totalPages: 1,
                    totalItems: res.data.clients?.length || 0,
                    itemsPerPage: query.limit || 25,
                },
                clientCompanyOptions: res.data.companyOptions || [],
            });
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to fetch users data");
            console.log("Error in getUsersData", error);
        } finally {
            set({ usersLoading: false });
        }
    },

    getEmployee: async (branchId, query = {}) => {
        set({ employeesLoading: true, lastEmployeeQuery: query });
        try {
            const res = await axiosInstance.get(`/auth/${branchId}/getEmployee`, { params: query });
            set({
                usersData: res.data,
                employeesPagination: res.data.pagination || {
                    currentPage: query.page || 1,
                    totalPages: 1,
                    totalItems: res.data.employees?.length || 0,
                    itemsPerPage: query.limit || 25,
                },
            });
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to fetch users data");
            console.log("Error in getUsersData", error);
        } finally {
            set({ employeesLoading: false });
        }
    },

    createUser: async (userData, branchId) => {
        set({ isSigningUp: true });
        try {
            console.log(userData, branchId);

            const res = await axiosInstance.post(`/auth/${branchId}/register`, userData);

            await useAuthStore.getState().getEmployee(branchId, get().lastEmployeeQuery);

            return res.data;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to create user");
            console.log("Error in createUser", error);
        } finally {
            set({ isSigningUp: false });
        }
    },


    deleteUser: async (userId, role) => {
        try {
            await axiosInstance.delete(`/auth/delete/${userId}`)

            set((state) => {
                const nextEmployees = role === "employee"
                    ? (state.usersData.employees || []).filter(user => user._id !== userId)
                    : state.usersData.employees;
                const nextClients = role === "client"
                    ? (state.usersData.clients || []).filter(user => user._id !== userId)
                    : state.usersData.clients;
                return {
                    usersData: {
                        ...state.usersData,
                        employees: nextEmployees,
                        clients: nextClients,
                    },
                    employeesPagination: role === "employee"
                        ? {
                            ...state.employeesPagination,
                            totalItems: Math.max(0, (state.employeesPagination?.totalItems || 0) - 1),
                        }
                        : state.employeesPagination,
                    clientsPagination: role === "client"
                        ? {
                            ...state.clientsPagination,
                            totalItems: Math.max(0, (state.clientsPagination?.totalItems || 0) - 1),
                        }
                        : state.clientsPagination,
                };
            });

            toast.success("User deleted successfully");

        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to delete user");
            console.log("Error in deleteUser", error);
        }
    },

    editUser: async (userId, updatedData) => {
        set({ isUpdatingProfile: true });
        try {
            const res = await axiosInstance.put(`/auth/edit/${userId}`, updatedData);

            set((state) => ({
                usersData: {
                    ...state.usersData,
                    employees: updatedData.role === "employee"
                        ? state.usersData.employees.map(user =>
                            user._id === userId ? { ...user, ...res.data.user } : user)
                        : state.usersData.employees,
                    clients: updatedData.role === "client"
                        ? state.usersData.clients.map(user =>
                            user._id === userId ? { ...user, ...res.data.user } : user)
                        : state.usersData.clients,
                },
            }));

            toast.success("User updated successfully");
            return res.data.user;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to update user");
            console.log("Error in editUser", error);
        } finally {
            set({ isUpdatingProfile: false });
        }
    },

    // Client Approval Functions
    approveClient: async (userId, approvalData) => {
        set({ isApprovingClient: true });
        try {
            const res = await axiosInstance.put(`/auth/approve-client/${userId}`, approvalData);

            // Update local state - remove from pending, add to approved
            set((state) => ({
                pendingClients: state.pendingClients.filter(client => client._id !== userId),
                approvedClients: [...state.approvedClients, res.data.user],
                usersData: {
                    ...state.usersData,
                    clients: state.usersData.clients.map(client =>
                        client._id === userId ? { ...client, ...res.data.user } : client
                    )
                }
            }));

            toast.success("Client approved successfully");
            return res.data.user;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to approve client");
            console.log("Error in approveClient", error);
        } finally {
            set({ isApprovingClient: false });
        }
    },

    rejectClient: async (userId, rejectionData) => {
        set({ isRejectingClient: true });
        try {
            const res = await axiosInstance.put(`/auth/reject-client/${userId}`, rejectionData);

            // Update local state - remove from pending, add to rejected
            set((state) => ({
                pendingClients: state.pendingClients.filter(client => client._id !== userId),
                rejectedClients: [...state.rejectedClients, res.data.user],
                usersData: {
                    ...state.usersData,
                    clients: state.usersData.clients.map(client =>
                        client._id === userId ? { ...client, ...res.data.user } : client
                    )
                }
            }));

            toast.success("Client rejected successfully");
            return res.data.user;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to reject client");
            console.log("Error in rejectClient", error);
        } finally {
            set({ isRejectingClient: false });
        }
    },

    getPendingClients: async () => {
        try {
            const res = await axiosInstance.get("/auth/pending-clients");
            set({ pendingClients: res.data.clients });
            return res.data.clients;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to fetch pending clients");
            console.log("Error in getPendingClients", error);
        }
    },

    getClientsByStatus: async (status) => {
        try {
            const res = await axiosInstance.get(`/auth/clients/${status}`);

            // Update the appropriate state based on status
            if (status === 'pending') {
                set({ pendingClients: res.data.clients });
            } else if (status === 'approved') {
                set({ approvedClients: res.data.clients });
            } else if (status === 'rejected') {
                set({ rejectedClients: res.data.clients });
            }

            return res.data.clients;
        } catch (error) {
            toast.error(error.response?.data?.message || `Failed to fetch ${status} clients`);
            console.log("Error in getClientsByStatus", error);
        }
    },

    resubmitRejectedClient: async (userId) => {
        set({ isResubmittingClient: true });
        try {
            const res = await axiosInstance.put(`/auth/resubmit-client/${userId}`);

            // Update local state - remove from rejected, add to pending
            set((state) => ({
                rejectedClients: state.rejectedClients.filter(client => client._id !== userId),
                pendingClients: [...state.pendingClients, res.data.user],
                usersData: {
                    ...state.usersData,
                    clients: state.usersData.clients.map(client =>
                        client._id === userId ? { ...client, ...res.data.user } : client
                    )
                }
            }));

            toast.success("Client resubmitted for approval successfully");
            return res.data.user;
        } catch (error) {
            toast.error(error.response?.data?.message || "Failed to resubmit client");
            console.log("Error in resubmitRejectedClient", error);
        } finally {
            set({ isResubmittingClient: false });
        }
    },

    // Helper function to refresh all client data
    refreshAllClientData: async () => {
        try {
            await Promise.all([
                get().getPendingClients(),
                get().getClientsByStatus('approved'),
                get().getClientsByStatus('rejected'),
                get().getUsersData()
            ]);
        } catch (error) {
            console.log("Error refreshing client data", error);
        }
    },

    connectSocket: async () => {
        const { authUser } = get();
        if (!authUser || get().socket?.connected) return;
        const socket = io(BASE_URL, {
            query: {
                userId: authUser._id,
            }
        })
        socket.connect();

        set({ socket: socket });
    },

    disconnectSocket: async () => {
        if (get().socket?.connected) get().socket.disconnect();
    }

}))
