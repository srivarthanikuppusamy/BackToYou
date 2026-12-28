
import { useCallback, useEffect, useState } from "react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

function AdminDashboard() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("backtoyou_admin_token") || ""
  );

  const [dashboard, setDashboard] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loginError, setLoginError] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [statusDrafts, setStatusDrafts] = useState({});
  const [updatingId, setUpdatingId] = useState(null);
  const [notice, setNotice] = useState("");

  const logout = useCallback(() => {
    sessionStorage.removeItem("backtoyou_admin_token");
    setToken("");
    setDashboard(null);
    setRequests([]);
    setError("");
    setNotice("");
  }, []);

  const loadDashboard = useCallback(
    async (options = {}) => {
      const preserveNotice = options?.preserveNotice === true;

      if (!token) return;

      setLoading(true);
      setError("");

      if (!preserveNotice) {
        setNotice("");
      }

      try {
        const headers = {
          Authorization: `Bearer ${token}`,
        };

        const [summaryResponse, requestsResponse] =
          await Promise.all([
            fetch(`${API_URL}/api/admin/summary`, { headers }),
            fetch(`${API_URL}/api/admin/recovery-requests`, {
              headers,
            }),
          ]);

        if (
          summaryResponse.status === 401 ||
          requestsResponse.status === 401
        ) {
          logout();
          setLoginError(
            "Your admin session expired. Please log in again."
          );
          return;
        }

        const summary = await summaryResponse.json();
        const recoveryData = await requestsResponse.json();

        if (!summaryResponse.ok || !summary.success) {
          throw new Error(
            summary.message || "Unable to load dashboard."
          );
        }

        if (!requestsResponse.ok || !recoveryData.success) {
          throw new Error(
            recoveryData.message ||
              "Unable to load recovery requests."
          );
        }

        setDashboard(summary);
        setRequests(recoveryData.requests || []);
      } catch (err) {
        setError(
          err.message === "Failed to fetch"
            ? "Cannot connect to the BackToYou server."
            : err.message
        );
      } finally {
        setLoading(false);
      }
    },
    [token, logout]
  );

  useEffect(() => {
    if (token) {
      loadDashboard();
    }
  }, [token, loadDashboard]);

  async function handleLogin(event) {
    event.preventDefault();

    setLoggingIn(true);
    setLoginError("");

    try {
      const response = await fetch(`${API_URL}/api/admin/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Login failed.");
      }

      sessionStorage.setItem(
        "backtoyou_admin_token",
        result.token
      );

      setToken(result.token);
      setPassword("");
    } catch (err) {
      setLoginError(
        err.message === "Failed to fetch"
          ? "Cannot connect to the BackToYou server."
          : err.message
      );
    } finally {
      setLoggingIn(false);
    }
  }

  function changeDraft(requestId, status) {
    setStatusDrafts((previous) => ({
      ...previous,
      [requestId]: status,
    }));
  }

  async function updateRequestStatus(requestId) {
    const selectedStatus = statusDrafts[requestId];

    if (!selectedStatus) return;

    setUpdatingId(requestId);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        `${API_URL}/api/admin/recovery-requests/${requestId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: selectedStatus,
          }),
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        logout();
        setLoginError(
          "Your admin session expired. Please log in again."
        );
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Status update failed."
        );
      }

      setNotice(
        `Request #${requestId} updated to ${selectedStatus}.`
      );

      await loadDashboard({
        preserveNotice: true,
      });

      setStatusDrafts((previous) => {
        const updated = { ...previous };
        delete updated[requestId];
        return updated;
      });
    } catch (err) {
      setError(err.message || "Unable to update request.");
    } finally {
      setUpdatingId(null);
    }
  }

  function formatDate(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  if (!token) {
    return (
      <section className="admin-section" id="admin">
        <div className="admin-login-wrap">
          <p className="browse-eyebrow">
            BACKTOYOU / ADMINISTRATION
          </p>

          <h2>Admin sign in</h2>

          <p className="admin-login-description">
            Sign in to manage campus reports and recovery requests.
          </p>

          <form
            className="admin-login-form"
            onSubmit={handleLogin}
          >
            <label htmlFor="admin_username">Username</label>

            <input
              id="admin_username"
              value={username}
              onChange={(event) =>
                setUsername(event.target.value)
              }
              autoComplete="username"
              required
            />

            <label htmlFor="admin_password">Password</label>

            <input
              id="admin_password"
              type="password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              autoComplete="current-password"
              required
            />

            {loginError && (
              <p className="admin-login-error" role="alert">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="admin-login-button"
              disabled={loggingIn}
            >
              {loggingIn
                ? "Signing in..."
                : "Sign in to dashboard"}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const stats = dashboard?.stats;

  return (
    <section className="admin-section" id="admin">
      <div className="admin-container">
        <div className="admin-heading">
          <div>
            <p className="browse-eyebrow">
              BACKTOYOU / ADMINISTRATION
            </p>

            <h2>Dashboard overview</h2>

            <p>
              Manage campus reports and recovery requests.
            </p>
          </div>

          <div className="admin-actions">
            <button
              type="button"
              className="admin-refresh"
              onClick={() => loadDashboard()}
              disabled={loading}
            >
              {loading ? "Loading..." : "Refresh data ↻"}
            </button>

            <button
              type="button"
              className="admin-logout"
              onClick={logout}
            >
              Log out
            </button>
          </div>
        </div>

        {error && (
          <div className="admin-error" role="alert">
            {error}

            <button
              type="button"
              onClick={() => loadDashboard()}
            >
              Try again
            </button>
          </div>
        )}

        {notice && (
          <p className="admin-notice" role="status">
            {notice}
          </p>
        )}

        {loading && !dashboard && (
          <p className="admin-loading">
            Loading dashboard information...
          </p>
        )}

        {stats && (
          <>
            <div className="admin-stats-grid">
              <article className="admin-stat">
                <span>Total reports</span>
                <strong>{stats.total_reports}</strong>
                <small>All submitted reports</small>
              </article>

              <article className="admin-stat">
                <span>Lost items</span>
                <strong>{stats.lost_reports}</strong>
                <small>Items reported missing</small>
              </article>

              <article className="admin-stat">
                <span>Found items</span>
                <strong>{stats.found_reports}</strong>
                <small>Items reported found</small>
              </article>

              <article className="admin-stat">
                <span>Recovery requests</span>
                <strong>{stats.total_requests}</strong>
                <small>
                  {stats.pending_requests} pending requests
                </small>
              </article>
            </div>

            <div className="admin-recent">
              <div className="admin-recent-heading">
                <div>
                  <p className="browse-eyebrow">
                    LATEST ACTIVITY
                  </p>
                  <h3>Recent reports</h3>
                </div>

                <span>
                  {dashboard.recent_reports.length} latest records
                </span>
              </div>

              {dashboard.recent_reports.length === 0 ? (
                <div className="admin-empty">
                  No reports have been submitted yet.
                </div>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Report</th>
                        <th>Item</th>
                        <th>Category</th>
                        <th>Location</th>
                        <th>Date</th>
                      </tr>
                    </thead>

                    <tbody>
                      {dashboard.recent_reports.map((report) => (
                        <tr key={report.id}>
                          <td>
                            <span
                              className={`report-status ${report.report_type}`}
                            >
                              {report.report_type.toUpperCase()}
                            </span>

                            <small className="admin-report-id">
                              #{report.id}
                            </small>
                          </td>

                          <td>{report.item_name}</td>
                          <td>{report.category}</td>
                          <td>{report.location}</td>
                          <td>{report.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="admin-recent admin-requests">
              <div className="admin-recent-heading">
                <div>
                  <p className="browse-eyebrow">
                    ITEM RECOVERY
                  </p>
                  <h3>Recovery requests</h3>
                </div>

                <span>{requests.length} total requests</span>
              </div>

              {requests.length === 0 ? (
                <div className="admin-empty">
                  No recovery requests have been submitted yet.
                </div>
              ) : (
                <div className="admin-request-list">
                  {requests.map((request) => {
                    const selectedStatus =
                      statusDrafts[request.id] || request.status;

                    return (
                      <article
                        className="admin-request-card"
                        key={request.id}
                      >
                        <div className="admin-request-top">
                          <div>
                            <p className="admin-request-id">
                              REQUEST #{request.id}
                            </p>

                            <h4>{request.item_name}</h4>

                            <span className="admin-request-report">
                              Found report #{request.report_id}
                            </span>
                          </div>

                          <span
                            className={`request-status-badge ${request.status}`}
                          >
                            {request.status}
                          </span>
                        </div>

                        <div className="admin-request-information">
                          <div>
                            <span>Requester</span>
                            <strong>
                              {request.requester_name}
                            </strong>
                          </div>

                          <div>
                            <span>Email</span>
                            <strong>
                              {request.requester_email}
                            </strong>
                          </div>

                          <div>
                            <span>Category</span>
                            <strong>{request.category}</strong>
                          </div>

                          <div>
                            <span>Found location</span>
                            <strong>{request.location}</strong>
                          </div>

                          <div>
                            <span>Submitted</span>
                            <strong>
                              {formatDate(request.created_at)}
                            </strong>
                          </div>
                        </div>

                        <div className="admin-request-message">
                          <span>Ownership explanation</span>
                          <p>{request.message}</p>
                        </div>

                        <div className="admin-request-controls">
                          <label htmlFor={`status-${request.id}`}>
                            Update status
                          </label>

                          <select
                            id={`status-${request.id}`}
                            value={selectedStatus}
                            onChange={(event) =>
                              changeDraft(
                                request.id,
                                event.target.value
                              )
                            }
                          >
                            <option value="pending">
                              Pending
                            </option>
                            <option value="approved">
                              Approved
                            </option>
                            <option value="rejected">
                              Rejected
                            </option>
                            <option value="resolved">
                              Resolved
                            </option>
                          </select>

                          <button
                            type="button"
                            onClick={() =>
                              updateRequestStatus(request.id)
                            }
                            disabled={
                              updatingId === request.id ||
                              selectedStatus === request.status
                            }
                          >
                            {updatingId === request.id
                              ? "Saving..."
                              : "Save status"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default AdminDashboard;
