from models import User, Token, Staff
from flask import Flask, render_template, request, jsonify, session, redirect, url_for
from flask_cors import CORS
from database import db
from werkzeug.security import generate_password_hash, check_password_hash

# Flask configuration
app = Flask(
    __name__,
    template_folder="frontend/templates",
    static_folder="frontend/static",
    static_url_path="/static"
)
app.secret_key = "smartq-development-secret-key"
# Database configuration
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///smartq.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# Initialize database
db.init_app(app)

# Enable CORS
CORS(app)

# Import models
from models import User, Token

# Import API routes
from routes.token_routes import token_bp
from routes.user_routes import user_bp

# Register API routes
app.register_blueprint(token_bp, url_prefix="/api")
app.register_blueprint(user_bp, url_prefix="/api")

# Create database tables
with app.app_context():
    db.create_all()


# =========================
# FRONTEND PAGE ROUTES
# =========================

@app.route("/")
@app.route("/index.html")
def home():
    return render_template("index.html")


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

# =========================
# STAFF DASHBOARD ROUTE
# =========================

# =========================
# STAFF LOGIN AND DASHBOARD
# =========================

@app.route("/staff-login", methods=["GET"])
def staff_login_page():
    return render_template("staff_login.html")


@app.route("/staff-login", methods=["POST"])
def staff_login():
    data = request.get_json(silent=True) or {}

    username = data.get("username", "").strip()
    password = data.get("password", "")

    staff_member = Staff.query.filter(
        (Staff.email == username.lower()) |
        (Staff.staff_id == username)
    ).first()

    if staff_member and check_password_hash(
        staff_member.password, password
    ):
        session["staff_logged_in"] = True
        session["staff_user_id"] = staff_member.id

        return jsonify({
            "message": "Staff login successful"
        }), 200

    return jsonify({
        "error": "Invalid staff email/ID or password"
    }), 401


@app.route("/staff")
def staff():
    if not session.get("staff_logged_in"):
        return redirect(url_for("staff_login_page"))

    staff_member = Staff.query.get(session.get("staff_user_id"))

    if not staff_member:
        session.clear()
        return redirect(url_for("staff_login_page"))

    return render_template(
        "staff.html",
        staff_member=staff_member
    )


@app.route("/staff-logout")
def staff_logout():

    session.pop("staff_logged_in", None)

    return redirect(url_for("staff_login_page"))

# =========================
# STAFF REGISTRATION
# =========================

@app.route("/staff-register", methods=["GET"])
def staff_register_page():
    return render_template("staff_register.html")


@app.route("/staff-register", methods=["POST"])
def staff_register():
    data = request.get_json(silent=True) or {}

    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    phone = data.get("phone", "").strip()
    staff_id = data.get("staff_id", "").strip()
    industry = data.get("industry", "").strip()
    institution_name = data.get("institution_name", "").strip()
    work_role = data.get("work_role", "").strip()
    password = data.get("password", "")

    if not all([
        name, email, phone, staff_id,
        industry, institution_name, work_role, password
    ]):
        return jsonify({"error": "Please fill in all required fields"}), 400

    if len(password) < 8:
        return jsonify({"error": "Password must contain at least 8 characters"}), 400

    existing_staff = Staff.query.filter(
        (Staff.email == email) | (Staff.staff_id == staff_id)
    ).first()

    if existing_staff:
        return jsonify({
            "error": "This email or staff ID is already registered"
        }), 409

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
    db.session.commit()

    return jsonify({
        "message": "Staff registration successful"
    }), 201

# =========================
# RUN APPLICATION
# =========================

if __name__ == "__main__":
    app.run(debug=True)
