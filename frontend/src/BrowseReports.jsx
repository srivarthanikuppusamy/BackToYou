
import { useEffect, useState } from "react";
import ReportDetails from "./ReportDetails";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

function BrowseReports() {
  const [reports, setReports] = useState([]);
  const [reportType, setReportType] = useState("all");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReportId, setSelectedReportId] = useState(null);

  const categories = [
    "Electronics",
    "Books and stationery",
    "Bags and accessories",
    "Clothing",
    "Identity cards",
    "Keys",
    "Water bottles",
    "Other"
  ];

  useEffect(() => {
    const controller = new AbortController();

    async function fetchReports() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (reportType !== "all") params.set("type", reportType);
      if (search.trim()) params.set("search", search.trim());
      if (category) params.set("category", category);

      try {
        const response = await fetch(
          `${API_URL}/api/reports?${params.toString()}`,
          { signal: controller.signal }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Could not load reports.");
        }

        setReports(result.reports || []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            "Unable to load reports. Please check whether the backend is running."
          );
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    fetchReports();

    return () => controller.abort();
  }, [reportType, search, category]);

  function formatDate(dateString) {
    if (!dateString) return "Date not available";

    return new Date(`${dateString}T00:00:00`).toLocaleDateString(
      "en-IN",
      {
        day: "numeric",
        month: "short",
        year: "numeric"
      }
    );
  }

  return (
    <>
      {selectedReportId !== null ? (
        <ReportDetails
          reportId={selectedReportId}
          onBack={() => setSelectedReportId(null)}
        />
      ) : (
        <section className="browse-section" id="browse">
          <div className="browse-container">

            <div className="browse-heading">
              <p className="browse-eyebrow">THE CAMPUS NOTICEBOARD</p>

              <h2>Find what you're looking for.</h2>

              <p>
                Browse items reported lost or found around your campus.
              </p>
            </div>

            <div className="browse-controls">

              <div className="browse-tabs">
                {[
                  { value: "all", label: "All items" },
                  { value: "lost", label: "Lost items" },
                  { value: "found", label: "Found items" }
                ].map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    className={`browse-tab ${
                      reportType === tab.value ? "active" : ""
                    }`}
                    onClick={() => setReportType(tab.value)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="browse-filters">
                <input
                  type="search"
                  className="browse-search"
                  placeholder="Search by item name..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search reports by item name"
                />

                <select
                  className="browse-category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  aria-label="Filter by category"
                >
                  <option value="">All categories</option>

                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="browse-results-heading">
              <span>RECENT REPORTS</span>
              {!loading && !error && <span>{reports.length} items</span>}
            </div>

            {loading ? (
              <div className="browse-empty">Loading reports...</div>
            ) : error ? (
              <div className="browse-empty browse-error">{error}</div>
            ) : reports.length === 0 ? (
              <div className="browse-empty">
                <h3>No matching items found.</h3>

                <p>Try another search or change your filters.</p>

                <button
                  type="button"
                  className="clear-filters"
                  onClick={() => {
                    setReportType("all");
                    setSearch("");
                    setCategory("");
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="report-grid">
                {reports.map((report) => (
                  <article
                    className="report-card report-card-clickable"
                    key={report.id}
                    onClick={() => setSelectedReportId(report.id)}
                    tabIndex={0}
                    role="button"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedReportId(report.id);
                      }
                    }}
                  >

                    {report.image_path ? (
                      <img
                        className="report-card-image"
                        src={`${API_URL}${report.image_path}`}
                        alt={report.item_name}
                        loading="lazy"
                      />
                    ) : (
                      <div className="report-card-image-placeholder">
                        <span>BackToYou</span>
                        <small>No photograph available</small>
                      </div>
                    )}

                    <div className="report-card-top">
                      <span className={`report-status ${report.report_type}`}>
                        {report.report_type === "lost"
                          ? "LOST ITEM"
                          : "FOUND ITEM"}
                      </span>

                      <span className="report-id">#{report.id}</span>
                    </div>

                    <p className="report-category">{report.category}</p>

                    <h3>{report.item_name}</h3>

                    <p className="report-description">
                      {report.description}
                    </p>

                    <div className="report-card-details">
                      <p>
                        <span>Location</span>
                        {report.location}
                      </p>

                      <p>
                        <span>Date</span>
                        {formatDate(report.date)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}

export default BrowseReports;
