import { useEffect, useState } from "react";
import Chart from "react-apexcharts";
import { Box, CalendarDays, CheckCircle2, Clock3, Package, PlaneTakeoff, Scale, Users } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { axiosInstance } from "../lib/axios";
import "./ship-cargo/SeaDashboard.css";

const format = (value) => (value == null ? "—" : value.toLocaleString("en-US", { maximumFractionDigits: 2 }));
const emptyTotals = { voyages: 0, active: 0, completed: 0, companies: 0, products: 0, added: 0, pending: null, packages: 0, weight: 0 };
const metrics = { Products: "products", Companies: "companies", Weight: "weight" };
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function AirDashboard() {
  const username = useAuthStore((state) => state.authUser?.username);
  const [metric, setMetric] = useState("Products");
  const [month, setMonth] = useState(() => months[new Date().getUTCMonth()]);
  const [year, setYear] = useState(() => String(new Date().getUTCFullYear()));
  const branchId = useAuthStore((state) => state.authUser?.branchId);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify([month, year, branchId]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    axiosInstance
      .get("/voyage/dashboard", {
        params: { month: months.indexOf(month) + 1, year },
        signal: controller.signal,
      })
      .then(({ data }) => {
        if (!controller.signal.aborted) setResult({ ...data, requestKey });
      })
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setResult(null);
          setError(failure.response?.data?.message || "Unable to load dashboard. Please try again.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [month, year, requestKey, retry]);

  const data = result?.requestKey === requestKey ? result : null;
  const totals = data?.summary || emptyTotals;
  const inventory = data?.inventory || { products: 0, added: 0, pending: 0 };
  const activeCount = totals.active;
  const completedCount = totals.completed;
  const records = data?.voyages || [];
  const years = Array.from({ length: Math.max(new Date().getUTCFullYear(), Number(year)) - 1999 }, (_, index) => 2000 + index).reverse();

  const stats = [
    ["Total Voyages", totals.voyages, PlaneTakeoff, "blue"],
    ["Active Voyages", activeCount, Clock3, "purple"],
    ["Completed Voyages", completedCount, CheckCircle2, "green"],
    ["Total Companies", totals.companies, Users, "blue"],
    ["Total Products", totals.products, Package, "purple"],
    ["Products Packed", totals.added, CheckCircle2, "green"],
    ["Products Unpacked (active voyages)", inventory.pending, Clock3, "amber"],
    ["Total Packages", totals.packages, Box, "blue"],
    ["Total Weight (kg)", totals.weight, Scale, "purple"],
  ];

  const barOptions = {
    chart: { toolbar: { show: false }, fontFamily: "inherit", foreColor: "#8b93a2" },
    colors: ["#2869f6", "#9bbaff", "#9bbaff", "#9bbaff"],
    plotOptions: { bar: { distributed: true, columnWidth: "21%", borderRadius: 5, borderRadiusApplication: "end" } },
    dataLabels: { enabled: false },
    legend: { show: false },
    grid: { borderColor: "#f0f2f6", strokeDashArray: 2 },
    xaxis: {
      categories: records.map((voyage) => voyage.number),
      axisBorder: { show: false },
      axisTicks: { show: false },
      labels: { style: { fontSize: "11px" } },
    },
    yaxis: { tickAmount: 4, labels: { formatter: format, style: { fontSize: "10px" } } },
    tooltip: {
      y: {
        formatter: (value) =>
          metric === "Weight" ? `${format(value)} kg` : `${format(value)} ${metric.toLowerCase()}`,
      },
    },
    noData: { text: "No voyages for this reporting period" },
  };

  const donutOptions = (labels, colors) => ({
    chart: { fontFamily: "inherit" },
    labels,
    colors,
    stroke: { width: 0 },
    dataLabels: { enabled: false },
    legend: { show: false },
    plotOptions: { pie: { donut: { size: "73%" }, expandOnClick: false } },
    tooltip: { y: { formatter: format } },
  });

  const donuts = [
    {
      title: "Package List Status",
      subtitle: "Packed vs unpacked products in active voyages",
      labels: ["Products Packed", "Products Unpacked"],
      values: [inventory.added, inventory.pending],
      colors: ["#2869f6", "#f4a51e"],
      total: inventory.products,
      unit: "Products",
    },
    {
      title: "Voyage Status",
      subtitle: "Active and completed distribution",
      labels: ["Active Voyages", "Completed Voyages"],
      values: [activeCount, completedCount],
      colors: ["#7856d8", "#2eb68d"],
      total: totals.voyages,
      unit: "Voyages",
    },
  ];

  return (
    <div className="sea-dashboard">
      <div className="sea-heading">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome back{username ? `, ${username}` : ""}. Here is your monthly air voyages overview.</p>
        </div>
        <div className="sea-period">
          <CalendarDays size={19} />
          <div>
            <span>Reporting period</span>
            <strong>{month} {year}</strong>
          </div>
        </div>
      </div>

      {loading && <p role="status" className="sea-notice">Loading dashboard...</p>}
      {error && (
        <div role="alert" className="sea-notice">
          {error} <button type="button" onClick={() => setRetry((value) => value + 1)}>Retry</button>
        </div>
      )}

      <section className="sea-panel sea-analytics" aria-labelledby="air-voyage-analytics">
        <div className="sea-panel-heading">
          <div>
            <h2 id="air-voyage-analytics">Monthly Voyage Analytics</h2>
            <p>Loaded cargo for air voyages created in the selected month (UTC)</p>
          </div>
          <div className="sea-controls">
            <select aria-label="Reporting month" value={month} onChange={(event) => setMonth(event.target.value)}>
              {months.map((item) => <option key={item}>{item}</option>)}
            </select>
            <select aria-label="Reporting year" value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((item) => <option key={item}>{item}</option>)}
            </select>
            <div className="sea-tabs" aria-label="Chart metric">
              {Object.keys(metrics).map((item) => (
                <button key={item} type="button" aria-pressed={metric === item} onClick={() => setMetric(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>
        <Chart
          type="bar"
          height={285}
          options={barOptions}
          series={[{ name: metric, data: records.map((voyage) => voyage[metrics[metric]]) }]}
        />
        <div className="sea-chart-footer">
          <span><i style={{ background: "#2869f6" }} />{metric === "Weight" ? "Weight (kg)" : metric} per voyage</span>
          <span>Hover over a bar for exact values</span>
        </div>
      </section>

      <div className="sea-stats">
        {stats.map(([label, value, Icon, color]) => (
          <div className="sea-panel sea-stat" key={label}>
            <span className={`sea-icon ${color}`}><Icon size={21} strokeWidth={1.6} /></span>
            <div>
              <span>{label}</span>
              <strong>{format(loading || error || !data ? null : value)}</strong>
            </div>
          </div>
        ))}
      </div>

      <p className="sea-notice">
        Package list status covers active air voyages in this branch. Unpacked products are not yet assigned to a package.
      </p>

      <div className="sea-donuts">
        {donuts.map((donut) => (
          <section className="sea-panel" key={donut.title}>
            <h2>{donut.title}</h2>
            <p>{donut.subtitle}</p>
            <div className="sea-donut-content">
              <div className="sea-donut-chart">
                {donut.total > 0 ? (
                  <Chart type="donut" width="100%" height={210} options={donutOptions(donut.labels, donut.colors)} series={donut.values} />
                ) : (
                  <div className="sea-empty-ring" />
                )}
                <div className="sea-donut-total">
                  <strong>{format(loading || error || !data ? null : donut.total)}</strong>
                  <span>{donut.unit}</span>
                </div>
              </div>
              <div className="sea-legend">
                {donut.labels.map((label, index) => (
                  <div className="sea-legend-row" key={label}>
                    <i style={{ background: donut.colors[index] }} />
                    <div>
                      <span>{label}</span>
                      <strong>{format(loading || error || !data ? null : donut.values[index])}</strong>
                    </div>
                    <b>{donut.total > 0 ? Math.round((donut.values[index] / donut.total) * 100) : 0}%</b>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
