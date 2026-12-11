import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";

export const useSeaVoyageStore = create((set, get) => ({
    seaVoyages: [],
    seaVoyageLoading: false,
    seaVoyageError: null,
    seaVoyageLoadMore: false,
    seaVoyageOptions: [],
    seaVoyageOptionsLoading: false,
    isCreating: false,
    isDeleting: false,

    isClosing: false,
    closeError: null,

    paginationData: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 10,
        hasNextPage: false,
        hasPrevPage: false,
    },

    resetVoyages: () => {
        set({
            seaVoyages: [],
            seaVoyageLoading: false,
            seaVoyageError: null,
            seaVoyageLoadMore: false,
        })
    },

    getSeaVoyages: async (status, loadMore = false, page = 1, search = "", limit = 10) => {
        if (loadMore) {
            set({ seaVoyageLoadMore: true });
        } else {
            set({ seaVoyageLoading: true, seaVoyageError: null });
        }
        try {
            const response = await axiosInstance.get("/sea-voyage", {
                params: { status, page, search, limit },
            });

            const { seaVoyages, pagination } = response.data;

            set({
                seaVoyages: loadMore ? [...get().seaVoyages, ...seaVoyages] : seaVoyages,
                seaVoyageLoadMore: false,
                seaVoyageLoading: false,
                seaVoyageError: null,
                paginationData: pagination,
            });


        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to fetch sea voyages";

            set({
                seaVoyageError: errorMessage,
                seaVoyageLoadMore: false,
                seaVoyageLoading: false
            })

        }
    },

    getPendingSeaVoyageOptions: async () => {
        set({ seaVoyageOptionsLoading: true });

        try {
            const response = await axiosInstance.get("/sea-voyage/options/pending");

            set({
                seaVoyageOptions: response.data.seaVoyages || [],
                seaVoyageOptionsLoading: false
            });

            return response.data.seaVoyages || [];
        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to fetch sea voyages";

            set({ seaVoyageOptionsLoading: false });
            toast.error(errorMessage);
            return [];
        }
    },

    createSeaVoyage: async (voyageData, { page = 1, limit = 10, search = "" } = {}) => {
        set({ isCreating: true, seaVoyageError: null });
        try {
            const seaVoyageData = {
                seaVoyageName: voyageData.voyageName,
                seaVoyageNumber: voyageData.voyageNumber,
                branchId: voyageData.branchId,
                lineId: voyageData.lineId,
                year: voyageData.year
            }

            const response = await axiosInstance.post('/sea-voyage/create', seaVoyageData);

            if (response.data.success) {
                toast.success(response.data.message || "Sea voyage created successfully");

                await get().getSeaVoyages("pending", false, page, search, limit);
            }

            set({ isCreating: false });

            return response.data;

        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to create sea voyage";

            set({ isCreating: false, seaVoyageError: errorMessage });

            toast.error(errorMessage);

            throw error;

        }
    },

    deleteSeaVoyage: async (seaVoyageId) => {

        set({ isDeleting: true, seaVoyageError: null });

        try {

            const response = await axiosInstance.delete(`/sea-voyage/delete/${seaVoyageId}`);

            if (response.data.success) {
                toast.success(response.data.message || "Sea voyage deleted successfully");
            }

            set({
                seaVoyages: get().seaVoyages.filter(voyage => voyage._id !== seaVoyageId),
                isDeleting: false,
                paginationData: {
                    ...get().paginationData,
                    totalItems: get().paginationData.totalItems - 1
                }
            });

            return { success: true, data: response.data };

        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to delete sea voyage";

            set({ isDeleting: false, seaVoyageError: errorMessage });

            toast.error(errorMessage);

            return { success: false, error: errorMessage };
        }
    },

    closeSeaVoyage: async (seaVoyageId, destinationDate) => {
        set({ isClosing: true, closeError: null });
        try {
            const response = await axiosInstance.post(`/sea-voyage/close/${seaVoyageId}`, {
                destinationDate: destinationDate
            });

            if (response.data.success) {
                set({ isClosing: false, closeError: null });
            }

        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to close sea voyage";

            set({ isClosing: false, closeError: errorMessage });

            toast.error(errorMessage);

            return { success: false, error: errorMessage };
        }
    },

    updateCompletedVoyageStatus: async ({ updatedData, voyageId }) => {
        try {
            const response = await axiosInstance.put(
                `/sea-voyage/completed-voyage/update/${voyageId}`,
                { updatedData }
            );

            const successMessage =
                response.data?.message || "Voyage updated successfully!";
            toast.success(successMessage);
        } catch (error) {
            const errorMessage =
                error.response?.data?.message || "Failed to update voyage";
            toast.error(errorMessage);
            throw error;
        }
    },

}));
