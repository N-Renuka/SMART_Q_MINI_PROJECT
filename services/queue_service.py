from models import Token
from database import db
from datetime import datetime


# Average time required to serve one token
AVERAGE_SERVICE_TIME = 5


def get_queue():

    tokens = Token.query.filter_by(
        status="WAITING"
    ).order_by(
        Token.emergency.desc(),
        Token.id
    ).all()

    queue = []

    for index, token in enumerate(tokens):

        waiting_time = index * AVERAGE_SERVICE_TIME

        queue.append({
            "token_number": token.token_number,
            "service": token.service,
            "status": token.status,
            "emergency": token.emergency,
            "position": index + 1,
            "estimated_wait_minutes": waiting_time
        })

    return queue


def serve_next_token():

    token = Token.query.filter_by(
        status="WAITING"
    ).order_by(
        Token.emergency.desc(),
        Token.id
    ).first()

    if not token:
        return None

    token.status = "SERVING"

    db.session.commit()

    return {
        "token_number": token.token_number,
        "service": token.service,
        "status": token.status,
        "emergency": token.emergency
    }


def remove_expired_tokens():

    tokens = Token.query.filter_by(
        status="READY"
    ).all()

    removed_count = 0

    for token in tokens:

        if token.ready_deadline and datetime.now() >= token.ready_deadline:
            token.status = "REMOVED"
            removed_count += 1

    db.session.commit()

    return removed_count