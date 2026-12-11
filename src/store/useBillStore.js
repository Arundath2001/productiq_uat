import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";

export const useBillStore = create((set) => ({
    billData: {},
    bills: [],
    billsLoading: false,
    billsError: null,
    billsPagination: { currentPage: 1, totalPages: 0, totalItems: 0, itemsPerPage: 25 },
    editingBill: null,

    manifestLoading: false,

    saveBill: async (billData) => {
        try {
            let response;
            if (billData._id) {
                response = await axiosInstance.put(`/billoflading/${billData._id}`, billData);
            } else {
                response = await axiosInstance.post("/billoflading", billData);
            }
            set({ billData: response.data });
        } catch (error) {
            console.error("Error saving Bill of Lading:", error);
            throw error;
        }
    },


    getAllBills: async ({ page = 1, limit = 25, search = "" } = {}, signal) => {
        set({ billsLoading: true, billsError: null });
        try {
            const response = await axiosInstance.get("/billoflading", { params: { page, limit, search }, signal });
            if (signal?.aborted) return;
            set({ bills: response.data.bills, billsPagination: response.data.pagination, billsLoading: false });
            return response.data;
        } catch (error) {
            if (signal?.aborted) return;
            set({ bills: [], billsLoading: false, billsError: error.response?.data?.message || "Unable to load bills. Please try again." });
        }
    },

    getBillById: async (id) => {
        try {
            const response = await axiosInstance.get(`/billoflading/${id}`);
            set({ billData: response.data });
        } catch (error) {
            console.error("Error fetching Bill of Lading:", error);
            throw error;
        }
    },

    updateBill: async (id, updatedData) => {
        try {
            const response = await axiosInstance.put(`/billoflading/${id}`, updatedData);
            set({ billData: response.data });
            console.log("recieved data in update :", updatedData);

        } catch (error) {
            console.error("Error updating Bill of Lading:", error);
            throw error;
        }
    },

    deleteBill: async (id) => {
        try {
            await axiosInstance.delete(`/billoflading/${id}`);
            set((state) => ({
                bills: state.bills.filter((bill) => bill._id !== id),
            }));
        } catch (error) {
            console.error("Error deleting Bill of Lading:", error);
            throw error;
        }
    },

    downloadManifest: async (billId) => {

        set({ manifestLoading: true });

        try {
            const response = await axiosInstance.get(`/billoflading/manifest/excel?billId=${billId}`, {
                responseType: "blob"
            })

            const blob = new Blob([response.data], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            });
            const url = window.URL.createObjectURL(blob);

            set({ manifestLoading: false });

            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", "manifest.xlsx");
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

        } catch (error) {
            console.error("Error downloading manifest:", error);
            set({ manifestLoading: false })
            throw error;
        }
    },

    downloadMultipleManifest: async (billIds) => {
        set({ manifestLoading: true });
        try {
            const idsParam = billIds.join(",");
            const response = await axiosInstance.get(
                `/billoflading/manifest/excel?billIds=${idsParam}`,
                { responseType: "blob" }
            );

            const blob = new Blob([response.data], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", "manifests.xlsx");
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error("Error downloading multiple manifests:", error);
            throw error;
        } finally {
            set({ manifestLoading: false });
        }
    },
}));
