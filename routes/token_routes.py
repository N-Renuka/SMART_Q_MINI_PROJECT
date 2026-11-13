from flask import Blueprint, request, jsonify
from datetime import datetime, timedelta
from database import db
from models import Token
from services.queue_service import (
    get_queue,
    serve_next_token,
    remove_expired_tokens
)
from services.location_service import (
    calculate_distance,
    estimate_travel_time
)

token_bp = Blueprint("token", __name__)


@token_bp.route("/book-token", methods=["POST"])
def book_token():

    data = request.get_json()

    service = data.get("service")
    user_id = data.get("user_id")
    emergency = data.get("emergency", False)

    if not service or not user_id:
        return jsonify({
            "error": "service and user_id are required"
        }), 400

    # Find the latest token
    last_token = Token.query.order_by(Token.id.desc()).first()

    if last_token:
        last_number = int(last_token.token_number[1:])
        new_number = last_number + 1
    else:
        new_number = 1

    token_number = f"A{new_number:03d}"

    new_token = Token(
        token_number=token_number,
        user_id=user_id,
        service=service,
        emergency=emergency
    )

    db.session.add(new_token)
    db.session.commit()

    return jsonify({
        "message": "Token booked successfully",
        "token_number": token_number,
        "service": service,
        "status": "WAITING",
        "emergency": emergency
    }), 201


@token_bp.route("/queue", methods=["GET"])
def queue():

    remove_expired_tokens()

    queue_data = get_queue()

    return jsonify({
        "queue": queue_data
    }), 200


@token_bp.route("/serve-next", methods=["POST"])
def serve_next():

    token = serve_next_token()

    if not token:
        return jsonify({
            "message": "No waiting tokens"
        }), 404

    return jsonify({
        "message": "Token is now being served",
        "token": token
    }), 200


@token_bp.route("/ready/<token_number>", methods=["POST"])
def ready_confirmation(token_number):

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({
            "error": "Token not found"
        }), 404

    if token.status != "SERVING":
        return jsonify({
            "error": "Token is not currently being served"
        }), 400

    token.status = "READY"
    token.ready_deadline = datetime.now() + timedelta(minutes=2)

    db.session.commit()

    return jsonify({
        "message": "Ready confirmation received",
        "token_number": token.token_number,
        "status": token.status
    }), 200


@token_bp.route("/notification/<token_number>", methods=["GET"])
def notification(token_number):

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({
            "error": "Token not found"
        }), 404

    if token.status == "WAITING":
        message = f"Your token {token.token_number} is waiting in the queue."

    elif token.status == "SERVING":
        message = f"Your token {token.token_number} is now being served."

    elif token.status == "READY":
        message = f"Your token {token.token_number} is ready. Please proceed."

    elif token.status == "REMOVED":
        message = f"Your token {token.token_number} was removed because the response time expired."

    else:
        message = f"Your token {token.token_number} has status {token.status}."

    return jsonify({
        "token_number": token.token_number,
        "status": token.status,
        "notification": message
    }), 200


@token_bp.route("/eta/<token_number>", methods=["POST"])
def eta(token_number):

    data = request.get_json()

    user_latitude = data.get("latitude")
    user_longitude = data.get("longitude")

    if user_latitude is None or user_longitude is None:
        return jsonify({
            "error": "latitude and longitude are required"
        }), 400

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({
            "error": "Token not found"
        }), 404

    user = token.user

    if not user:
        return jsonify({
            "error": "User not found"
        }), 404

    if user.latitude is None or user.longitude is None:
        return jsonify({
            "error": "User location is not available"
        }), 400

    distance = calculate_distance(
        user_latitude,
        user_longitude,
        user.latitude,
        user.longitude
    )

    travel_time = estimate_travel_time(distance)

    return jsonify({
        "token_number": token.token_number,
        "distance_km": distance,
        "estimated_travel_time_minutes": travel_time
    }), 200