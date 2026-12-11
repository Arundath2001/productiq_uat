import React from "react";
import PageHeader from "../components/PageHeader";
import CreatePackages from "../components/CreatePackages";
import { useGoni } from "../store/useGoniStore";
import PackageDetails from "../components/PackageDetails";
import Tabs from "../components/Tabs";
import { usePackage } from "../store/usePackageStore";

const PACKAGE_TABS = [
  { key: "created", label: "Created Packages" },
  { key: "details", label: "Package Details" },
];

const Packages = () => {
  const {
    activeTab,
    setActiveTab,
    createdSearch,
    setCreatedSearch,
    detailsSearch,
    setDetailsSearch,
  } = usePackage();
  const { goniDetails, goniPagination } = useGoni();

  const selectedIndex = Math.max(
    0,
    PACKAGE_TABS.findIndex((tab) => tab.key === activeTab),
  );

  const searchQuery = activeTab === "created" ? createdSearch : detailsSearch;
  const setSearchQuery =
    activeTab === "created" ? setCreatedSearch : setDetailsSearch;

  return (
    <div>
      <PageHeader
        mainHead="Created Packages"
        subText={`${goniPagination?.totalItems ?? goniDetails.length} Packages`}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      <Tabs
        tabs={[
          {
            key: "created",
            label: "Created Packages",
            content: <CreatePackages />,
          },
          {
            key: "details",
            label: "Package Details",
            content: <PackageDetails />,
          },
        ]}
        selectedIndex={selectedIndex}
        onChange={(index) =>
          setActiveTab(PACKAGE_TABS[index]?.key || "created")
        }
        variant="segmented"
        fullWidth
        className="mt-2.5"
        tabPanelsClassName="mt-4"
        tabPanelClassName="border-0 bg-transparent p-0 shadow-none"
      />
    </div>
  );
};

export default Packages;
