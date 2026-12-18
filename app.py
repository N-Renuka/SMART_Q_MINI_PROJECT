
import os
import re

from flask import (

    Flask, render_template, request, jsonify,
    session, redirect, url_for
)
from flask_cors import CORS
from database import db
from werkzeug.security import generate_password_hash, check_password_hash

from models import User, Token, Staff, StaffService


# =====================================================
# FLASK CONFIGURATION
# =====================================================

app = Flask(

    __name__,
    template_folder="frontend/templates",
    static_folder="frontend/static",
    static_url_path="/static"
)

# Use an environment variable for the secret key.
# The fallback is ONLY for local development.
IS_PRODUCTION = (
    os.environ.get("SMARTQ_ENV", "").lower() == "production"
)

SECRET_KEY = os.environ.get("SMARTQ_SECRET_KEY")

if IS_PRODUCTION and not SECRET_KEY:
    raise RuntimeError(
        "SMARTQ_SECRET_KEY must be configured in production."
    )

app.secret_key = SECRET_KEY or "smartq-local-development-only-change-this-key"

app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///smartq.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# Session security
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = IS_PRODUCTION
app.config["PERMANENT_SESSION_LIFETIME"] = 60 * 60 * 8

db.init_app(app)


# =====================================================
# CORS CONFIGURATION
# =====================================================

# For local development, allow the Flask frontend and
# common local frontend development ports.
default_origins = [
    "http://127.0.0.1:5000",
    "http://localhost:5000",
    "http://127.0.0.1:5500",
    "http://localhost:5500"
]

configured_origins = os.environ.get("CORS_ALLOWED_ORIGINS")

allowed_origins = (
    [origin.strip() for origin in configured_origins.split(",") if origin.strip()]
    if configured_origins
    else default_origins
)

CORS(
    app,
    origins=allowed_origins,
    supports_credentials=True
)


# =====================================================
# API ROUTES
# =====================================================

from routes.token_routes import token_bp
from routes.user_routes import user_bp

app.register_blueprint(token_bp, url_prefix="/api")
app.register_blueprint(user_bp, url_prefix="/api")


# =====================================================
# ALLOWED STAFF SERVICES
# Must match the services in booking.js
# =====================================================

STAFF_ALLOWED_SERVICES = {

    "Bank": [
        "Cash Deposit",
        "Cheque Deposit",
        "Fixed Deposit",
        "Cash Withdrawal",
        "Cheque Withdrawal",
        "New Account Opening",
        "Account Details Update",
        "Account Closure",
        "Debit Card",
        "Credit Card",
        "Card Replacement",
        "Personal Loan",
        "Education Loan",
        "Home Loan",
        "Passbook Update",
        "Bank Statement",
        "KYC Update"
    ],

    "Hospital": [
        "Complete Blood Count (CBC)",
        "Typhoid Test - Widal",
        "Typhidot Test",
        "Dengue NS1 Antigen",
        "Dengue Antibodies",
        "Malaria Smear",
        "Malaria Rapid Antigen",
        "CRP Test",
        "ESR Test",
        "Stool Routine",
        "Stool Culture",
        "Liver Function Test (LFT)",
        "Amylase Test",
        "Lipase Test",
        "Serum Electrolytes",
        "Kidney Function Test (KFT)",
        "Doctor Consultation",
        "General Health Checkup",
        "Follow-up Consultation"
    ],

    "Government": [
        "Aadhaar Update",
        "PAN Card Services",
        "Income Certificate",
        "Caste Certificate",
        "Residence Certificate",
        "Birth Certificate",
        "Death Certificate",
        "Land Records",
        "Property Services",
        "Driving Licence",
        "Vehicle Registration",
        "Application Submission",
        "Document Verification"
    ],

    "Outpass": [
        "Weekend Holiday",
        "Semester Break",
        "Festival Holiday",
        "Personal Work",
        "Shopping",
        "Bank Work",
        "Hospital Visit",
        "Medical Emergency",
        "Family Function",
        "Family Emergency",
        "Other Approved Work"
    ]
}


# =====================================================
# CREATE DATABASE TABLES
# =====================================================

with app.app_context():
    db.create_all()


# =====================================================
# FRONTEND PAGE ROUTES
# =====================================================

@app.route("/")
@app.route("/index.html")
def home():
    return render_template("index.html")

@app.route('/features')
def features():
    return render_template('features.html')


@app.route('/about')
def about():
    return render_template('about.html')


@app.route("/login")
@app.route("/login.html")
def login():
    return render_template("login.html")


@app.route("/register")
@app.route("/register.html")
def register():
    return render_template("register.html")


@app.route("/booking")
@app.route("/booking.html")
def booking():
    return render_template("booking.html")


@app.route("/dashboard")
@app.route("/dashboard.html")
def dashboard():
    return render_template("dashboard.html")


# =====================================================
# STAFF LOGIN PAGE
# =====================================================

@app.route("/staff-login", methods=["GET"])
def staff_login_page():
    return render_template("staff_login.html")


# =====================================================
# STAFF LOGIN API
# =====================================================

@app.route("/staff-login", methods=["POST"])
def staff_login():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data"
        }), 400

    username = (data.get("username") or "").strip()
    password = data.get("password", "")

    if not isinstance(password, str):
        return jsonify({
            "error": "Invalid password"
        }), 400

    if not username or not password:
        return jsonify({
            "error": "Please enter your staff email/ID and password"
        }), 400

    if len(username) > 120 or len(password) > 128:
        return jsonify({
            "error": "Invalid staff email/ID or password"
        }), 400

    staff_member = Staff.query.filter(
        (Staff.email == username.lower()) |
        (Staff.staff_id == username)
    ).first()

    if not staff_member or not check_password_hash(
        staff_member.password, password
    ):
        return jsonify({
            "error": "Invalid staff email/ID or password"
        }), 401

    # Clear any previous session
    session.clear()

    # Create staff session
    session["staff_logged_in"] = True
    session["staff_user_id"] = staff_member.id
    session.permanent = True

    assigned_services = [
        item.service_name
        for item in staff_member.assigned_services
    ]

    return jsonify({

        "message": "Staff login successful",

        "staff_id": staff_member.id,
        "name": staff_member.name,
        "email": staff_member.email,

        "institution_name": staff_member.institution_name,
        "industry": staff_member.industry,
        "work_role": staff_member.work_role,

        "assigned_services": assigned_services

    }), 200


# =====================================================
# STAFF DASHBOARD
# =====================================================

@app.route("/staff")
def staff():

    if not session.get("staff_logged_in"):
        return redirect(url_for("staff_login_page"))

    staff_member = db.session.get(
        Staff,
        session.get("staff_user_id")
    )

    if not staff_member:
        session.clear()
        return redirect(url_for("staff_login_page"))

    return render_template(
        "staff.html",
        staff_member=staff_member
    )


# =====================================================
# STAFF LOGOUT
# =====================================================

@app.route("/staff-logout")
def staff_logout():

    session.clear()

    return redirect(url_for("staff_login_page"))


# =====================================================
# STAFF REGISTRATION PAGE
# =====================================================

@app.route("/staff-register", methods=["GET"])
def staff_register_page():
    return render_template("staff_register.html")


# =====================================================
# STAFF REGISTRATION API
# =====================================================

@app.route("/staff-register", methods=["POST"])
def staff_register():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid request data"
        }), 400

    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    phone = (data.get("phone") or "").strip()
    staff_id = (data.get("staff_id") or "").strip()

    industry = (data.get("industry") or "").strip()

    institution_name = (
        data.get("institution_name") or ""
    ).strip()

    work_role = (data.get("work_role") or "").strip()
    password = data.get("password", "")

    assigned_services = data.get("assigned_services", [])

    # -------------------------------------------------
    # VALIDATE REQUIRED FIELDS
    # -------------------------------------------------

    if not all([
        name,
        email,
        phone,
        staff_id,
        industry,
        institution_name,
        work_role,
        password
    ]):
        return jsonify({
            "error": "Please fill in all required fields"
        }), 400

    # -------------------------------------------------
    # VALIDATE INPUT TYPES
    # -------------------------------------------------

    if not all(isinstance(value, str) for value in [
        name, email, phone, staff_id,
        industry, institution_name, work_role, password
    ]):
        return jsonify({
            "error": "Invalid input format"
        }), 400

    # -------------------------------------------------
    # VALIDATE INDUSTRY
    # -------------------------------------------------

    if industry not in STAFF_ALLOWED_SERVICES:
        return jsonify({
            "error": "Invalid industry selected"
        }), 400

    # -------------------------------------------------
    # VALIDATE NAME
    # -------------------------------------------------

    if len(name) > 100 or not re.fullmatch(
        r"[A-Za-z\s.'-]+", name
    ):
        return jsonify({
            "error": "Enter a valid staff name"
        }), 400

    # -------------------------------------------------
    # VALIDATE EMAIL
    # -------------------------------------------------

    if len(email) > 120 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        return jsonify({
            "error": "Enter a valid email address"
        }), 400

    # -------------------------------------------------
    # VALIDATE PHONE
    # -------------------------------------------------

    if not phone.isdigit() or len(phone) != 10:
        return jsonify({
            "error": "Enter a valid 10-digit phone number"
        }), 400

    # -------------------------------------------------
    # VALIDATE PASSWORD
    # -------------------------------------------------

    if len(password) < 8 or len(password) > 128:
        return jsonify({
            "error": "Password must contain 8 to 128 characters"
        }), 400

    # -------------------------------------------------
    # VALIDATE ASSIGNED SERVICES
    # -------------------------------------------------

    if not isinstance(assigned_services, list):
        return jsonify({
            "error": "Assigned services must be a list"
        }), 400

    if any(not isinstance(service, str) for service in assigned_services):
        return jsonify({
            "error": "Invalid assigned service"
        }), 400

    assigned_services = list(dict.fromkeys(
        service.strip()
        for service in assigned_services
        if service.strip()
    ))

    if not assigned_services:
        return jsonify({
            "error": "Please select at least one assigned service"
        }), 400

    if len(assigned_services) > 20:
        return jsonify({
            "error": "You can select a maximum of 20 services"
        }), 400

    # Check that all selected services belong to the industry
    allowed_services = STAFF_ALLOWED_SERVICES[industry]

    if any(
        service not in allowed_services
        for service in assigned_services
    ):
        return jsonify({
            "error": "One or more selected services are invalid for this industry"
        }), 400

    # -------------------------------------------------
    # VALIDATE TEXT LENGTHS
    # -------------------------------------------------

    if len(staff_id) > 50:
        return jsonify({
            "error": "Staff ID cannot exceed 50 characters"
        }), 400

    if len(institution_name) > 150:
        return jsonify({
            "error": "Institution name cannot exceed 150 characters"
        }), 400

    if len(work_role) > 100:
        return jsonify({
            "error": "Work role cannot exceed 100 characters"
        }), 400

    # -------------------------------------------------
    # CHECK DUPLICATE STAFF
    # -------------------------------------------------

    existing_staff = Staff.query.filter(
        (Staff.email == email) |
        (Staff.staff_id == staff_id)
    ).first()

    if existing_staff:
        return jsonify({
            "error": "This email or staff ID is already registered"
        }), 409

    # -------------------------------------------------
    # SAVE STAFF AND ASSIGNED SERVICES
    # -------------------------------------------------

    try:

        new_staff = Staff(

            name=name,
            email=email,
            phone=phone,
            staff_id=staff_id,

            industry=industry,
            institution_name=institution_name,
            work_role=work_role,

            password=generate_password_hash(password)

        )

        db.session.add(new_staff)

        # Generate staff database ID
        db.session.flush()

        # Save multiple services
        for service in assigned_services:

            service_assignment = StaffService(

                staff_id=new_staff.id,
                service_name=service

            )

            db.session.add(service_assignment)

        # Save everything together
        db.session.commit()

        return jsonify({

            "message": "Staff registration successful",

            "staff_id": new_staff.id,
            "name": new_staff.name,

            "industry": new_staff.industry,
            "institution_name": new_staff.institution_name,

            "assigned_services": assigned_services

        }), 201

    except Exception:

        db.session.rollback()

        app.logger.exception(
            "Staff registration failed"
        )

        return jsonify({
            "error": "Unable to complete staff registration"
        }), 500


# =====================================================
# RUN APPLICATION
# =====================================================

if __name__ == "__main__":

    debug_mode = (
        os.environ.get("SMARTQ_DEBUG", "").lower() == "true"
    )

    app.run(
        debug=debug_mode,
        host="127.0.0.1",
        port=5000
    )
