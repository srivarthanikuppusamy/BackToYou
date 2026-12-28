
# BackToYou

### A Campus Lost & Found Community

**Helping lost belongings find their way back to their owners.**

<p align="center">
  <a href="https://back-to-you-mu.vercel.app/">Live Demo</a> •
  <a href="https://github.com/srivarthanikuppusamy/BackToYou">GitHub Repository</a> •
  <a href="https://backtoyou-api-o3jk.onrender.com/api/health">API Health</a>
</p>

---

## About the Project

BackToYou is a web-based campus lost-and-found platform designed to make reporting, discovering, and recovering misplaced belongings easier within college communities.

Students can report lost or found items, browse available reports, and submit recovery requests. The platform also provides an administrative dashboard to manage reports and monitor recovery activity.

**Our mission:** To create a centralized digital space where lost belongings have a better chance of finding their owners.

## Features

- Lost Item Reporting
- Found Item Reporting
- Browse Lost and Found Reports
- Smart Item Matching
- Similarity Scores and Match Strength
- Recovery Request Submission
- Administrative Dashboard
- Report and Request Management
- Secure Admin Authentication

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Backend | Python, Flask |
| Database | SQLite |
| API | REST API |
| Authentication | Werkzeug, ItsDangerous |
| Deployment | Vercel, Render |
| Version Control | Git, GitHub |

## System Architecture

```text
                 BackToYou
                     |
          +----------+----------+
          |                     |
       Frontend               Backend
     React + Vite              Flask
          |                     |
        Vercel                Render
                                |
                           REST API
                                |
                             SQLite
```

## Live Deployment

| Service | Platform | URL |
|---|---|---|
| Frontend | Vercel | [Open Application](https://back-to-you-mu.vercel.app/) |
| Backend | Render | [Backend URL](https://backtoyou-api-o3jk.onrender.com/) |
| API Health | Render | [Check API Status](https://backtoyou-api-o3jk.onrender.com/api/health) |
| Source Code | GitHub | [View Repository](https://github.com/srivarthanikuppusamy/BackToYou) |

## Project Structure

```text
BackToYou/
│
├── backend/
│   ├── app.py
│   ├── matching.py
│   └── uploads/
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── AdminDashboard.jsx
│   │   ├── BrowseReports.jsx
│   │   ├── ReportDetails.jsx
│   │   └── index.css
│   │
│   └── package.json
│
├── requirements.txt
├── .gitignore
└── README.md
```

## Installation and Setup

### Prerequisites

- Python
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/srivarthanikuppusamy/BackToYou.git
cd BackToYou
```

### 2. Backend Setup

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it in Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the backend environment variables locally. Keep credentials and secret keys private.

### 3. Run the Backend

```bash
python backend/app.py
```

### 4. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend folder:

```env
VITE_API_URL=http://127.0.0.1:5000
```

Start the development server:

```bash
npm run dev
```

Open the local URL provided by Vite.

## API Health Check

**Endpoint:**

```http
GET /api/health
```

**Successful Response:**

```json
{
  "message": "Backend is working properly",
  "project": "BackToYou",
  "success": true
}
```

## Security

- Passwords are stored using secure password hashing.
- Admin credentials are managed through environment variables.
- Secret keys are kept outside the public repository.
- CORS is configured for the deployed frontend.
- Sensitive configuration files are excluded from version control.

## Future Enhancements

- Email notifications for potential matches.
- Advanced item-matching algorithms.
- Image-based item recognition.
- Improved user verification.
- Support for multiple campus communities.

## Project Information

| Detail | Description |
|---|---|
| Project Name | BackToYou |
| Project Category | Full-Stack Web Application |
| Domain | Campus Lost & Found |
| Development Type | Individual Project |
| Frontend | React.js |
| Backend | Python Flask |
| Database | SQLite |
| Deployment | Vercel and Render |

## Author

**Srivarthani K**

B.Sc. Computer Science with Artificial Intelligence

Sri Ramakrishna College of Arts & Science for Women, Coimbatore

- [GitHub Profile](https://github.com/srivarthanikuppusamy)
- [Project Repository](https://github.com/srivarthanikuppusamy/BackToYou)

---

<p align="center">
  <strong>BackToYou</strong><br>
  Every lost item deserves a way back.
</p>
