from flask import Blueprint, request, jsonify
from database import db
from models import User

user_bp = Blueprint("user", __name__)


@user_bp.route("/register", methods=["POST"])
def register_user():

    data = request.get_json()

    name = data.get("name")
    email = data.get("email")
    phone = data.get("phone")
    password = data.get("password")
    address = data.get("address")
    latitude = data.get("latitude")
    longitude = data.get("longitude")

    if not name or not email or not phone or not password:
        return jsonify({
            "error": "name, email, phone and password are required"
        }), 400

    existing_user = User.query.filter_by(
        email=email
    ).first()

    if existing_user:
        return jsonify({
            "error": "User already exists"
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
        "phone": user.phone,
        "address": user.address,
        "latitude": user.latitude,
        "longitude": user.longitude
    }), 201


@user_bp.route("/login", methods=["POST"])
def login_user():

    data = request.get_json()

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "error": "email and password are required"
        }), 400

    user = User.query.filter_by(
        email=email
    ).first()

    if not user or user.password != password:
        return jsonify({
            "error": "Invalid email or password"
        }), 401

    return jsonify({
        "message": "Login successful",
        "user_id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone
    }), 200