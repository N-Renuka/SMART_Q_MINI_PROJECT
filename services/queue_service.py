
from models import Token
from database import db
from datetime import datetime, timedelta
from sqlalchemy import func
import math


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
    service_name = (service or "").strip().lower()

    for name, duration in SERVICE_DURATIONS.items():
        if name in service_name:
            return duration

    return AVERAGE_SERVICE_TIME


def get_remaining_service_minutes(token):
    duration = get_service_duration(token.service)
    now = datetime.now()

    # Customer has been called but has not confirmed readiness.
    # Include the remaining response time and full service duration.
    if token.status == "SERVING" and not token.service_started_at:

        remaining_response_minutes = 0

        if token.ready_deadline:
            remaining_seconds = (
                token.ready_deadline - now
            ).total_seconds()

            remaining_response_minutes = max(
                0,
                math.ceil(remaining_seconds / 60)
            )

        return remaining_response_minutes + duration

    # Customer has confirmed readiness.
    # Calculate remaining time from the actual service start.
    if token.service_started_at:
        expected_end_time = (
            token.service_started_at
            + timedelta(minutes=duration)
        )

        remaining_seconds = (
            expected_end_time - now
        ).total_seconds()

        return max(
            0,
            math.ceil(remaining_seconds / 60)
        )

    # Fallback for older active tokens.
    return duration


def apply_institution_filter(
    query,
    institution_name=None,
    industry=None,
    services=None,
    service=None
):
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

    if services is not None:
        normalized_services = [
            item.strip().lower()
            for item in services
            if item and item.strip()
        ]

        if normalized_services:
            query = query.filter(
                func.lower(func.trim(Token.service)).in_(
                    normalized_services
                )
            )
        else:
            query = query.filter(Token.id == -1)

    if service:
        query = query.filter(
            func.lower(func.trim(Token.service))
            == service.strip().lower()
        )

    return query


def get_current_token(
    institution_name=None,
    industry=None,
    services=None,
    service=None
):
    query = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    )

    query = apply_institution_filter(
        query,
        institution_name,
        industry,
        services,
        service
    )

    active_token = query.order_by(
        Token.turn_time.asc()
    ).first()

    if not active_token:
        return None

    remaining_minutes = get_remaining_service_minutes(
        active_token
    )

    return {
        "token_number": active_token.token_number,
        "service": active_token.service,
        "status": active_token.status,
        "emergency": active_token.emergency,
        "estimated_service_minutes": get_service_duration(
            active_token.service
        ),
        "remaining_service_minutes": remaining_minutes
    }


def get_queue(
    institution_name=None,
    industry=None,
    services=None,
    service=None
):
    current_token = get_current_token(
        institution_name,
        industry,
        services,
        service
    )

    waiting_time = 0

    if current_token:
        waiting_time += current_token[
            "remaining_service_minutes"
        ]

    query = Token.query.filter_by(status="WAITING")

    query = apply_institution_filter(
        query,
        institution_name,
        industry,
        services,
        service
    )

    # Emergency customers receive priority within this service queue.
    tokens = query.order_by(
        Token.emergency.desc(),
        Token.id.asc()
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

        waiting_time += get_service_duration(
            token.service
        )

    return queue


def start_next_token(
    institution_name=None,
    industry=None,
    services=None,
    service=None
):
    # Check for an active token in this exact service queue.
    active_query = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    )

    active_query = apply_institution_filter(
        active_query,
        institution_name,
        industry,
        services,
        service
    )

    if active_query.first():
        return None

    # Find the next waiting customer in this service queue.
    waiting_query = Token.query.filter_by(
        status="WAITING"
    )

    waiting_query = apply_institution_filter(
        waiting_query,
        institution_name,
        industry,
        services,
        service
    )

    next_token = waiting_query.order_by(
        Token.emergency.desc(),
        Token.id.asc()
    ).first()

    if not next_token:
        return None

    now = datetime.now()

    next_token.status = "SERVING"
    next_token.turn_time = now

    # Reset service start until the customer confirms readiness.
    next_token.service_started_at = None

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


def serve_next_token(
    institution_name=None,
    industry=None,
    services=None,
    service=None
):
    # Remove expired tokens only from the selected service queue.
    remove_expired_tokens(
        institution_name,
        industry,
        services,
        service
    )

    return start_next_token(
        institution_name,
        industry,
        services,
        service
    )


def complete_token(
    token_number,
    institution_name=None,
    industry=None,
    services=None,
    service=None
):
    query = Token.query.filter_by(
        token_number=token_number
    )

    query = apply_institution_filter(
        query,
        institution_name,
        industry,
        services,
        service
    )

    token = query.first()

    if not token:
        return None, "Token not found in this service queue"

    if services is not None:
        allowed = {
            item.strip().lower()
            for item in services
            if item and item.strip()
        }

        if (
            (token.service or "").strip().lower()
            not in allowed
        ):
            return None, "This service is not assigned to you"

    if service and (
        (token.service or "").strip().lower()
        != service.strip().lower()
    ):
        return None, "Token does not belong to the selected service"

    if token.status != "READY":
        return None, "Token must be READY before completion"

    token.status = "COMPLETED"
    token.ready_deadline = None

    db.session.commit()

    # Start the next customer only in this exact service queue.
    next_token = start_next_token(
        institution_name,
        industry,
        services,
        service
    )

    return {
        "completed_token": token.token_number,
        "next_token": next_token
    }, None


def remove_expired_tokens(
    institution_name=None,
    industry=None,
    services=None,
    service=None
):
    query = Token.query.filter_by(
        status="SERVING"
    )

    query = apply_institution_filter(
        query,
        institution_name,
        industry,
        services,
        service
    )

    tokens = query.all()

    removed_count = 0
    now = datetime.now()

    for token in tokens:
        if (
            token.ready_deadline
            and now >= token.ready_deadline
        ):
            token.status = "REMOVED"
            token.ready_deadline = None
            removed_count += 1

    if removed_count:
        db.session.commit()

    return removed_count
