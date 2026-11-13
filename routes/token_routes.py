from flask import Blueprint, request, jsonify
from database import db
from models import Token

token_bp = Blueprint("token", __name__)


@token_bp.route("/book-token", methods=["POST"])
def book_token():

    data = request.get_json()

    service = data.get("service")
    user_id = data.get("user_id")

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
        service=service
    )

    db.session.add(new_token)
    db.session.commit()

    return jsonify({
        "message": "Token booked successfully",
        "token_number": token_number,
        "service": service,
        "status": "WAITING"
    }), 201
