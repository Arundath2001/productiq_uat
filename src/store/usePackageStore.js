import { create } from "zustand";
import { axiosInstance } from "../lib/axios";

export const usePackage = create((set, get) => ({
    packages: [],
    packagesPagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 25,
    },
    totalWeight: 0,
    packageDetails: [],
    packageDetailsPagination: {
        currentPage: 1,
        totalPages: 1,
        totalItems: 0,
        itemsPerPage: 25,
    },
    isLoadingPackages: false,
    pkgError: null,
    isDeleting: false,
    activeTab: "created",
    selectedCompany: null,
    selectedVoyage: null,
    createdPagination: { page: 1, limit: 25 },
    detailsPagination: { page: 1, limit: 25 },
    createdSearch: "",
    detailsSearch: "",

    setActiveTab: (activeTab) => set({ activeTab }),
    setCreatedSearch: (createdSearch) =>
        set((state) =>
            state.createdSearch === createdSearch
                ? state
                : {
                      createdSearch,
                      createdPagination: { ...state.createdPagination, page: 1 },
                  },
        ),
    setDetailsSearch: (detailsSearch) =>
        set((state) =>
            state.detailsSearch === detailsSearch
                ? state
                : {
                      detailsSearch,
                      detailsPagination: { ...state.detailsPagination, page: 1 },
                  },
        ),
    setSelectedCompany: (selectedCompany) =>
        set((state) => ({
            selectedCompany,
            detailsPagination: { ...state.detailsPagination, page: 1 },
        })),
    setSelectedVoyage: (selectedVoyage) =>
        set((state) => ({
            selectedVoyage,
            detailsPagination: { ...state.detailsPagination, page: 1 },
        })),
    resetSelections: () =>
        set((state) => ({
            selectedCompany: null,
            selectedVoyage: null,
            detailsSearch: "",
            packages: [],
            packagesPagination: {
                currentPage: 1,
                totalPages: 1,
                totalItems: 0,
                itemsPerPage: state.detailsPagination.limit,
            },
            totalWeight: 0,
            detailsPagination: { ...state.detailsPagination, page: 1 },
        })),
    setCreatedPage: (page) =>
        set((state) => ({
            createdPagination: { ...state.createdPagination, page },
        })),
    setCreatedLimit: (limit) =>
        set({ createdPagination: { page: 1, limit } }),
    setDetailsPage: (page) =>
        set((state) => ({
            detailsPagination: { ...state.detailsPagination, page },
        })),
    setDetailsLimit: (limit) =>
        set({ detailsPagination: { page: 1, limit } }),

    packageDetailsByVoyageAndCompany: async (companyId, voyageId, query = { page: 1, limit: 25 }) => {
        set({ isLoadingPackages: true, pkgError: null });

        try {

            const url = companyId ? `/package/${companyId}/voyage/${voyageId}` : `/package/voyage/${voyageId}`;

            const response = await axiosInstance.get(url, { params: query });

            set({
                packages: response.data.packages,
                packagesPagination: response.data.pagination || {
                    currentPage: query.page || 1,
                    totalPages: 1,
                    totalItems: response.data.packages?.length || 0,
                    itemsPerPage: query.limit || 25,
                },
                totalWeight: response.data.totalWeight ?? 0,
                isLoadingPackages: false
            });


            return response.data;
        } catch (error) {
            set({
                pkgError: error.response?.data?.message || "Error fetching packages",
                isLoadingPackages: false
            });
            throw error;
        }
    },

    fetchAllPackagesForExport: async (companyId, voyageId, search = "") => {
        const url = companyId ? `/package/${companyId}/voyage/${voyageId}` : `/package/voyage/${voyageId}`;
        const response = await axiosInstance.get(url, { params: { all: true, search } });
        return response.data.packages || [];
    },

    getPackageDetails: async (packageId, query = { page: 1, limit: 25 }) => {
        set({ isLoadingPackages: true });

        try {
            const response = await axiosInstance.get(`/package/${packageId}/get-package`, {
                params: query,
            });

            set({
                packageDetails: response.data.package,
                packageDetailsPagination: response.data.pagination || {
                    currentPage: query.page || 1,
                    totalPages: 1,
                    totalItems: response.data.package?.products?.length || 0,
                    itemsPerPage: query.limit || 25,
                },
                isLoadingPackages: false,
                pkgError: null,
            });

            return response.data;
        } catch (error) {
            set({
                pkgError: error.response?.data?.message || "Error fetching packages",
                isLoadingPackages: false
            });
            throw error;
        }
    },

    deletePackage: async (packageId) => {
        set({ isDeleting: true });

        try {
            const response = await axiosInstance.delete(`/package?packageId=${packageId}`);

            set((state) => {
                const deletedPkg = state.packages.find((pkg) => pkg._id === packageId);
                const nextTotalItems = Math.max(0, (state.packagesPagination?.totalItems || 0) - 1);
                const limit = state.packagesPagination?.itemsPerPage || state.detailsPagination.limit;
                return {
                    packages: state.packages.filter((pkg) => pkg._id !== packageId),
                    totalWeight: Math.max(0, state.totalWeight - (Number(deletedPkg?.packageWeight) || 0)),
                    packagesPagination: {
                        ...state.packagesPagination,
                        totalItems: nextTotalItems,
                        totalPages: Math.max(1, Math.ceil(nextTotalItems / limit)),
                    },
                    isDeleting: false,
                };
            });

            return response.data;
        } catch (error) {
            set({
                isDeleting: false,
                pkgError: error.response?.data?.message || "Error deleting package"
            });
            throw error;
        }
    }
}));