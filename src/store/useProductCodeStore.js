import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";


export const useProductCodeStore = create((set, get) => ({
    savedProductCodes: [],
    productCodesPagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 25,
    },
    lastProductCodeQuery: {},
    issavedProduct: false,

    getProductCodes: async (query = {}) => {
        set({ issavedProduct: true, lastProductCodeQuery: query });
        try {
            const res = await axiosInstance.get('/savedcode', { params: query });
            const isPaginatedResponse = !Array.isArray(res.data);
            const codes = isPaginatedResponse ? (res.data.codes || []) : res.data;
            const pagination = isPaginatedResponse && res.data.pagination
                ? res.data.pagination
                : {
                    currentPage: query.page || 1,
                    totalPages: 1,
                    totalItems: codes.length,
                    itemsPerPage: query.limit || codes.length || 25,
                };

            set({ savedProductCodes: codes, productCodesPagination: pagination });

        } catch (error) {
            toast.error(error.response?.data?.message || 'Error fetching Product codes');
        } finally {
            set({ issavedProduct: false })
        }
    },

    deleteProductCode: async (codeId) => {
        try {
            await axiosInstance.delete(`/savedcode/${codeId}`);

            await get().getProductCodes(get().lastProductCodeQuery);

            toast.success('Product code deleted successfully');
        } catch (error) {
            toast.error(error.response?.data?.message || 'Error deleting Product code');
        }
    }
}))