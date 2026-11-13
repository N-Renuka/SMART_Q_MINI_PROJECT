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
    address = data.get("address")
    latitude = data.get("latitude")
    longitude = data.get("longitude")

    if not name or not email or not phone:
        return jsonify({
            "error": "name, email and phone are required"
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