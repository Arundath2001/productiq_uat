import { create } from "zustand";
import { axiosInstance } from "../lib/axios.js";
import toast from "react-hot-toast";

export const useTrackProduct = create((set) => ({
    productDetails: null,
    notFoundTrackingNumbers: [],
    isLoading: false,
    isBulkLoading: false,
    error: null,
    trackingNumber: "",

    trackProduct: async (trackingNumber) => {
        set({ isLoading: true, error: null, notFoundTrackingNumbers: [] });

        try {
            const response = await axiosInstance.get(`/trackproduct/${encodeURIComponent(trackingNumber.trim())}`);

            set({
                productDetails: response.data.result,
                notFoundTrackingNumbers: [],
                isLoading: false,
                error: null
            });

            toast.success(response.data.message);
        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to track product";
            set({
                productDetails: null,
                notFoundTrackingNumbers: [trackingNumber.trim()],
                isLoading: false,
                error: errorMessage
            });

            toast.error(errorMessage);
            throw error;
        }
    },

    trackProductsMultiple: async (trackingNumbers) => {
        set({ isLoading: true, error: null, notFoundTrackingNumbers: [] });

        try {
            const response = await axiosInstance.post("/trackproduct/bulk", {
                trackingNumbers,
            });

            const { result = [], notFoundTrackingNumbers = [], message } = response.data;

            if (result.length === 0) {
                set({
                    productDetails: null,
                    notFoundTrackingNumbers,
                    isLoading: false,
                    error: "No matching products found",
                });
                toast.error("No matching products found");
                return response.data;
            }

            set({
                productDetails: result,
                notFoundTrackingNumbers,
                isLoading: false,
                error: null,
            });

            toast.success(message);
            return response.data;
        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to track products";
            set({
                productDetails: null,
                notFoundTrackingNumbers: [],
                isLoading: false,
                error: errorMessage,
            });
            toast.error(errorMessage);
            throw error;
        }
    },

    checkBulkTrackingStatus: async (trackingNumbers) => {
        set({ isBulkLoading: true });

        try {
            const response = await axiosInstance.post("/trackproduct/bulk", {
                trackingNumbers,
            });
            set({ isBulkLoading: false });
            return response.data;
        } catch (error) {
            const errorMessage = error.response?.data?.message || "Failed to check tracking numbers";
            set({ isBulkLoading: false });
            toast.error(errorMessage);
            throw error;
        }
    },

    resetTracking: () => {
        set({
            productDetails: null,
            notFoundTrackingNumbers: [],
            isLoading: false,
            error: null,
            trackingNumber: ""
        });
    },

    clearProductDetails: () => {
        set({
            productDetails: null,
            notFoundTrackingNumbers: [],
            error: null
        });
    }
}));