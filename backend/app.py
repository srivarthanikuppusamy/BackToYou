
import os
import re
import sqlite3
import uuid
import time
from pathlib import Path
from datetime import datetime
from functools import wraps

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from werkzeug.security import check_password_hash
from werkzeug.utils import secure_filename

from matching import (
    calculate_similarity,
    get_match_strength,
    get_report_fingerprint
)


# --------------------------------------------------
# 1. APPLICATION CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

DATABASE = BASE_DIR / "backtoyou.db"
UPLOAD_FOLDER = BASE_DIR / "uploads"

ADMIN_USERNAME = os.getenv("BACKTOYOU_ADMIN_USERNAME")
ADMIN_PASSWORD_HASH = os.getenv("BACKTOYOU_ADMIN_PASSWORD_HASH")
SECRET_KEY = os.getenv("BACKTOYOU_SECRET_KEY")

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}

MAX_IMAGE_SIZE = 5 * 1024 * 1024

REPORT_LIMITS = {
    "item_name": 80,
    "category": 60,
    "description": 500,
    "location": 120
}

app = Flask(__name__)

app.config["SECRET_KEY"] = SECRET_KEY or os.urandom(32)
app.config["MAX_CONTENT_LENGTH"] = MAX_IMAGE_SIZE

# Local development defaults. Set BACKTOYOU_ALLOWED_ORIGINS
# to your deployed frontend URL when deploying.
allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "BACKTOYOU_ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": allowed_origins,
            "methods": ["GET", "POST", "PATCH", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"],
        }
    }
)

CORS(
    app,
    origins=[
        origin.strip()
        for origin in allowed_origins.split(",")
        if origin.strip()
    ]
)

UPLOAD_FOLDER.mkdir(parents=True, exist_ok=True)


# --------------------------------------------------
# 2. DATABASE CONNECTION
# --------------------------------------------------

def get_db_connection():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row

    # Enable foreign-key enforcement on every connection.
    connection.execute("PRAGMA foreign_keys = ON")

    return connection


def init_db():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)

    connection = get_db_connection()

    try:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_type TEXT NOT NULL
                    CHECK(report_type IN ('lost', 'found')),
                item_name TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                location TEXT NOT NULL,
                date TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS recovery_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                report_id INTEGER NOT NULL,
                requester_name TEXT NOT NULL,
                requester_email TEXT NOT NULL,
                message TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL,
                FOREIGN KEY (report_id) REFERENCES reports(id)
            )
        """)

        columns = [
            row["name"]
            for row in connection.execute(
                "PRAGMA table_info(reports)"
            ).fetchall()
        ]

        if "image_path" not in columns:
            connection.execute(
                "ALTER TABLE reports ADD COLUMN image_path TEXT"
            )

        connection.commit()

    finally:
        connection.close()


# --------------------------------------------------
# 3. VALIDATION HELPERS
# --------------------------------------------------

def valid_date(value):
    try:
        parsed = datetime.strptime(value, "%Y-%m-%d")
        return parsed.strftime("%Y-%m-%d") == value
    except (ValueError, TypeError):
        return False


def valid_email(value):
    if not isinstance(value, str) or len(value) > 254:
        return False

    return bool(
        re.fullmatch(
            r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+"
            r"@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?"
            r"\.[A-Za-z]{2,}",
            value
        )
    )


def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


# --------------------------------------------------
# 4. IMAGE UPLOAD VALIDATION
# --------------------------------------------------

def save_uploaded_image(image):

    if image is None or image.filename == "":
        return None, None

    original_name = secure_filename(image.filename)

    if not original_name or not allowed_file(original_name):
        return None, "Only JPG, JPEG, PNG and WEBP images are allowed."

    extension = original_name.rsplit(".", 1)[1].lower()

    # Check actual file signature instead of trusting the MIME type.
    header = image.stream.read(12)
    image.stream.seek(0)

    is_jpeg = header.startswith(b"\xff\xd8\xff")
    is_png = header.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = (
        len(header) >= 12
        and header.startswith(b"RIFF")
        and header[8:12] == b"WEBP"
    )

    valid_formats = {
        "jpg": is_jpeg,
        "jpeg": is_jpeg,
        "png": is_png,
        "webp": is_webp
    }

    if not valid_formats.get(extension, False):
        return None, "The file content does not match its image extension."

    unique_name = f"{uuid.uuid4().hex}.{extension}"
    destination = UPLOAD_FOLDER / unique_name

    try:
        image.save(destination)
    except Exception:
        if destination.exists():
            destination.unlink()
        return None, "Unable to save the uploaded image."

    return f"/uploads/{unique_name}", None


@app.errorhandler(413)
def file_too_large(error):
    return jsonify({
        "success": False,
        "message": "Request is too large. Maximum allowed size is 5 MB."
    }), 413


# --------------------------------------------------
# 5. ADMIN AUTHENTICATION
# --------------------------------------------------

def get_admin_serializer():

    if not SECRET_KEY:
        return None

    return URLSafeTimedSerializer(
        SECRET_KEY,
        salt="backtoyou-admin-auth"
    )


# Basic in-memory login protection.
# Five failed attempts within 15 minutes temporarily block an IP.
# This resets when the backend restarts.
login_attempts = {}
LOGIN_MAX_ATTEMPTS = 5
LOGIN_WINDOW_SECONDS = 15 * 60


def check_login_limit(ip_address):

    now = time.time()

    attempts = login_attempts.get(ip_address, [])

    attempts = [
        attempt
        for attempt in attempts
        if now - attempt < LOGIN_WINDOW_SECONDS
    ]

    login_attempts[ip_address] = attempts

    return len(attempts) < LOGIN_MAX_ATTEMPTS


def record_failed_login(ip_address):

    now = time.time()

    attempts = login_attempts.get(ip_address, [])

    attempts = [
        attempt
        for attempt in attempts
        if now - attempt < LOGIN_WINDOW_SECONDS
    ]

    attempts.append(now)
    login_attempts[ip_address] = attempts


def admin_required(function):

    @wraps(function)
    def wrapper(*args, **kwargs):

        authorization = request.headers.get("Authorization", "")

        if not authorization.startswith("Bearer "):
            return jsonify({
                "success": False,
                "message": "Admin login required."
            }), 401

        token = authorization.split(" ", 1)[1].strip()
        serializer = get_admin_serializer()

        if not serializer or not ADMIN_USERNAME:
            return jsonify({
                "success": False,
                "message": "Admin authentication is not configured."
            }), 503

        try:
            token_data = serializer.loads(
                token,
                max_age=8 * 60 * 60
            )

            if (
                not isinstance(token_data, dict)
                or token_data.get("admin") != ADMIN_USERNAME
            ):
                return jsonify({
                    "success": False,
                    "message": "Invalid admin session."
                }), 401

        except SignatureExpired:
            return jsonify({
                "success": False,
                "message": "Your session has expired. Please log in again."
            }), 401

        except BadSignature:
            return jsonify({
                "success": False,
                "message": "Invalid admin session."
            }), 401

        return function(*args, **kwargs)

    return wrapper


# --------------------------------------------------
# 6. GENERAL ROUTES
# --------------------------------------------------

@app.route("/")
def home():
    return jsonify({
        "message": "Welcome to BackToYou API",
        "status": "running"
    })


@app.route("/api/health")
def health():
    return jsonify({
        "success": True,
        "project": "BackToYou",
        "message": "Backend is working properly"
    })


@app.route("/uploads/<path:filename>")
def uploaded_file(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)


# --------------------------------------------------
# 7. CREATE A LOST OR FOUND REPORT
# --------------------------------------------------

@app.route("/api/reports", methods=["POST"])
def create_report():

    if request.is_json:
        data = request.get_json(silent=True)
    elif request.mimetype == "multipart/form-data":
        data = request.form
    else:
        data = None

    if data is None or not hasattr(data, "get"):
        return jsonify({
            "success": False,
            "message": "Please submit valid report data."
        }), 400

    required_fields = [
        "report_type",
        "item_name",
        "category",
        "description",
        "location",
        "date"
    ]

    cleaned_data = {}

    for field in required_fields:

        value = data.get(field)

        if not isinstance(value, str) or not value.strip():
            return jsonify({
                "success": False,
                "message": f"{field.replace('_', ' ').title()} is required."
            }), 400

        value = value.strip()

        if field in REPORT_LIMITS and len(value) > REPORT_LIMITS[field]:
            return jsonify({
                "success": False,
                "message": (
                    f"{field.replace('_', ' ').title()} "
                    f"cannot exceed {REPORT_LIMITS[field]} characters."
                )
            }), 400

        cleaned_data[field] = value

    if cleaned_data["report_type"] not in ["lost", "found"]:
        return jsonify({
            "success": False,
            "message": "Report type must be lost or found."
        }), 400

    if not valid_date(cleaned_data["date"]):
        return jsonify({
            "success": False,
            "message": "Please provide a valid date in YYYY-MM-DD format."
        }), 400

    image_path = None
    saved_image_path = None

    if request.files:
        image = request.files.get("image")

        if image and image.filename:

            image_path, image_error = save_uploaded_image(image)

            if image_error:
                return jsonify({
                    "success": False,
                    "message": image_error
                }), 400

            saved_image_path = UPLOAD_FOLDER / image_path.split("/")[-1]

    connection = get_db_connection()

    try:
        cursor = connection.execute("""
            INSERT INTO reports (
                report_type,
                item_name,
                category,
                description,
                location,
                date,
                created_at,
                image_path
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            cleaned_data["report_type"],
            cleaned_data["item_name"],
            cleaned_data["category"],
            cleaned_data["description"],
            cleaned_data["location"],
            cleaned_data["date"],
            datetime.now().isoformat(timespec="seconds"),
            image_path
        ))

        connection.commit()

        report = connection.execute(
            "SELECT * FROM reports WHERE id = ?",
            (cursor.lastrowid,)
        ).fetchone()

        return jsonify({
            "success": True,
            "message": "Your report has been saved successfully!",
            "report": dict(report)
        }), 201

    except Exception:
        connection.rollback()

        if saved_image_path and saved_image_path.exists():
            saved_image_path.unlink()

        app.logger.exception("Report creation failed")

        return jsonify({
            "success": False,
            "message": "Unable to save your report. Please try again."
        }), 500

    finally:
        connection.close()


# --------------------------------------------------
# 8. RETRIEVE ALL REPORTS WITH FILTERS
# --------------------------------------------------

@app.route("/api/reports", methods=["GET"])
def get_reports():

    report_type = request.args.get("type", "").strip().lower()
    search = request.args.get("search", "").strip()
    category = request.args.get("category", "").strip()

    if report_type and report_type not in ["lost", "found"]:
        return jsonify({
            "success": False,
            "message": "Invalid report type."
        }), 400

    if len(search) > 100 or len(category) > 60:
        return jsonify({
            "success": False,
            "message": "Search or category value is too long."
        }), 400

    connection = get_db_connection()

    try:
        query = "SELECT * FROM reports WHERE 1=1"
        params = []

        if report_type:
            query += " AND report_type = ?"
            params.append(report_type)

        if search:
            query += " AND item_name LIKE ?"
            params.append(f"%{search}%")

        if category:
            query += " AND category = ?"
            params.append(category)

        query += " ORDER BY id DESC"

        rows = connection.execute(query, params).fetchall()

        return jsonify({
            "success": True,
            "count": len(rows),
            "reports": [dict(row) for row in rows]
        })

    finally:
        connection.close()


# --------------------------------------------------
# 9. RETRIEVE ONE REPORT
# --------------------------------------------------

@app.route("/api/reports/<int:report_id>", methods=["GET"])
def get_report_details(report_id):

    connection = get_db_connection()

    try:
        report = connection.execute(
            "SELECT * FROM reports WHERE id = ?",
            (report_id,)
        ).fetchone()

        if report is None:
            return jsonify({
                "success": False,
                "message": "Report not found."
            }), 404

        return jsonify({
            "success": True,
            "report": dict(report)
        })

    finally:
        connection.close()


# --------------------------------------------------
# 10. SUBMIT A RECOVERY REQUEST
# --------------------------------------------------

@app.route("/api/recovery-requests", methods=["POST"])
def create_recovery_request():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Please submit valid request data."
        }), 400

    required_fields = [
        "report_id",
        "requester_name",
        "requester_email",
        "message"
    ]

    for field in required_fields:

        value = data.get(field)

        if value is None or not isinstance(value, (str, int)):
            return jsonify({
                "success": False,
                "message": f"{field.replace('_', ' ').title()} is required."
            }), 400

        if not str(value).strip():
            return jsonify({
                "success": False,
                "message": f"{field.replace('_', ' ').title()} is required."
            }), 400

    try:
        report_id = int(data["report_id"])

        if report_id <= 0:
            raise ValueError

    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Invalid report ID."
        }), 400

    name = data["requester_name"].strip()
    email = data["requester_email"].strip()
    message = data["message"].strip()

    if len(name) > 100 or len(message) > 1000:
        return jsonify({
            "success": False,
            "message": "Name or message is too long."
        }), 400

    if not valid_email(email):
        return jsonify({
            "success": False,
            "message": "Please enter a valid email address."
        }), 400

    connection = get_db_connection()

    try:
        report = connection.execute(
            "SELECT report_type FROM reports WHERE id = ?",
            (report_id,)
        ).fetchone()

        if report is None:
            return jsonify({
                "success": False,
                "message": "Report not found."
            }), 404

        if report["report_type"] != "found":
            return jsonify({
                "success": False,
                "message": "Recovery requests are currently available for found items only."
            }), 400

        cursor = connection.execute("""
            INSERT INTO recovery_requests (
                report_id,
                requester_name,
                requester_email,
                message,
                created_at
            )
            VALUES (?, ?, ?, ?, ?)
        """, (
            report_id,
            name,
            email,
            message,
            datetime.now().isoformat(timespec="seconds")
        ))

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Your recovery request has been submitted!",
            "request_id": cursor.lastrowid
        }), 201

    finally:
        connection.close()


# --------------------------------------------------
# 11. SMART MATCHING FOR LOST REPORTS
# --------------------------------------------------

@app.route("/api/reports/<int:report_id>/matches", methods=["GET"])
def get_report_matches(report_id):

    connection = get_db_connection()

    try:
        report_row = connection.execute(
            "SELECT * FROM reports WHERE id = ?",
            (report_id,)
        ).fetchone()

        if report_row is None:
            return jsonify({
                "success": False,
                "message": "Report not found."
            }), 404

        lost_report = dict(report_row)

        if lost_report["report_type"] != "lost":
            return jsonify({
                "success": False,
                "message": "Matches are available for lost reports only."
            }), 400

        found_rows = connection.execute("""
            SELECT * FROM reports
            WHERE report_type = 'found'
            ORDER BY id DESC
        """).fetchall()

        matches = []
        seen_reports = set()

        for found_row in found_rows:

            found_report = dict(found_row)
            fingerprint = get_report_fingerprint(found_report)

            if fingerprint in seen_reports:
                continue

            seen_reports.add(fingerprint)

            score = calculate_similarity(
                lost_report,
                found_report
            )

            if score >= 25:
                found_report["similarity_score"] = score
                found_report["match_strength"] = get_match_strength(score)
                matches.append(found_report)

        matches.sort(
            key=lambda item: item["similarity_score"],
            reverse=True
        )

        return jsonify({
            "success": True,
            "count": len(matches[:5]),
            "matches": matches[:5]
        })

    except Exception:
        app.logger.exception("Matching failed")

        return jsonify({
            "success": False,
            "message": "Unable to find matching reports."
        }), 500

    finally:
        connection.close()


# --------------------------------------------------
# 12. ADMIN LOGIN
# --------------------------------------------------

@app.route("/api/admin/login", methods=["POST"])
def admin_login():

    if not ADMIN_USERNAME or not ADMIN_PASSWORD_HASH or not SECRET_KEY:
        return jsonify({
            "success": False,
            "message": "Admin authentication is not configured."
        }), 503

    ip_address = request.remote_addr or "unknown"

    if not check_login_limit(ip_address):
        return jsonify({
            "success": False,
            "message": "Too many failed attempts. Please try again after 15 minutes."
        }), 429

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid login details."
        }), 400

    username = data.get("username", "")
    password = data.get("password", "")

    if (
        not isinstance(username, str)
        or not isinstance(password, str)
        or len(username) > 100
        or len(password) > 256
    ):
        return jsonify({
            "success": False,
            "message": "Invalid login details."
        }), 400

    if (
        username != ADMIN_USERNAME
        or not check_password_hash(ADMIN_PASSWORD_HASH, password)
    ):
        record_failed_login(ip_address)

        return jsonify({
            "success": False,
            "message": "Incorrect username or password."
        }), 401

    # Clear failed attempts after successful login.
    login_attempts.pop(ip_address, None)

    serializer = get_admin_serializer()

    token = serializer.dumps({
        "admin": ADMIN_USERNAME
    })

    return jsonify({
        "success": True,
        "message": "Login successful.",
        "token": token
    })


# --------------------------------------------------
# 13. ADMIN DASHBOARD SUMMARY
# --------------------------------------------------

@app.route("/api/admin/summary", methods=["GET"])
@admin_required
def admin_summary():

    connection = get_db_connection()

    try:
        report_stats = connection.execute("""
            SELECT
                COUNT(*) AS total_reports,
                SUM(CASE WHEN report_type = 'lost' THEN 1 ELSE 0 END) AS lost_reports,
                SUM(CASE WHEN report_type = 'found' THEN 1 ELSE 0 END) AS found_reports
            FROM reports
        """).fetchone()

        request_stats = connection.execute("""
            SELECT
                COUNT(*) AS total_requests,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_requests
            FROM recovery_requests
        """).fetchone()

        recent_reports = connection.execute("""
            SELECT
                id,
                report_type,
                item_name,
                category,
                location,
                date,
                created_at,
                image_path
            FROM reports
            ORDER BY id DESC
            LIMIT 8
        """).fetchall()

        return jsonify({
            "success": True,
            "stats": {
                "total_reports": report_stats["total_reports"] or 0,
                "lost_reports": report_stats["lost_reports"] or 0,
                "found_reports": report_stats["found_reports"] or 0,
                "total_requests": request_stats["total_requests"] or 0,
                "pending_requests": request_stats["pending_requests"] or 0
            },
            "recent_reports": [
                dict(report) for report in recent_reports
            ]
        })

    except Exception:
        app.logger.exception("Admin dashboard failed")

        return jsonify({
            "success": False,
            "message": "Unable to load dashboard information."
        }), 500

    finally:
        connection.close()


# --------------------------------------------------
# 14. ADMIN: RETRIEVE RECOVERY REQUESTS
# --------------------------------------------------

@app.route("/api/admin/recovery-requests", methods=["GET"])
@admin_required
def get_admin_recovery_requests():

    connection = get_db_connection()

    try:
        rows = connection.execute("""
            SELECT
                rr.id,
                rr.report_id,
                rr.requester_name,
                rr.requester_email,
                rr.message,
                rr.status,
                rr.created_at,
                r.item_name,
                r.category,
                r.location
            FROM recovery_requests rr
            JOIN reports r ON rr.report_id = r.id
            ORDER BY rr.id DESC
        """).fetchall()

        return jsonify({
            "success": True,
            "count": len(rows),
            "requests": [dict(row) for row in rows]
        })

    except Exception:
        app.logger.exception("Recovery request retrieval failed")

        return jsonify({
            "success": False,
            "message": "Unable to retrieve recovery requests."
        }), 500

    finally:
        connection.close()


# --------------------------------------------------
# 15. ADMIN: UPDATE RECOVERY REQUEST STATUS
# --------------------------------------------------

@app.route(
    "/api/admin/recovery-requests/<int:request_id>",
    methods=["PATCH"]
)
@admin_required
def update_recovery_request(request_id):

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    new_status = data.get("status")

    allowed_statuses = [
        "pending",
        "approved",
        "rejected",
        "resolved"
    ]

    if (
        not isinstance(new_status, str)
        or new_status not in allowed_statuses
    ):
        return jsonify({
            "success": False,
            "message": "Invalid recovery request status."
        }), 400

    connection = get_db_connection()

    try:
        existing = connection.execute(
            "SELECT id FROM recovery_requests WHERE id = ?",
            (request_id,)
        ).fetchone()

        if existing is None:
            return jsonify({
                "success": False,
                "message": "Recovery request not found."
            }), 404

        connection.execute("""
            UPDATE recovery_requests
            SET status = ?
            WHERE id = ?
        """, (new_status, request_id))

        connection.commit()

        return jsonify({
            "success": True,
            "message": "Recovery request status updated.",
            "request_id": request_id,
            "status": new_status
        })

    except Exception:
        connection.rollback()
        app.logger.exception("Recovery request update failed")

        return jsonify({
            "success": False,
            "message": "Unable to update recovery request."
        }), 500

    finally:
        connection.close()


# --------------------------------------------------
# 16. APPLICATION STARTUP
# --------------------------------------------------

# Initialize the database even when started through Gunicorn.
init_db()

if not SECRET_KEY:
    app.logger.warning(
        "BACKTOYOU_SECRET_KEY is missing. Admin authentication is unavailable."
    )


if __name__ == "__main__":

    debug_mode = os.getenv("BACKTOYOU_DEBUG", "true").lower() == "true"

    app.run(
        host="127.0.0.1",
        port=int(os.getenv("PORT", "5000")),
        debug=debug_mode
    )
