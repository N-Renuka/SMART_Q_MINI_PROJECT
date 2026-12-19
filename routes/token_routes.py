
import os
import uuid
import math
import hashlib
from datetime import datetime
from zoneinfo import ZoneInfo

from flask import (
    Blueprint, request, jsonify, session, current_app, send_file
)
from werkzeug.utils import secure_filename

from database import db
from models import Token, Staff, User, CustomerAuthToken

from services.queue_service import (
    get_queue,
    serve_next_token,
    remove_expired_tokens,
    complete_token,
    get_service_duration,
    apply_institution_filter
)

from services.location_service import (
    calculate_distance,
    estimate_travel_time
)


token_bp = Blueprint("token", __name__)

ALLOWED_CERTIFICATE_EXTENSIONS = {"pdf", "jpg", "jpeg", "png"}
MAX_CERTIFICATE_SIZE = 5 * 1024 * 1024


# =========================================
# GENERAL HELPERS
# =========================================

def parse_boolean(value):
    return str(value).strip().lower() in (
        "true", "1", "yes", "on"
    )


def get_booking_data():
    if request.is_json:
        return request.get_json(silent=True) or {}
    return request.form


def validate_booking_text(value, max_length, required=False):
    if not isinstance(value, str):
        return False

    value = value.strip()

    if required and not value:
        return False

    return len(value) <= max_length


def validate_coordinate(value, minimum, maximum):
    try:
        number = float(value)

        if not math.isfinite(number):
            return False

        return minimum <= number <= maximum

    except (ValueError, TypeError):
        return False


def validate_certificate_content(content, extension):
    if extension == "pdf":
        return content.startswith(b"%PDF-")

    if extension in ("jpg", "jpeg"):
        return content.startswith(b"\xff\xd8\xff")

    if extension == "png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")

    return False


def parse_outpass_datetime(value):
    """
    Accept datetime-local values such as:
    2026-12-18T10:30

    Also accepts the older HH:MM format for compatibility.
    """
    if value is None:
        return None

    value = str(value).strip()

    for date_format in ("%Y-%m-%dT%H:%M", "%H:%M"):
        try:
            return datetime.strptime(value, date_format)
        except ValueError:
            continue

    return None


# =========================================
# CUSTOMER AUTHENTICATION HELPERS
# =========================================

def get_logged_in_customer():
    """Authenticate customers using the current tab's Bearer token."""

    authorization = request.headers.get("Authorization", "")

    if not authorization.startswith("Bearer "):
        return None

    raw_token = authorization.split(" ", 1)[1].strip()

    if not raw_token:
        return None

    token_hash = hashlib.sha256(
        raw_token.encode("utf-8")
    ).hexdigest()

    auth_record = CustomerAuthToken.query.filter_by(
        token_hash=token_hash,
        revoked_at=None
    ).first()

    if not auth_record:
        return None

    if auth_record.expires_at <= datetime.now():
        return None

    return db.session.get(User, auth_record.user_id)


def customer_can_access_token(customer, token):
    if not customer or not token:
        return False

    return token.user_id == customer.id


# =========================================
# CERTIFICATE HELPERS
# =========================================

def get_certificate_folder():
    folder = os.path.join(
        current_app.instance_path,
        "medical_certificates"
    )

    os.makedirs(folder, exist_ok=True)
    return folder


def save_medical_certificate(file):
    if not file or not file.filename:
        return None, "Please upload a medical certificate."

    original_name = secure_filename(file.filename)

    if "." not in original_name:
        return None, "Invalid certificate file."

    extension = original_name.rsplit(".", 1)[1].lower()

    if extension not in ALLOWED_CERTIFICATE_EXTENSIONS:
        return None, "Only PDF, JPG, JPEG and PNG files are allowed."

    content = file.stream.read(MAX_CERTIFICATE_SIZE + 1)

    if not content:
        return None, "The uploaded certificate is empty."

    if len(content) > MAX_CERTIFICATE_SIZE:
        return None, "Certificate size must not exceed 5 MB."

    if not validate_certificate_content(content, extension):
        return None, "The uploaded file does not match its file type."

    filename = f"{uuid.uuid4().hex}.{extension}"

    full_path = os.path.join(
        get_certificate_folder(),
        filename
    )

    with open(full_path, "wb") as certificate:
        certificate.write(content)

    return os.path.join(
        "medical_certificates",
        filename
    ), None


# =========================================
# STAFF HELPERS
# =========================================

def get_logged_in_staff():
    if not session.get("staff_logged_in"):
        return None

    staff_id = session.get("staff_user_id")

    if not staff_id:
        session.clear()
        return None

    staff = db.session.get(Staff, staff_id)

    if not staff:
        session.clear()
        return None

    return staff


def staff_has_institution(staff):
    return bool(
        staff
        and staff.institution_name
        and staff.industry
    )


def is_hospital_staff(staff):
    return bool(
        staff
        and (staff.industry or "").strip().lower() == "hospital"
    )


def get_staff_services(staff):
    if not staff:
        return []

    return [
        item.service_name
        for item in staff.assigned_services
        if item.service_name
    ]


def staff_has_services(staff):
    return len(get_staff_services(staff)) > 0


def get_selected_staff_service(assigned_services):
    data = request.get_json(silent=True) or {}

    selected_service = (
        request.args.get("service")
        or data.get("service")
        or ""
    ).strip()

    if not selected_service:
        return assigned_services[0], None

    for assigned_service in assigned_services:
        if assigned_service.strip().lower() == selected_service.lower():
            return assigned_service, None

    return None, "You are not assigned to this service."


def staff_can_access_token(staff, token):
    if not staff or not token:
        return False

    if (
        (staff.industry or "").strip().lower()
        != (token.industry or "").strip().lower()
    ):
        return False

    if (
        (staff.institution_name or "").strip().lower()
        != (token.institution_name or "").strip().lower()
    ):
        return False

    assigned_services = [
        service.strip().lower()
        for service in get_staff_services(staff)
    ]

    return (
        (token.service or "").strip().lower()
        in assigned_services
    )


def get_active_token_data(active_token):
    if not active_token:
        return None

    remaining_seconds = 0

    if (
        active_token.status == "SERVING"
        and active_token.ready_deadline
    ):
        remaining_seconds = max(
            0,
            math.ceil(
                (
                    active_token.ready_deadline - datetime.now()
                ).total_seconds()
            )
        )

    return {
        "token_number": active_token.token_number,
        "service": active_token.service,
        "status": active_token.status,
        "emergency": active_token.emergency,
        "estimated_service_minutes": get_service_duration(
            active_token.service
        ),
        "ready_seconds_remaining": remaining_seconds
    }


# =========================================
# BOOK TOKEN - CUSTOMER AUTHENTICATION
# =========================================


@token_bp.route("/book-token", methods=["POST"])
def book_token():

    customer = get_logged_in_customer()

    if not customer:
        return jsonify({
            "error": "Please log in before booking a token."
        }), 401

    data = get_booking_data()

    if not hasattr(data, "get"):
        return jsonify({
            "error": "Invalid booking data."
        }), 400

    service = data.get("service")
    category = data.get("category") or ""
    user_id = data.get("user_id")
    industry = data.get("industry")
    institution_name = data.get("institution_name")

    visit_date = data.get("visit_date")
    starting_address = data.get("starting_address") or ""

    destination = data.get("destination") or ""
    departure_time = data.get("departureTime")
    return_time = data.get("returnTime")
    outpass_reason = data.get("reason") or ""

    authenticated_user_id = customer.id

    # Customer ID validation
    if user_id not in (None, ""):
        try:
            if int(user_id) != authenticated_user_id:
                return jsonify({
                    "error": "You cannot book a token for another customer."
                }), 403
        except (ValueError, TypeError):
            return jsonify({
                "error": "Invalid customer ID."
            }), 400

    emergency_requested = parse_boolean(
        data.get(
            "emergency",
            data.get("emergency_requested", False)
        )
    )

    # Required field validation
    if not all([
        validate_booking_text(service, 100, True),
        validate_booking_text(industry, 100, True),
        validate_booking_text(institution_name, 150, True)
    ]):
        return jsonify({
            "error": (
                "Service, industry and institution name are required."
            )
        }), 400

    service = service.strip()
    industry = industry.strip()
    institution_name = institution_name.strip()

    if not validate_booking_text(category, 100):
        return jsonify({
            "error": "Invalid category."
        }), 400

    if not validate_booking_text(starting_address, 250):
        return jsonify({
            "error": "Starting address is too long or invalid."
        }), 400

    if not validate_booking_text(destination, 250):
        return jsonify({
            "error": "Destination is too long or invalid."
        }), 400

    if not validate_booking_text(outpass_reason, 500):
        return jsonify({
            "error": "Outpass reason is too long or invalid."
        }), 400

    category = category.strip()
    starting_address = starting_address.strip()
    destination = destination.strip()
    outpass_reason = outpass_reason.strip()

    user = db.session.get(User, authenticated_user_id)

    if not user:
        return jsonify({
            "error": "Customer account not found."
        }), 404

    # Visit date validation
    if visit_date:
        try:
            visit_date = str(visit_date).strip()
            datetime.strptime(visit_date, "%Y-%m-%d")
        except (ValueError, TypeError):
            return jsonify({
                "error": "Invalid visit date. Use YYYY-MM-DD format."
            }), 400

    # =====================================
    # BANK BOOKING TIME AND HOLIDAY CHECK
    # =====================================

    if industry.lower() == "bank":

        india_time = datetime.now(
            ZoneInfo("Asia/Kolkata")
        )

        # Block bank bookings after 4 PM
        if india_time.hour >= 16:
            return jsonify({
                "error": "Bank token booking is closed after 4:00 PM."
            }), 400

        # Check selected visit date.
        # If no visit date is selected, check today's date.
        bank_booking_date = (
            visit_date
            if visit_date
            else india_time.strftime("%Y-%m-%d")
        )

        if bank_booking_date in BANK_HOLIDAYS:
            return jsonify({
                "error": "Bank services are unavailable on this holiday."
            }), 400

    # =====================================
    # OUTPASS DATE AND TIME VALIDATION
    # =====================================

    if industry.lower() == "outpass":

        if not all([
            destination,
            departure_time,
            return_time,
            outpass_reason
        ]):
            return jsonify({
                "error": "Please provide all outpass details."
            }), 400

        departure = parse_outpass_datetime(departure_time)
        returning = parse_outpass_datetime(return_time)

        if not departure or not returning:
            return jsonify({
                "error": "Invalid outpass date and time format."
            }), 400

        if returning <= departure:
            return jsonify({
                "error": (
                    "Return date and time must be later than departure."
                )
            }), 400

    # =====================================
    # HOSPITAL EMERGENCY VALIDATION
    # =====================================

    is_hospital = industry.lower() == "hospital"

    if not is_hospital:
        emergency_requested = False

    certificate_path = None
    verification_status = "NOT_REQUIRED"
    emergency_approved = False
    token_status = "WAITING"

    if is_hospital and emergency_requested:

        certificate = request.files.get("medical_certificate")

        certificate_path, upload_error = (
            save_medical_certificate(certificate)
        )

        if upload_error:
            return jsonify({
                "error": upload_error
            }), 400

        verification_status = "PENDING"
        token_status = "PENDING_VERIFICATION"

    # =====================================
    # GENERATE TOKEN NUMBER
    # =====================================

    last_token = Token.query.order_by(
        Token.id.desc()
    ).first()

    if last_token:
        try:
            last_number = int(
                last_token.token_number[1:]
            )
        except (ValueError, IndexError, TypeError):
            last_number = last_token.id

        new_number = last_number + 1

    else:
        new_number = 1

    token_number = f"A{new_number:03d}"

    # =====================================
    # CREATE TOKEN
    # =====================================

    new_token = Token(
        token_number=token_number,
        user_id=authenticated_user_id,
        service=service,
        category=category,
        industry=industry,
        institution_name=institution_name,
        visit_date=visit_date,
        starting_address=starting_address,
        destination=destination or None,
        departure_time=departure_time or None,
        return_time=return_time or None,
        outpass_reason=outpass_reason or None,
        emergency=emergency_approved,
        emergency_requested=emergency_requested,
        medical_certificate=certificate_path,
        verification_status=verification_status,
        status=token_status
    )

    # =====================================
    # SAVE TOKEN TO DATABASE
    # =====================================

    try:

        db.session.add(new_token)
        db.session.commit()

        return jsonify({
            "message": "Token booked successfully",
            "token_number": token_number,
            "user_id": authenticated_user_id,
            "service": service,
            "category": category,
            "industry": industry,
            "institution_name": institution_name,
            "visit_date": visit_date,
            "starting_address": starting_address,
            "destination": destination,
            "departure_time": departure_time,
            "return_time": return_time,
            "outpass_reason": outpass_reason,
            "status": token_status,
            "emergency": emergency_approved,
            "emergency_requested": emergency_requested,
            "verification_status": verification_status
        }), 201

    except Exception:

        db.session.rollback()

        if certificate_path:

            saved_file = os.path.join(
                current_app.instance_path,
                certificate_path
            )

            if os.path.exists(saved_file):
                os.remove(saved_file)

        current_app.logger.exception(
            "Token booking failed"
        )

        return jsonify({
            "error": "Unable to book token. Please try again."
        }), 500



# =========================================
# HOSPITAL EMERGENCY REQUESTS
# =========================================

@token_bp.route("/staff/emergency-requests", methods=["GET"])
def pending_emergency_requests():
    staff = get_logged_in_staff()

    if not staff:
        return jsonify({"error": "Please log in as staff."}), 401

    if not is_hospital_staff(staff):
        return jsonify({
            "error": "Only hospital staff can verify emergency requests."
        }), 403

    if not staff_has_institution(staff):
        return jsonify({
            "error": "Your staff account has no registered institution."
        }), 400

    assigned_services = get_staff_services(staff)

    if not assigned_services:
        return jsonify({
            "error": "No services are assigned to your account."
        }), 400

    requests_list = Token.query.filter(
        Token.industry == staff.industry,
        Token.institution_name == staff.institution_name,
        Token.service.in_(assigned_services),
        Token.emergency_requested.is_(True),
        Token.verification_status == "PENDING",
        Token.status == "PENDING_VERIFICATION"
    ).order_by(Token.created_at.asc()).all()

    return jsonify({
        "requests": [
            {
                "id": token.id,
                "token_number": token.token_number,
                "service": token.service,
                "category": token.category,
                "visit_date": token.visit_date,
                "verification_status": token.verification_status,
                "certificate_url": (
                    f"/api/staff/emergency-certificate/{token.id}"
                )
            }
            for token in requests_list
        ]
    }), 200


# =========================================
# VIEW MEDICAL CERTIFICATE
# =========================================

@token_bp.route(
    "/staff/emergency-certificate/<int:token_id>",
    methods=["GET"]
)
def view_emergency_certificate(token_id):
    staff = get_logged_in_staff()

    if not staff:
        return jsonify({"error": "Please log in as staff."}), 401

    if not is_hospital_staff(staff):
        return jsonify({
            "error": "Only hospital staff can view certificates."
        }), 403

    token = db.session.get(Token, token_id)

    if not token or not staff_can_access_token(staff, token):
        return jsonify({
            "error": "Certificate not found or access denied."
        }), 404

    if not token.medical_certificate:
        return jsonify({"error": "No certificate uploaded."}), 404

    filename = os.path.basename(token.medical_certificate)

    filepath = os.path.join(
        get_certificate_folder(),
        filename
    )

    if not os.path.isfile(filepath):
        return jsonify({"error": "Certificate file not found."}), 404

    extension = filename.rsplit(".", 1)[-1].lower()

    mimetypes = {
        "pdf": "application/pdf",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
        "png": "image/png"
    }

    return send_file(
        filepath,
        mimetype=mimetypes.get(
            extension,
            "application/octet-stream"
        ),
        as_attachment=False
    )


# =========================================
# APPROVE / REJECT EMERGENCY
# =========================================

def verify_emergency_request(token_id, approve):
    staff = get_logged_in_staff()

    if not staff:
        return jsonify({"error": "Please log in as staff."}), 401

    if not is_hospital_staff(staff):
        return jsonify({
            "error": "Only hospital staff can verify emergency requests."
        }), 403

    token = db.session.get(Token, token_id)

    if not token or not staff_can_access_token(staff, token):
        return jsonify({
            "error": "Token not found or access denied."
        }), 404

    if (
        token.verification_status != "PENDING"
        or token.status != "PENDING_VERIFICATION"
        or not token.emergency_requested
    ):
        return jsonify({
            "error": "This emergency request has already been processed."
        }), 400

    if approve:
        token.emergency = True
        token.verification_status = "APPROVED"
        message = "Emergency priority approved."
    else:
        token.emergency = False
        token.verification_status = "REJECTED"
        message = (
            "Emergency request rejected. "
            "Token added to the normal queue."
        )

    token.status = "WAITING"

    try:
        db.session.commit()

        return jsonify({
            "message": message,
            "token_number": token.token_number,
            "status": token.status,
            "emergency": token.emergency,
            "verification_status": token.verification_status
        }), 200

    except Exception:
        db.session.rollback()
        current_app.logger.exception("Emergency verification failed")

        return jsonify({
            "error": "Unable to process emergency verification."
        }), 500


@token_bp.route(
    "/staff/emergency/<int:token_id>/approve",
    methods=["POST"]
)
def approve_emergency(token_id):
    return verify_emergency_request(token_id, True)


@token_bp.route(
    "/staff/emergency/<int:token_id>/reject",
    methods=["POST"]
)
def reject_emergency(token_id):
    return verify_emergency_request(token_id, False)


# =========================================
# CUSTOMER LIVE QUEUE
# =========================================

@token_bp.route("/queue", methods=["GET"])
def queue():
    institution_name = request.args.get("institution_name")
    industry = request.args.get("industry")
    service = request.args.get("service")

    remove_expired_tokens(
        institution_name,
        industry,
        service=service
    )

    queue_data = get_queue(
        institution_name,
        industry,
        service=service
    )

    active_query = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    )

    active_query = apply_institution_filter(
        active_query,
        institution_name,
        industry,
        service=service
    )

    active_token = active_query.order_by(
        Token.turn_time.asc()
    ).first()

    return jsonify({
        "queue": queue_data,
        "active_token": get_active_token_data(active_token)
    }), 200


# =========================================
# STAFF QUEUE - SERVICE SPECIFIC
# =========================================

@token_bp.route("/staff/queue", methods=["GET"])
def staff_queue():
    staff = get_logged_in_staff()

    if not staff:
        return jsonify({"error": "Please log in as staff."}), 401

    if not staff_has_institution(staff):
        return jsonify({
            "error": "Your staff account has no registered institution."
        }), 400

    assigned_services = get_staff_services(staff)

    if not assigned_services:
        return jsonify({
            "error": "No services are assigned to your account."
        }), 400

    selected_service, error = get_selected_staff_service(
        assigned_services
    )

    if error:
        return jsonify({"error": error}), 403

    institution_name = staff.institution_name
    industry = staff.industry

    remove_expired_tokens(
        institution_name,
        industry,
        services=assigned_services,
        service=selected_service
    )

    queue_data = get_queue(
        institution_name,
        industry,
        services=assigned_services,
        service=selected_service
    )

    active_query = Token.query.filter(
        Token.status.in_(["SERVING", "READY"])
    )

    active_query = apply_institution_filter(
        active_query,
        institution_name,
        industry,
        services=assigned_services,
        service=selected_service
    )

    active_token = active_query.order_by(
        Token.turn_time.asc()
    ).first()

    return jsonify({
        "queue": queue_data,
        "active_token": get_active_token_data(active_token),
        "institution_name": institution_name,
        "industry": industry,
        "assigned_services": assigned_services,
        "selected_service": selected_service
    }), 200


# =========================================
# STAFF START NEXT TOKEN
# =========================================

@token_bp.route("/serve-next", methods=["POST"])
def serve_next():
    staff = get_logged_in_staff()

    if not staff:
        return jsonify({"message": "Please log in as staff."}), 401

    if not staff_has_institution(staff):
        return jsonify({
            "message": "Your staff account has no registered institution."
        }), 400

    assigned_services = get_staff_services(staff)

    if not assigned_services:
        return jsonify({
            "message": "No services are assigned to your account."
        }), 400

    selected_service, error = get_selected_staff_service(
        assigned_services
    )

    if error:
        return jsonify({"message": error}), 403

    token = serve_next_token(
        staff.institution_name,
        staff.industry,
        services=assigned_services,
        service=selected_service
    )

    if not token:
        return jsonify({
            "message": (
                f"No waiting tokens for {selected_service}, "
                "or another token is already active "
                "in this service queue."
            )
        }), 404

    return jsonify({
        "message": "Token is now being served",
        "token": token
    }), 200


# =========================================
# CUSTOMER READY CONFIRMATION
# CUSTOMER OWNERSHIP PROTECTED
# =========================================

@token_bp.route("/ready/<token_number>", methods=["POST"])
def ready_confirmation(token_number):
    customer = get_logged_in_customer()

    if not customer:
        return jsonify({
            "error": "Please log in to confirm your token."
        }), 401

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({"error": "Token not found"}), 404

    if not customer_can_access_token(customer, token):
        return jsonify({
            "error": "You cannot access another customer's token."
        }), 403

    remove_expired_tokens(
        token.institution_name,
        token.industry,
        service=token.service
    )

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({"error": "Token not found"}), 404

    if not customer_can_access_token(customer, token):
        return jsonify({
            "error": "You cannot access another customer's token."
        }), 403

    if token.status == "REMOVED":
        return jsonify({
            "error": (
                "Your response time expired. "
                "Your token was removed."
            )
        }), 400

    if token.status != "SERVING":
        return jsonify({
            "error": "Your token has not been called yet."
        }), 400

    if (
        not token.ready_deadline
        or datetime.now() >= token.ready_deadline
    ):
        token.status = "REMOVED"
        token.ready_deadline = None
        db.session.commit()

        return jsonify({
            "error": (
                "Two-minute response time expired. "
                "Your token was removed."
            )
        }), 400

    # Customer has arrived and confirmed readiness.
    # Actual service timing starts from this moment.
    now = datetime.now()

    token.status = "READY"
    token.service_started_at = now
    token.ready_deadline = None

    db.session.commit()

    return jsonify({
        "message": "You are marked as ready!",
        "token_number": token.token_number,
        "status": token.status,
        "service_started_at": now.isoformat()
    }), 200


# =========================================
# STAFF COMPLETE TOKEN - SERVICE SPECIFIC
# =========================================

@token_bp.route("/complete/<token_number>", methods=["POST"])
def response_completed(token_number):
    staff = get_logged_in_staff()

    if not staff:
        return jsonify({"error": "Please log in as staff."}), 401

    if not staff_has_institution(staff):
        return jsonify({
            "error": "Your staff account has no registered institution."
        }), 400

    assigned_services = get_staff_services(staff)

    if not assigned_services:
        return jsonify({
            "error": "No services are assigned to your account."
        }), 400

    selected_service, error = get_selected_staff_service(
        assigned_services
    )

    if error:
        return jsonify({"error": error}), 403

    result, error = complete_token(
        token_number,
        staff.institution_name,
        staff.industry,
        services=assigned_services,
        service=selected_service
    )

    if error:
        status_code = (
            404
            if error.startswith("Token not found")
            else 400
        )

        return jsonify({"error": error}), status_code

    return jsonify({
        "message": "Service completed successfully",
        "completed_token": result["completed_token"],
        "next_token": result["next_token"]
    }), 200


# =========================================
# CUSTOMER NOTIFICATION
# =========================================

@token_bp.route("/notification/<token_number>", methods=["GET"])
def notification(token_number):
    customer = get_logged_in_customer()

    if not customer:
        return jsonify({
            "error": "Please log in to view notifications."
        }), 401

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({"error": "Token not found"}), 404

    if not customer_can_access_token(customer, token):
        return jsonify({
            "error": "You cannot access another customer's notification."
        }), 403

    remove_expired_tokens(
        token.institution_name,
        token.industry,
        service=token.service
    )

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({"error": "Token not found"}), 404

    if not customer_can_access_token(customer, token):
        return jsonify({
            "error": "You cannot access another customer's notification."
        }), 403

    if token.status == "PENDING_VERIFICATION":
        message = (
            f"Your emergency request for token {token.token_number} "
            "is waiting for hospital staff verification."
        )
    elif token.status == "SERVING":
        message = (
            f"Your token {token.token_number} is now being served."
        )
    elif token.status == "READY":
        message = (
            f"Your token {token.token_number} is ready. Please proceed."
        )
    elif token.status == "COMPLETED":
        message = (
            f"Your token {token.token_number} service is completed."
        )
    elif token.status == "REMOVED":
        message = (
            f"Your token {token.token_number} was removed "
            "because the response time expired."
        )
    elif token.verification_status == "APPROVED":
        message = (
            f"Emergency priority approved for token {token.token_number}. "
            "Your token has priority in the hospital queue."
        )
    elif token.verification_status == "REJECTED":
        message = (
            f"Your emergency request for token {token.token_number} "
            "was rejected. Your token remains active in the normal queue."
        )
    else:
        message = (
            f"Your token {token.token_number} is waiting in the queue."
        )

    return jsonify({
        "token_number": token.token_number,
        "status": token.status,
        "emergency": token.emergency,
        "emergency_requested": token.emergency_requested,
        "verification_status": token.verification_status,
        "notification": message
    }), 200


# =========================================
# TRAVEL ETA
# =========================================

@token_bp.route("/eta/<token_number>", methods=["POST"])
def eta(token_number):
    customer = get_logged_in_customer()

    if not customer:
        return jsonify({
            "error": "Please log in to check travel ETA."
        }), 401

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid location data."}), 400

    user_latitude = data.get("latitude")
    user_longitude = data.get("longitude")

    if (
        not validate_coordinate(user_latitude, -90, 90)
        or not validate_coordinate(user_longitude, -180, 180)
    ):
        return jsonify({
            "error": "Please provide valid latitude and longitude."
        }), 400

    user_latitude = float(user_latitude)
    user_longitude = float(user_longitude)

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({"error": "Token not found"}), 404

    if not customer_can_access_token(customer, token):
        return jsonify({
            "error": "You cannot access another customer's token."
        }), 403

    user = token.user

    if not user:
        return jsonify({"error": "User not found"}), 404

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


# =========================================
# GET INDIVIDUAL TOKEN
# =========================================

@token_bp.route("/token/<token_number>", methods=["GET"])
def get_token(token_number):
    customer = get_logged_in_customer()

    if not customer:
        return jsonify({
            "error": "Please log in to view your token."
        }), 401

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({"error": "Token not found"}), 404

    if not customer_can_access_token(customer, token):
        return jsonify({
            "error": "You cannot access another customer's token."
        }), 403

    remove_expired_tokens(
        token.institution_name,
        token.industry,
        service=token.service
    )

    token = Token.query.filter_by(
        token_number=token_number
    ).first()

    if not token:
        return jsonify({"error": "Token not found"}), 404

    if not customer_can_access_token(customer, token):
        return jsonify({
            "error": "You cannot access another customer's token."
        }), 403

    position = None
    estimated_wait = 0

    if token.status == "WAITING":
        waiting_tokens = get_queue(
            token.institution_name,
            token.industry,
            service=token.service
        )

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
                (
                    token.ready_deadline - datetime.now()
                ).total_seconds()
            )
        )

    return jsonify({
        "token_number": token.token_number,
        "service": token.service,
        "status": token.status,
        "emergency": token.emergency,
        "emergency_requested": token.emergency_requested,
        "verification_status": token.verification_status,
        "position": position,
        "estimated_wait_minutes": estimated_wait,
        "ready_seconds_remaining": remaining_seconds
    }), 200


# =========================================
# GET CURRENT CUSTOMER TOKEN
# RESTORE TOKEN AFTER LOGIN / PAGE REFRESH
# =========================================

@token_bp.route("/my-token", methods=["GET"])
def get_my_token():
    customer = get_logged_in_customer()

    if not customer:
        return jsonify({
            "error": "Please log in to view your token."
        }), 401

    active_statuses = [
        "WAITING",
        "PENDING_VERIFICATION",
        "SERVING",
        "READY"
    ]

    token = Token.query.filter(
        Token.user_id == customer.id,
        Token.status.in_(active_statuses)
    ).order_by(
        Token.created_at.desc()
    ).first()

    if not token:
        token = Token.query.filter_by(
            user_id=customer.id
        ).order_by(
            Token.created_at.desc()
        ).first()

    if not token:
        return jsonify({
            "token": None,
            "message": "No token has been booked yet."
        }), 200

    remove_expired_tokens(
        token.institution_name,
        token.industry,
        service=token.service
    )

    token = db.session.get(Token, token.id)

    if not token or token.user_id != customer.id:
        return jsonify({
            "token": None,
            "message": "No active token found."
        }), 200

    position = None
    estimated_wait = 0

    if token.status == "WAITING":
        waiting_tokens = get_queue(
            token.institution_name,
            token.industry,
            service=token.service
        )

        for item in waiting_tokens:
            if item["token_number"] == token.token_number:
                position = item["position"]
                estimated_wait = item["estimated_wait_minutes"]
                break

    remaining_seconds = 0

    if token.status == "SERVING" and token.ready_deadline:
        remaining_seconds = max(
            0,
            math.ceil(
                (
                    token.ready_deadline - datetime.now()
                ).total_seconds()
            )
        )

    token_data = {
        "token_number": token.token_number,
        "service": token.service,
        "category": token.category,
        "industry": token.industry,
        "institution_name": token.institution_name,
        "location": token.institution_name,
        "visit_date": token.visit_date,
        "starting_address": token.starting_address,
        "status": token.status,
        "emergency": token.emergency,
        "emergency_requested": token.emergency_requested,
        "verification_status": token.verification_status,
        "position": position,
        "estimated_wait_minutes": estimated_wait,
        "ready_seconds_remaining": remaining_seconds
    }

    return jsonify({
        "token": token_data
    }), 200
