
import re
import math

from flask import (
    Blueprint,
    request,
    jsonify,
    session,
    current_app
)

from database import db
from models import User

from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)


user_bp = Blueprint("user", __name__)


# =========================================
# VALIDATION HELPERS
# =========================================

def validate_email(email):

    if not isinstance(email, str) or len(email) > 254:
        return False

    pattern = r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$"

    return bool(re.fullmatch(pattern, email))


def validate_phone(phone):

    if not isinstance(phone, str):
        return False

    # Indian mobile number: 10 digits starting from 6-9
    return bool(re.fullmatch(r"[6-9][0-9]{9}", phone))


def validate_coordinates(latitude, longitude):

    try:

        if latitude is not None:
            latitude = float(latitude)

            if not math.isfinite(latitude):
                return False

            if not -90 <= latitude <= 90:
                return False

        if longitude is not None:
            longitude = float(longitude)

            if not math.isfinite(longitude):
                return False

            if not -180 <= longitude <= 180:
                return False

        return True, latitude, longitude

    except (ValueError, TypeError, OverflowError):

        return False, None, None


# =========================================
# CUSTOMER REGISTRATION
# =========================================

@user_bp.route("/register", methods=["POST"])
def register_user():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid registration data."
        }), 400

    name = data.get("name")
    email = data.get("email")
    phone = data.get("phone")
    password = data.get("password")

    address = data.get("address")
    latitude = data.get("latitude")
    longitude = data.get("longitude")

    # Required fields and data types
    if not all(isinstance(value, str) for value in [
        name, email, phone, password
    ]):
        return jsonify({
            "error": "Name, email, phone and password are required."
        }), 400

    name = name.strip()
    email = email.strip().lower()
    phone = phone.strip()

    if not name or not email or not phone or not password:
        return jsonify({
            "error": "All required fields must be filled."
        }), 400

    # Name validation
    if len(name) > 100:
        return jsonify({
            "error": "Name must not exceed 100 characters."
        }), 400

    if not re.fullmatch(r"[A-Za-z\s.'-]+", name):
        return jsonify({
            "error": "Name contains invalid characters."
        }), 400

    # Email validation
    if not validate_email(email):
        return jsonify({
            "error": "Please enter a valid email address."
        }), 400

    # Phone validation
    if not validate_phone(phone):
        return jsonify({
            "error": "Enter a valid 10-digit Indian mobile number."
        }), 400

    # Password validation
    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters."
        }), 400

    if len(password) > 128:
        return jsonify({
            "error": "Password must not exceed 128 characters."
        }), 400

    # Address validation
    if address is not None:

        if not isinstance(address, str) or len(address) > 250:
            return jsonify({
                "error": "Invalid address."
            }), 400

        address = address.strip()

    # Location validation
    valid_location, latitude, longitude = validate_coordinates(
        latitude,
        longitude
    )

    if not valid_location:
        return jsonify({
            "error": "Invalid location coordinates."
        }), 400

    # Duplicate email validation
    existing_user = User.query.filter_by(
        email=email
    ).first()

    if existing_user:
        return jsonify({
            "error": "This email is already registered. Please login."
        }), 409

    # Create user
    user = User(
        name=name,
        email=email,
        phone=phone,
        password=generate_password_hash(password),
        address=address if address else None,
        latitude=latitude,
        longitude=longitude
    )

    try:

        db.session.add(user)
        db.session.commit()

        return jsonify({

            "message": "User registered successfully",

            "user_id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone

        }), 201

    except Exception:

        db.session.rollback()

        current_app.logger.exception(
            "Customer registration failed"
        )

        return jsonify({
            "error": "Unable to register customer."
        }), 500


# =========================================
# CUSTOMER LOGIN
# =========================================

@user_bp.route("/login", methods=["POST"])
def login_user():

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "error": "Invalid login data."
        }), 400

    email = data.get("email")
    password = data.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({
            "error": "Email and password are required."
        }), 400

    email = email.strip().lower()

    if not email or not password:
        return jsonify({
            "error": "Email and password are required."
        }), 400

    # Validate login input lengths
    if len(email) > 254 or len(password) > 128:
        return jsonify({
            "error": "Invalid email or password."
        }), 400

    if not validate_email(email):
        return jsonify({
            "error": "Please enter a valid email address."
        }), 400

    user = User.query.filter_by(
        email=email
    ).first()

    if not user or not check_password_hash(
        user.password, password
    ):
        return jsonify({
            "error": "Invalid email or password."
        }), 401

    # Clear any previous session
    session.clear()

    # Create customer session
    session["customer_logged_in"] = True
    session["customer_user_id"] = user.id

    # Apply configured permanent session lifetime
    session.permanent = True

    return jsonify({

        "message": "Login successful",

        "user_id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone

    }), 200


# =========================================
# CUSTOMER LOGOUT
# =========================================

@user_bp.route("/logout", methods=["POST"])
def logout_user():

    # Clear the complete session
    session.clear()

    return jsonify({
        "message": "Customer logged out successfully."
    }), 200


# =========================================
# CUSTOMER SESSION CHECK
# =========================================

@user_bp.route("/session", methods=["GET"])
def check_customer_session():

    if not session.get("customer_logged_in"):

        return jsonify({
            "logged_in": False,
            "message": "Customer is not logged in."
        }), 401

    user_id = session.get("customer_user_id")

    user = db.session.get(User, user_id)

    if not user:

        session.clear()

        return jsonify({
            "logged_in": False,
            "message": "Customer account not found."
        }), 401

    return jsonify({

        "logged_in": True,

        "user_id": user.id,
        "name": user.name,
        "email": user.email

    }), 200
