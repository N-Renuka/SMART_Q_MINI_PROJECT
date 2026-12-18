
import re
import math
import secrets
import hashlib

from datetime import datetime, timedelta

from flask import (
    Blueprint,
    request,
    jsonify,
    current_app
)

from database import db
from models import User, CustomerAuthToken

from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)


user_bp = Blueprint("user", __name__)

# Customer authentication token lifetime: 8 hours
CUSTOMER_TOKEN_LIFETIME = timedelta(hours=8)


# =========================================
# AUTHENTICATION HELPERS
# =========================================

def get_bearer_token():

    authorization = request.headers.get("Authorization", "")

    if not authorization.startswith("Bearer "):
        return None

    token = authorization[7:].strip()

    if not token:
        return None

    return token


def hash_auth_token(token):

    return hashlib.sha256(
        token.encode("utf-8")
    ).hexdigest()


def get_authenticated_customer():

    raw_token = get_bearer_token()

    if not raw_token:
        return None

    token_hash = hash_auth_token(raw_token)

    auth_record = CustomerAuthToken.query.filter_by(
        token_hash=token_hash,
        revoked_at=None
    ).first()

    if not auth_record:
        return None

    if auth_record.expires_at <= datetime.now():

        auth_record.revoked_at = datetime.now()
        db.session.commit()

        return None

    customer = db.session.get(
        User,
        auth_record.user_id
    )

    if not customer:
        auth_record.revoked_at = datetime.now()
        db.session.commit()
        return None

    return customer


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

    return bool(re.fullmatch(r"[6-9][0-9]{9}", phone))


def validate_coordinates(latitude, longitude):

    try:

        if latitude is not None:
            latitude = float(latitude)

            if not math.isfinite(latitude):
                return False, None, None

            if not -90 <= latitude <= 90:
                return False, None, None

        if longitude is not None:
            longitude = float(longitude)

            if not math.isfinite(longitude):
                return False, None, None

            if not -180 <= longitude <= 180:
                return False, None, None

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

    if len(name) > 100:
        return jsonify({
            "error": "Name must not exceed 100 characters."
        }), 400

    if not re.fullmatch(r"[A-Za-z\s.'-]+", name):
        return jsonify({
            "error": "Name contains invalid characters."
        }), 400

    if not validate_email(email):
        return jsonify({
            "error": "Please enter a valid email address."
        }), 400

    if not validate_phone(phone):
        return jsonify({
            "error": "Enter a valid 10-digit Indian mobile number."
        }), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters."
        }), 400

    if len(password) > 128:
        return jsonify({
            "error": "Password must not exceed 128 characters."
        }), 400

    if address is not None:

        if not isinstance(address, str) or len(address) > 250:
            return jsonify({
                "error": "Invalid address."
            }), 400

        address = address.strip()

    valid_location, latitude, longitude = validate_coordinates(
        latitude,
        longitude
    )

    if not valid_location:
        return jsonify({
            "error": "Invalid location coordinates."
        }), 400

    existing_user = User.query.filter_by(
        email=email
    ).first()

    if existing_user:
        return jsonify({
            "error": "This email is already registered. Please login."
        }), 409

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

    # Generate a unique token for this login
    raw_token = secrets.token_urlsafe(32)

    token_hash = hash_auth_token(raw_token)

    auth_record = CustomerAuthToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now() + CUSTOMER_TOKEN_LIFETIME
    )

    try:

        db.session.add(auth_record)
        db.session.commit()

        return jsonify({

            "message": "Login successful",

            "access_token": raw_token,
            "token_type": "Bearer",
            "expires_in": int(
                CUSTOMER_TOKEN_LIFETIME.total_seconds()
            ),

            "user_id": user.id,
            "name": user.name,
            "email": user.email,
            "phone": user.phone

        }), 200

    except Exception:

        db.session.rollback()

        current_app.logger.exception(
            "Customer login token creation failed"
        )

        return jsonify({
            "error": "Unable to complete login."
        }), 500


# =========================================
# CUSTOMER LOGOUT
# =========================================

@user_bp.route("/logout", methods=["POST"])
def logout_user():

    raw_token = get_bearer_token()

    if not raw_token:
        return jsonify({
            "error": "Authentication token is required."
        }), 401

    token_hash = hash_auth_token(raw_token)

    auth_record = CustomerAuthToken.query.filter_by(
        token_hash=token_hash,
        revoked_at=None
    ).first()

    if not auth_record:
        return jsonify({
            "error": "Invalid or already logged out."
        }), 401

    try:

        auth_record.revoked_at = datetime.now()
        db.session.commit()

        return jsonify({
            "message": "Customer logged out successfully."
        }), 200

    except Exception:

        db.session.rollback()

        current_app.logger.exception(
            "Customer logout failed"
        )

        return jsonify({
            "error": "Unable to logout."
        }), 500


# =========================================
# CUSTOMER SESSION CHECK
# =========================================

@user_bp.route("/session", methods=["GET"])
def check_customer_session():

    user = get_authenticated_customer()

    if not user:

        return jsonify({
            "logged_in": False,
            "message": "Customer is not logged in."
        }), 401

    return jsonify({

        "logged_in": True,

        "user_id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone

    }), 200
