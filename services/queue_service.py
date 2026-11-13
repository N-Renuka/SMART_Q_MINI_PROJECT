
from models import Token
from database import db
from datetime import datetime, timedelta


AVERAGE_SERVICE_TIME = 5
RESPONSE_TIME_MINUTES = 2

SERVICE_DURATIONS = {
    "deposit": 5,
    "withdrawal": 5,
    "account opening": 15,
    "consultation": 15,
    "registration": 10,
    "outpass": 5,
}


def get_service_duration(service):
    service_name = (service or "").lower()

    for name, duration in SERVICE_DURATIONS.items():
        if name in service_name:
            return duration

    return AVERAGE_SERVICE_TIME


def get_queue():
    tokens = Token.query.filter_by(
        status="WAITING"
    ).order_by(
        Token.emergency.desc(),
        Token.id
    ).all()

    queue = []
    waiting_time = 0

    for index, token in enumerate(tokens):
        queue.append({
            "token_number": token.token_number,
            "service": token.service,
            "status": token.status,
            "emergency": token.emergency,
            "position": index + 1,
            "estimated_wait_minutes": waiting_time
        })

        waiting_time += get_service_duration(token.service)

    return queue


def start_next_token():
    # Do not start another token while one is being served
    # or has been marked READY.
    active_token = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    ).first()

    if active_token:
        return None

    next_token = Token.query.filter_by(
        status="WAITING"
    ).order_by(
        Token.emergency.desc(),
        Token.id
    ).first()

    if not next_token:
        return None

    now = datetime.now()

    next_token.status = "SERVING"
    next_token.turn_time = now
    next_token.ready_deadline = now + timedelta(
        minutes=RESPONSE_TIME_MINUTES
    )

    db.session.commit()

    return {
        "token_number": next_token.token_number,
        "service": next_token.service,
        "status": next_token.status,
        "emergency": next_token.emergency,
        "ready_seconds_remaining": RESPONSE_TIME_MINUTES * 60
    }


def serve_next_token():
    # Used to start the first token from the staff interface.
    remove_expired_tokens()
    return start_next_token()


def complete_token(token_number):
    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return None, "Token not found"

    if token.status != "READY":
        return None, "Token must be READY before completion"

    token.status = "COMPLETED"
    token.ready_deadline = None

    db.session.commit()

    # Automatically start the next waiting token.
    next_token = start_next_token()

    return {
        "completed_token": token.token_number,
        "next_token": next_token
    }, None


def remove_expired_tokens():
    tokens = Token.query.filter_by(
        status="SERVING"
    ).all()

    removed_count = 0
    now = datetime.now()

    for token in tokens:
        if token.ready_deadline and now >= token.ready_deadline:
            token.status = "REMOVED"
            token.ready_deadline = None
            removed_count += 1

    if removed_count:
        db.session.commit()

        # Automatically start the next waiting token.
        start_next_token()

    return removed_count
