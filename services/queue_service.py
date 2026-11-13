from models import Token
from database import db


# Average time required to serve one token
AVERAGE_SERVICE_TIME = 5


def get_queue():
    tokens = Token.query.filter_by(
        status="WAITING"
    ).order_by(Token.id).all()

    queue = []

    for index, token in enumerate(tokens):

        waiting_time = index * AVERAGE_SERVICE_TIME

        queue.append({
            "token_number": token.token_number,
            "service": token.service,
            "status": token.status,
            "position": index + 1,
            "estimated_wait_minutes": waiting_time
        })

    return queue


def serve_next_token():
    token = Token.query.filter_by(
        status="WAITING"
    ).order_by(Token.id).first()

    if not token:
        return None

    token.status = "SERVING"

    db.session.commit()

    return {
        "token_number": token.token_number,
        "service": token.service,
        "status": token.status
    }