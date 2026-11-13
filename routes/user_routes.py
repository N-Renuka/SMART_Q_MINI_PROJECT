
from flask import Blueprint, request, jsonify
from database import db
from models import User

user_bp = Blueprint("user", __name__)


@user_bp.route("/register", methods=["POST"])
def register_user():

    data = request.get_json(silent=True) or {}

    name = data.get("name")
    email = (data.get("email") or "").strip().lower()
    phone = data.get("phone")
    password = data.get("password")
    address = data.get("address")
    latitude = data.get("latitude")
    longitude = data.get("longitude")

    if not name or not email or not phone or not password:
        return jsonify({
            "error": "Name, email, phone and password are required"
        }), 400

    existing_user = User.query.filter_by(email=email).first()

    if existing_user:
        return jsonify({
            "error": "This email is already registered. Please login."
        }), 400

    user = User(
        name=name,
        email=email,
        phone=phone,
        password=password,
        address=address,
        latitude=latitude,
        longitude=longitude
    )

    db.session.add(user)
    db.session.commit()

    return jsonify({
        "message": "User registered successfully",
        "user_id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone
    }), 201


@user_bp.route("/login", methods=["POST"])
def login_user():

    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "error": "Email and password are required"
        }), 400

    user = User.query.filter_by(email=email).first()

    if not user:
        return jsonify({
            "error": "Email is not registered. Please register first."
        }), 401

    if user.password != password:
        return jsonify({
            "error": "Incorrect password. Please try again."
        }), 401

    return jsonify({
        "message": "Login successful",
        "user_id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone
    }), 200
