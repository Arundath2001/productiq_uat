import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";

export const useGoni = create((set, get) => ({
    goniDetails: [],
    goniPagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 25,
    },
    lastQuery: { page: 1, limit: 25 },
    isLoading: true,
    error: null,

    getGonies: async (branchId, query = { page: 1, limit: 25 }) => {

        set({ isLoading: true, lastQuery: query });

        try {
            const response = await axiosInstance.get(`/goni/${branchId}/goni-details`, {
                params: query,
            });

            set({
                goniDetails: response.data.gonies,
                goniPagination: response.data.pagination || {
                    currentPage: query.page || 1,
                    totalPages: 1,
                    totalItems: response.data.gonies?.length || 0,
                    itemsPerPage: query.limit || 25,
                },
                isLoading: false,
                error: null
            });

        } catch (error) {

            const errorMessage = error.response?.data?.message || 'Failed to fetch gonies';

            set({
                goniDetails: [],
                isLoading: false,
                error: errorMessage
            });

            toast(errorMessage);
            throw error;

        }
    },

    createGoni: async (goniData) => {

        set({ isLoading: true })

        try {

            const response = await axiosInstance.post('/goni/create', goniData);

            await get().getGonies(goniData.branchId, get().lastQuery);

            set({
                isLoading: false,
                error: null
            });

            toast.success(response.data.message || 'Goni created successfully');
            return response.data;

        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Failed to create goni';

            set({
                isLoading: false,
                error: errorMessage
            });

            toast.error(errorMessage);
            throw error;
        }
    },

    deleteGoni: async ({ goniId, branchId }) => {
        set({ isLoading: true });

        try {
            const response = await axiosInstance.delete(`/goni/${goniId}/delete`);

            await get().getGonies(branchId, get().lastQuery);

            set({
                isLoading: false,
                error: null
            })

            toast.success(response.data.message || "");

        } catch (error) {
            const errorMessage = error.response?.data?.message || 'Failed to delete goni';

            set({
                isLoading: false,
                error: errorMessage
            });

            toast.error(errorMessage);
            throw error;

        }

    }

}));