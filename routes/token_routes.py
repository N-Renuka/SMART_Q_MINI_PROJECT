
from flask import Blueprint, request, jsonify
from datetime import datetime
import math

from database import db
from models import Token

from services.queue_service import (
    get_queue,
    serve_next_token,
    remove_expired_tokens,
    complete_token
)

from services.location_service import (
    calculate_distance,
    estimate_travel_time
)

token_bp = Blueprint("token", __name__)


# =========================
# BOOK TOKEN
# =========================

@token_bp.route("/book-token", methods=["POST"])
def book_token():

    data = request.get_json() or {}

    service = data.get("service")
    user_id = data.get("user_id")
    emergency = data.get("emergency", False)

    if not service or not user_id:
        return jsonify({
            "error": "service and user_id are required"
        }), 400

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


# =========================
# LIVE QUEUE
# =========================


@token_bp.route("/queue", methods=["GET"])
def queue():

    remove_expired_tokens()

    queue_data = get_queue()

    active_token = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    ).first()

    active_data = None

    if active_token:
        remaining_seconds = 0

        if active_token.status == "SERVING" and active_token.ready_deadline:
            remaining_seconds = max(
                0,
                math.ceil(
                    (active_token.ready_deadline - datetime.now()).total_seconds()
                )
            )

        active_data = {
            "token_number": active_token.token_number,
            "service": active_token.service,
            "status": active_token.status,
            "ready_seconds_remaining": remaining_seconds
        }

    return jsonify({
        "queue": queue_data,
        "active_token": active_data
    }), 200



# =========================
# START NEXT TOKEN
# =========================

@token_bp.route("/serve-next", methods=["POST"])
def serve_next():

    token = serve_next_token()

    if not token:
        return jsonify({
            "message": "No waiting tokens or another token is active"
        }), 404

    return jsonify({
        "message": "Token is now being served",
        "token": token
    }), 200


# =========================
# CUSTOMER READY CONFIRMATION
# =========================

@token_bp.route("/ready/<token_number>", methods=["POST"])
def ready_confirmation(token_number):

    remove_expired_tokens()

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({
            "error": "Token not found"
        }), 404

    if token.status == "REMOVED":
        return jsonify({
            "error": "Your response time expired. Your token was removed."
        }), 400

    if token.status != "SERVING":
        return jsonify({
            "error": "Your token has not been called yet."
        }), 400

    if not token.ready_deadline or datetime.now() >= token.ready_deadline:

        token.status = "REMOVED"
        token.ready_deadline = None
        db.session.commit()

        # Start the next waiting token.
        from services.queue_service import start_next_token
        start_next_token()

        return jsonify({
            "error": "Two-minute response time expired. Your token was removed."
        }), 400

    token.status = "READY"
    token.ready_deadline = None

    db.session.commit()

    return jsonify({
        "message": "You are marked as ready!",
        "token_number": token.token_number,
        "status": token.status
    }), 200


# =========================
# STAFF RESPONSE COMPLETED
# =========================

@token_bp.route("/complete/<token_number>", methods=["POST"])
def response_completed(token_number):

    result, error = complete_token(token_number)

    if error:
        return jsonify({
            "error": error
        }), 400 if error != "Token not found" else 404

    return jsonify({
        "message": "Service completed successfully",
        "completed_token": result["completed_token"],
        "next_token": result["next_token"]
    }), 200


# =========================
# NOTIFICATION
# =========================

@token_bp.route("/notification/<token_number>", methods=["GET"])
def notification(token_number):

    remove_expired_tokens()

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({
            "error": "Token not found"
        }), 404

    messages = {
        "WAITING": f"Your token {token.token_number} is waiting in the queue.",
        "SERVING": f"Your token {token.token_number} is now being served.",
        "READY": f"Your token {token.token_number} is ready. Please proceed.",
        "COMPLETED": f"Your token {token.token_number} service is completed.",
        "REMOVED": f"Your token {token.token_number} was removed because the response time expired."
    }

    return jsonify({
        "token_number": token.token_number,
        "status": token.status,
        "notification": messages.get(
            token.status,
            f"Your token status is {token.status}."
        )
    }), 200


# =========================
# TRAVEL ETA
# =========================

@token_bp.route("/eta/<token_number>", methods=["POST"])
def eta(token_number):

    data = request.get_json() or {}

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


# =========================
# GET INDIVIDUAL TOKEN
# =========================

@token_bp.route("/token/<token_number>", methods=["GET"])
def get_token(token_number):

    remove_expired_tokens()

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({
            "error": "Token not found"
        }), 404

    position = None
    estimated_wait = 0

    if token.status == "WAITING":

        waiting_tokens = get_queue()

        for item in waiting_tokens:
            if item["token_number"] == token_number:
                position = item["position"]
                estimated_wait = item["estimated_wait_minutes"]
                break

    remaining_seconds = 0

    if token.status == "SERVING" and token.ready_deadline:
        remaining_seconds = max(
            0,
            math.ceil(
                (token.ready_deadline - datetime.now()).total_seconds()
            )
        )

    return jsonify({
        "token_number": token.token_number,
        "service": token.service,
        "status": token.status,
        "emergency": token.emergency,
        "position": position,
        "estimated_wait_minutes": estimated_wait,
        "ready_seconds_remaining": remaining_seconds
    }), 200
