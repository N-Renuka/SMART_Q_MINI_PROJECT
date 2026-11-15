
from models import Token
from database import db
from datetime import datetime, timedelta
from sqlalchemy import func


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


# Apply institution and industry filters when supplied.
def apply_institution_filter(query, institution_name=None, industry=None):

    if institution_name:
        query = query.filter(
            func.lower(func.trim(Token.institution_name))
            == institution_name.strip().lower()
        )

    if industry:
        query = query.filter(
            func.lower(func.trim(Token.industry))
            == industry.strip().lower()
        )

    return query


def get_current_token(institution_name=None, industry=None):

    query = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    )

    query = apply_institution_filter(
        query, institution_name, industry
    )

    active_token = query.order_by(
        Token.turn_time.asc()
    ).first()

    if not active_token:
        return None

    return {
        "token_number": active_token.token_number,
        "service": active_token.service,
        "status": active_token.status,
        "emergency": active_token.emergency,
        "estimated_service_minutes": get_service_duration(
            active_token.service
        )
    }


def get_queue(institution_name=None, industry=None):

    current_token = get_current_token(
        institution_name, industry
    )

    waiting_time = 0

    if current_token:
        waiting_time += current_token["estimated_service_minutes"]

    query = Token.query.filter_by(status="WAITING")

    query = apply_institution_filter(
        query, institution_name, industry
    )

    tokens = query.order_by(
        Token.emergency.desc(),
        Token.id
    ).all()

    queue = []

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


def start_next_token(institution_name=None, industry=None):

    active_query = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    )

    active_query = apply_institution_filter(
        active_query, institution_name, industry
    )

    if active_query.first():
        return None

    waiting_query = Token.query.filter_by(status="WAITING")

    waiting_query = apply_institution_filter(
        waiting_query, institution_name, industry
    )

    next_token = waiting_query.order_by(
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
        "estimated_service_minutes": get_service_duration(
            next_token.service
        ),
        "ready_seconds_remaining": RESPONSE_TIME_MINUTES * 60
    }


def serve_next_token(institution_name=None, industry=None):

    remove_expired_tokens(institution_name, industry)

    return start_next_token(institution_name, industry)


def complete_token(
    token_number,
    institution_name=None,
    industry=None
):

    query = Token.query.filter_by(
        token_number=token_number
    )

    query = apply_institution_filter(
        query, institution_name, industry
    )

    token = query.first()

    if not token:
        return None, "Token not found"

    if token.status != "READY":
        return None, "Token must be READY before completion"

    token.status = "COMPLETED"
    token.ready_deadline = None

    db.session.commit()

    next_token = start_next_token(
        institution_name, industry
    )

    return {
        "completed_token": token.token_number,
        "next_token": next_token
    }, None


def remove_expired_tokens(institution_name=None, industry=None):

    query = Token.query.filter_by(status="SERVING")

    query = apply_institution_filter(
        query, institution_name, industry
    )

    tokens = query.all()

    removed_count = 0
    now = datetime.now()

    for token in tokens:

        if token.ready_deadline and now >= token.ready_deadline:

            token.status = "REMOVED"
            token.ready_deadline = None
            removed_count += 1

    if removed_count:

        db.session.commit()

        start_next_token(
            institution_name, industry
        )

    return removed_count
