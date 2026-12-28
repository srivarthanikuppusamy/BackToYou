
import AdminDashboard from "./AdminDashboard";
import { useEffect, useState } from "react";
import BrowseReports from "./BrowseReports";
import "./index.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:5000";

const steps = [
  {
    number: "01",
    title: "Tell us about it",
    description:
      "Report something you've lost or something you've found on campus.",
  },
  {
    number: "02",
    title: "Find a connection",
    description:
      "Explore reports and discover items that could be yours.",
  },
  {
    number: "03",
    title: "Bring it back",
    description:
      "Follow the recovery process and help belongings find their owners.",
  },
];

const emptyForm = {
  item_name: "",
  category: "",
  description: "",
  location: "",
  date: "",
};

function App() {
  const [reportType, setReportType] = useState("lost");
  const [formData, setFormData] = useState(emptyForm);
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setMessage("");
  }

  function handleImageChange(event) {
    const selectedFile = event.target.files?.[0];

    if (!selectedFile) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setMessage("Please select a JPG, PNG or WEBP image.");
      setMessageType("error");
      event.target.value = "";
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setMessage("Image size must be 5 MB or less.");
      setMessageType("error");
      event.target.value = "";
      return;
    }

    setImage(selectedFile);
    setImagePreview(URL.createObjectURL(selectedFile));
    setMessage("");
    setMessageType("");
  }

  function removeImage() {
    setImage(null);
    setImagePreview("");

    const input = document.getElementById("item_image");

    if (input) {
      input.value = "";
    }
  }

  function chooseReportType(type) {
    setReportType(type);
    setFormData(emptyForm);
    removeImage();
    setMessage("");
    setMessageType("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setMessage("");
    setSubmitting(true);

    try {
      const submissionData = new FormData();

      Object.entries({
        ...formData,
        report_type: reportType,
      }).forEach(([key, value]) => {
        submissionData.append(key, value);
      });

      if (image) {
        submissionData.append("image", image);
      }

      const response = await fetch(`${API_URL}/api/reports`, {
        method: "POST",
        body: submissionData,
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Could not submit your report."
        );
      }

      setMessage(`Report #${result.report.id}: ${result.message}`);
      setMessageType("success");
      setFormData(emptyForm);
      removeImage();

      event.target.reset();
    } catch (error) {
      setMessage(
        error.message === "Failed to fetch"
          ? "Cannot connect to the server. Please check that the BackToYou backend is running."
          : error.message
      );

      setMessageType("error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app">
      <header className="navbar">
        <a className="brand" href="#">
          <span className="brand-mark">b.</span>
          <span>BackToYou</span>
        </a>

        <nav className="nav-links">
          <a href="#how-it-works">How it works</a>
          <a href="#our-purpose">Our purpose</a>
          <a href="#admin">Admin</a>
          <a href="#report" className="nav-cta">
            Report an item <span>↗</span>
          </a>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-line"></span>
              A CAMPUS LOST & FOUND COMMUNITY
            </p>

            <h1>
              Lost something?
              <br />
              <em>Let's bring it</em>
              <br />
              back to you.
            </h1>

            <p className="hero-description">
              A misplaced notebook, a forgotten water bottle,
              a set of keys. Every lost belonging deserves
              a way home. Let's help make that happen.
            </p>

            <div className="hero-actions">
              <a
                href="#report"
                className="primary-button"
                onClick={() => chooseReportType("lost")}
              >
                I lost something <span>↗</span>
              </a>

              <a
                href="#report"
                className="secondary-button"
                onClick={() => chooseReportType("found")}
              >
                I found something
              </a>
            </div>

            <p className="hero-footnote">
              A little help from your campus community goes a long way.
            </p>
          </div>

          <div className="hero-art">
            <div className="art-note">
              <span className="note-label">A LITTLE REMINDER</span>
              <div className="note-illustration">↗</div>
              <p>
                What is lost
                <br />
                can be found.
              </p>
              <span className="note-footer">BACKTOYOU · 001</span>
            </div>

            <div className="art-caption">
              <span className="caption-dot"></span>
              MADE FOR CAMPUS COMMUNITIES
            </div>
          </div>
        </section>

        <section className="how-section" id="how-it-works">
          <div className="section-heading">
            <div>
              <p className="eyebrow">THE WAY BACK</p>
              <h2>
                Three steps.
                <br />
                <em>One less worry.</em>
              </h2>
            </div>

            <p className="section-intro">
              Finding a lost belonging shouldn't be difficult.
              We make the process simple, clear and community-driven.
            </p>
          </div>

          <div className="steps">
            {steps.map((step) => (
              <article className="step" key={step.number}>
                <span className="step-number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="report-section" id="report">
          <div className="report-heading">
            <p className="eyebrow">START WITH A REPORT</p>
            <h2>
              Let's find its way <em>home.</em>
            </h2>
            <p>
              Tell us a little about the item. Your report helps
              the campus community make a connection.
            </p>
          </div>

          <div className="report-form-wrap">
            <div className="form-switch">
              <button
                type="button"
                className={
                  reportType === "lost"
                    ? "switch-option active"
                    : "switch-option"
                }
                onClick={() => chooseReportType("lost")}
              >
                I lost something
              </button>

              <button
                type="button"
                className={
                  reportType === "found"
                    ? "switch-option active"
                    : "switch-option"
                }
                onClick={() => chooseReportType("found")}
              >
                I found something
              </button>
            </div>

            <form className="report-form" onSubmit={handleSubmit}>
              <div className="form-intro">
                <span className="form-number">01 / ITEM DETAILS</span>
                <p>
                  {reportType === "lost"
                    ? "Describe the item you're looking for."
                    : "Describe the item you've found."}
                </p>
              </div>

              <div className="form-field">
                <label htmlFor="item_name">Item name</label>
                <input
                  id="item_name"
                  name="item_name"
                  type="text"
                  placeholder="e.g. Blue water bottle"
                  value={formData.item_name}
                  onChange={handleChange}
                  maxLength={80}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="category">Category</label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  required
                >
                  <option value="">Choose a category</option>
                  <option value="Electronics">Electronics</option>
                  <option value="Books and stationery">
                    Books and stationery
                  </option>
                  <option value="Bags and accessories">
                    Bags and accessories
                  </option>
                  <option value="Clothing">Clothing</option>
                  <option value="Identity cards">Identity cards</option>
                  <option value="Keys">Keys</option>
                  <option value="Water bottles">Water bottles</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  name="description"
                  placeholder="Add colour, brand, distinctive marks or other useful details..."
                  value={formData.description}
                  onChange={handleChange}
                  rows="4"
                  maxLength={500}
                  required
                />
                <span className="field-hint">
                  {formData.description.length}/500 characters
                </span>
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="location">
                    {reportType === "lost"
                      ? "Where did you lose it?"
                      : "Where did you find it?"}
                  </label>

                  <input
                    id="location"
                    name="location"
                    type="text"
                    placeholder="e.g. Library, Block A"
                    value={formData.location}
                    onChange={handleChange}
                    maxLength={120}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="date">
                    {reportType === "lost"
                      ? "Date lost"
                      : "Date found"}
                  </label>

                  <input
                    id="date"
                    name="date"
                    type="date"
                    value={formData.date}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-field image-upload-field">
                <label htmlFor="item_image">
                  Item photograph (optional)
                </label>

                <p className="field-hint">
                  Add a clear photo to help others recognise the item.
                  JPG, PNG or WEBP. Maximum 5 MB.
                </p>

                <input
                  id="item_image"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleImageChange}
                />

                {imagePreview && (
                  <div className="image-preview">
                    <img
                      src={imagePreview}
                      alt="Selected item preview"
                    />

                    <button
                      type="button"
                      className="remove-image-button"
                      onClick={removeImage}
                    >
                      Remove photo
                    </button>
                  </div>
                )}
              </div>

              <button
                className="submit-button"
                type="submit"
                disabled={submitting}
              >
                {submitting ? "Submitting..." : "Submit my report"}
                <span>↗</span>
              </button>

              {message && (
                <p
                  className={`form-message ${messageType}`}
                  role="status"
                >
                  {message}
                </p>
              )}

              <p className="privacy-note">
                Please don't include passwords, PINs or other sensitive
                personal information.
              </p>
            </form>
          </div>
        </section>

        <BrowseReports />
        <AdminDashboard />
      </main>

      <footer id="our-purpose">
        <div className="footer-top">
          <a className="footer-brand" href="#">
            BackToYou.
          </a>
          <p>Lost things find their way back.</p>
        </div>

        <div className="footer-bottom">
          <span>BUILT FOR CAMPUS COMMUNITIES</span>
          <span>MADE WITH CARE · 2026</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
