
import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

function ReportDetails({ reportId, onBack }) {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [matches, setMatches] = useState([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState("");

  const [formData, setFormData] = useState({
    requester_name: "",
    requester_email: "",
    message: ""
  });

  const [submitting, setSubmitting] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requestSuccess, setRequestSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadReport() {
      setLoading(true);
      setError("");
      setReport(null);

      try {
        const response = await fetch(
          `${API_URL}/api/reports/${reportId}`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Report could not be loaded.");
        }

        if (!cancelled) setReport(result.report);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load report.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadReport();

    return () => {
      cancelled = true;
    };
  }, [reportId]);

  useEffect(() => {
    if (!report || report.report_type !== "lost") {
      setMatches([]);
      return;
    }

    let cancelled = false;

    async function loadMatches() {
      setMatchesLoading(true);
      setMatchesError("");
      setMatches([]);

      try {
        const response = await fetch(
          `${API_URL}/api/reports/${reportId}/matches`
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load matches.");
        }

        if (!cancelled) setMatches(result.matches || []);
      } catch (err) {
        if (!cancelled) {
          setMatchesError(err.message || "Unable to find matches.");
        }
      } finally {
        if (!cancelled) setMatchesLoading(false);
      }
    }

    loadMatches();

    return () => {
      cancelled = true;
    };
  }, [report, reportId]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setRequestMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/recovery-requests`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            report_id: reportId,
            ...formData
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Request could not be submitted.");
      }

      setRequestSuccess(true);
      setRequestMessage(result.message);

      setFormData({
        requester_name: "",
        requester_email: "",
        message: ""
      });
    } catch (err) {
      setRequestSuccess(false);
      setRequestMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function formatDate(dateString) {
    if (!dateString) return "Not available";

    return new Date(
      `${dateString.slice(0, 10)}T00:00:00`
    ).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  if (loading) {
    return (
      <section className="details-section">
        <p>Loading report details...</p>
      </section>
    );
  }

  if (error || !report) {
    return (
      <section className="details-section">
        <p className="details-error">
          {error || "Report not found."}
        </p>

        <button className="details-back" onClick={onBack}>
          Back to reports
        </button>
      </section>
    );
  }

  return (
    <section className="details-section">
      <div className="details-container">

        <button className="details-back" onClick={onBack}>
          ← Back to reports
        </button>

        <p className="details-eyebrow">
          ITEM REPORT · #{report.id}
        </p>

        <div className="details-layout">
          <div className="details-main">

            <span className={`report-status ${report.report_type}`}>
              {report.report_type === "lost" ? "LOST ITEM" : "FOUND ITEM"}
            </span>

            {report.image_path && (
              <img
                className="report-detail-image"
                src={`${API_URL}${report.image_path}`}
                alt={report.item_name}
              />
            )}

            <p className="details-category">{report.category}</p>

            <h1>{report.item_name}</h1>

            <p className="details-description">
              {report.description}
            </p>

            <div className="details-information">
              <div>
                <span>Reported location</span>
                <strong>{report.location}</strong>
              </div>

              <div>
                <span>Date of incident</span>
                <strong>{formatDate(report.date)}</strong>
              </div>

              <div>
                <span>Report submitted</span>
                <strong>{formatDate(report.created_at)}</strong>
              </div>
            </div>

            {report.report_type === "lost" && (
              <div className="matches-panel">
                <p className="details-eyebrow">SMART ITEM MATCHING</p>

                <h2>Possible matches</h2>

                <p>
                  BackToYou compares your report with items reported found
                  around campus.
                </p>

                {matchesLoading ? (
                  <p>Searching for possible matches...</p>
                ) : matchesError ? (
                  <p className="details-error">{matchesError}</p>
                ) : matches.length === 0 ? (
                  <div className="no-matches">
                    <h3>No possible matches found yet.</h3>
                    <p>
                      Someone may report your item later. Check again when
                      more found items are submitted.
                    </p>
                    <p>
                      Make sure your item description, category and
                      reported location are accurate.
                    </p>
                  </div>
                ) : (
                  <div className="matches-list">
                    {matches.map((match) => (
                      <div className="match-card" key={match.id}>

                        {match.image_path && (
                          <img
                            className="match-card-image"
                            src={`${API_URL}${match.image_path}`}
                            alt={match.item_name}
                          />
                        )}

                        <div className="match-card-top">
                          <span className="report-status found">
                            FOUND ITEM
                          </span>

                          <span className="match-score">
                            {match.similarity_score}% similarity
                          </span>
                        </div>

                        <span className="match-strength">
                          {match.match_strength}
                        </span>

                        <h3>{match.item_name}</h3>

                        <p>{match.description}</p>

                        <div className="match-details">
                          <span>Category: {match.category}</span>
                          <span>Location: {match.location}</span>
                          <span>Reported: {formatDate(match.date)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <p className="match-disclaimer">
                  Similarity scores indicate text similarity, not confirmed
                  ownership. Please verify item details before claiming.
                </p>
              </div>
            )}
          </div>

          {report.report_type === "found" && (
            <div className="recovery-panel">
              <p className="details-eyebrow">HELP RETURN THIS ITEM</p>

              <h2>Is this yours?</h2>

              <p>
                Send a recovery request to let the person who reported
                this found item know you may be its owner.
              </p>

              {requestSuccess ? (
                <div className="recovery-success">
                  <h3>Request submitted!</h3>
                  <p>{requestMessage}</p>

                  <p>
                    Your request has been saved. Automatic reporter
                    notifications are not available yet.
                  </p>

                  <button
                    className="details-back"
                    onClick={() => {
                      setRequestSuccess(false);
                      setRequestMessage("");
                    }}
                  >
                    Submit another request
                  </button>
                </div>
              ) : (
                <form className="recovery-form" onSubmit={handleSubmit}>
                  <label htmlFor="requester_name">Your name</label>

                  <input
                    id="requester_name"
                    name="requester_name"
                    value={formData.requester_name}
                    onChange={handleChange}
                    maxLength={100}
                    required
                  />

                  <label htmlFor="requester_email">Your email</label>

                  <input
                    id="requester_email"
                    type="email"
                    name="requester_email"
                    value={formData.requester_email}
                    onChange={handleChange}
                    maxLength={254}
                    required
                  />

                  <label htmlFor="message">
                    Why do you think this is yours?
                  </label>

                  <textarea
                    id="message"
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    maxLength={1000}
                    rows={4}
                    placeholder="Describe a detail that can help verify ownership..."
                    required
                  />

                  {requestMessage && (
                    <p className="recovery-message">{requestMessage}</p>
                  )}

                  <button
                    type="submit"
                    className="recovery-submit"
                    disabled={submitting}
                  >
                    {submitting ? "Submitting..." : "Send recovery request"}
                  </button>

                  <p className="recovery-privacy">
                    Your contact details are stored with this request.
                    They are not displayed on the public report card.
                  </p>
                </form>
              )}
            </div>
          )}

          {report.report_type === "lost" && (
            <div className="recovery-panel">
              <h2>Have you found this item?</h2>

              <p>
                If you have found this item, use the Found Item reporting
                form to report it.
              </p>

              <button className="details-back" onClick={onBack}>
                Browse other reports
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default ReportDetails;
