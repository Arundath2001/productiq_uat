/* eslint-disable react/prop-types */
import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";

const VARIANT_STYLES = {
  pill: {
    list: "flex flex-wrap gap-2",
    tab: "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm/6 font-semibold text-slate-600 transition cursor-pointer focus:not-data-focus:outline-none data-focus:outline data-focus:outline-blue-500 data-hover:bg-slate-100 data-hover:text-slate-900 data-selected:bg-blue-600 data-selected:text-white data-selected:shadow-xs data-selected:data-hover:bg-blue-600 data-disabled:cursor-not-allowed data-disabled:opacity-45",
    panels: "mt-3",
    panel:
      "rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs focus:outline-none",
  },
  segmented: {
    list: "inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 ring-1 ring-slate-200/70",
    tab: "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm/6 font-semibold text-slate-600 transition cursor-pointer focus:not-data-focus:outline-none data-focus:outline data-focus:outline-blue-500 data-hover:text-slate-900 data-selected:bg-white data-selected:text-slate-900 data-selected:shadow-xs data-selected:data-hover:bg-white data-disabled:cursor-not-allowed data-disabled:opacity-45",
    panels: "mt-3",
    panel:
      "rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs focus:outline-none",
  },
  underline: {
    list: "flex flex-wrap gap-4 border-b border-slate-200",
    tab: "inline-flex items-center gap-2 border-b-2 border-transparent px-1 pb-2.5 text-sm/6 font-semibold text-slate-500 transition cursor-pointer focus:not-data-focus:outline-none data-focus:outline data-focus:outline-blue-500 data-hover:text-slate-800 data-selected:border-blue-600 data-selected:text-blue-600 data-disabled:cursor-not-allowed data-disabled:opacity-45",
    panels: "mt-3",
    panel: "focus:outline-none",
  },
  dark: {
    list: "flex flex-wrap gap-4",
    tab: "inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm/6 font-semibold text-white transition cursor-pointer focus:not-data-focus:outline-none data-focus:outline data-focus:outline-white data-hover:bg-white/5 data-selected:bg-white/10 data-selected:data-hover:bg-white/10 data-disabled:cursor-not-allowed data-disabled:opacity-45",
    panels: "mt-3",
    panel: "rounded-xl bg-white/5 p-3 focus:outline-none",
  },
};

function joinClasses(...classes) {
  return classes.filter(Boolean).join(" ");
}

/**
 * Reusable Headless UI Tabs component.
 *
 * Accepts `tabs` items with `{ key, label | name, icon, badge | count, disabled, content | render, panelClassName }`.
 * Supports both controlled (`selectedIndex`, `onChange`) and uncontrolled (`defaultIndex`) modes.
 */
export function Tabs({
  tabs = [],
  defaultIndex = 0,
  selectedIndex,
  onChange,
  vertical = false,
  variant = "pill",
  fullWidth = false,
  renderPanel,
  className = "",
  tabListClassName = "",
  tabClassName = "",
  tabPanelsClassName = "",
  tabPanelClassName = "",
  children,
}) {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.pill;
  const isControlled = selectedIndex !== undefined;

  return (
    <div className={joinClasses("w-full", className)}>
      <TabGroup
        defaultIndex={defaultIndex}
        {...(isControlled ? { selectedIndex } : {})}
        onChange={onChange}
        vertical={vertical}
        className={vertical ? "flex flex-col gap-4 sm:flex-row" : undefined}
      >
        <TabList
          className={joinClasses(
            styles.list,
            vertical && "sm:flex-col sm:shrink-0",
            fullWidth && "w-full",
            tabListClassName
          )}
        >
          {tabs.map((tab, index) => {
            const label = tab.label ?? tab.name ?? `Tab ${index + 1}`;
            const Icon = tab.icon;
            const badge = tab.badge ?? tab.count;

            return (
              <Tab
                key={tab.key ?? tab.name ?? tab.label ?? index}
                disabled={Boolean(tab.disabled)}
                className={joinClasses(
                  styles.tab,
                  fullWidth && "flex-1 justify-center",
                  tabClassName
                )}
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                <span>{label}</span>
                {badge !== undefined && badge !== null && (
                  <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs font-medium leading-none data-selected:bg-white/20">
                    {badge}
                  </span>
                )}
              </Tab>
            );
          })}
        </TabList>

        <TabPanels
          className={joinClasses(
            styles.panels,
            vertical && "mt-0 flex-1",
            tabPanelsClassName
          )}
        >
          {children
            ? children
            : tabs.map((tab, index) => {
                const content =
                  typeof renderPanel === "function"
                    ? renderPanel(tab, index)
                    : typeof tab.render === "function"
                      ? tab.render(tab, index)
                      : typeof tab.content === "function"
                        ? tab.content(tab, index)
                        : tab.content;

                return (
                  <TabPanel
                    key={tab.key ?? tab.name ?? tab.label ?? index}
                    className={joinClasses(
                      styles.panel,
                      tabPanelClassName,
                      tab.panelClassName
                    )}
                  >
                    {content ?? null}
                  </TabPanel>
                );
              })}
        </TabPanels>
      </TabGroup>
    </div>
  );
}

export default Tabs;
