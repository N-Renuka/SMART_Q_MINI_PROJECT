
from database import db
from datetime import datetime


# =========================================
# CUSTOMER MODEL
# =========================================

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    phone = db.Column(db.String(15), nullable=False)
    password = db.Column(db.String(255), nullable=False)

    address = db.Column(db.String(200))
    latitude = db.Column(db.Float)
    longitude = db.Column(db.Float)

    tokens = db.relationship("Token", backref="user", lazy=True)

    auth_tokens = db.relationship(
        "CustomerAuthToken",
        backref="user",
        lazy=True,
        cascade="all, delete-orphan"
    )


# =========================================
# CUSTOMER AUTHENTICATION TOKEN MODEL
# =========================================

class CustomerAuthToken(db.Model):
    __tablename__ = "customer_auth_tokens"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user.id"),
        nullable=False,
        index=True
    )

    token_hash = db.Column(
        db.String(64),
        unique=True,
        nullable=False,
        index=True
    )

    created_at = db.Column(
        db.DateTime,
        default=datetime.now,
        nullable=False
    )

    expires_at = db.Column(
        db.DateTime,
        nullable=False
    )

    revoked_at = db.Column(
        db.DateTime,
        nullable=True
    )


# =========================================
# TOKEN / BOOKING MODEL
# =========================================

class Token(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    token_number = db.Column(
        db.String(10),
        nullable=False,
        index=True
    )

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("user.id"),
        nullable=False
    )

    # Booking details
    industry = db.Column(db.String(100))
    category = db.Column(db.String(100))
    service = db.Column(db.String(100), nullable=False)
    institution_name = db.Column(db.String(150))

    visit_date = db.Column(db.String(20))
    starting_address = db.Column(db.String(250))

    # Emergency priority
    emergency = db.Column(
        db.Boolean,
        default=False,
        nullable=False
    )

    # Hospital emergency verification
    emergency_requested = db.Column(
        db.Boolean,
        default=False,
        nullable=False
    )

    medical_certificate = db.Column(
        db.String(255),
        nullable=True
    )

    verification_status = db.Column(
        db.String(30),
        default="NOT_REQUIRED",
        nullable=False
    )

    # Outpass details
    destination = db.Column(db.String(250))
    departure_time = db.Column(db.String(20))
    return_time = db.Column(db.String(20))
    outpass_reason = db.Column(db.String(500))

    # Queue status
    status = db.Column(
        db.String(30),
        default="WAITING",
        nullable=False
    )

    created_at = db.Column(
        db.DateTime,
        default=datetime.now
    )

    # Time when staff calls the token
    turn_time = db.Column(db.DateTime)

    # Time when customer confirms readiness at the counter
    service_started_at = db.Column(
        db.DateTime,
        nullable=True
    )

    # Deadline for customer to respond after being called
    ready_deadline = db.Column(db.DateTime)


# =========================================
# STAFF MODEL
# =========================================

class Staff(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    phone = db.Column(db.String(15), nullable=False)
    staff_id = db.Column(db.String(50), unique=True, nullable=False)

    industry = db.Column(db.String(100), nullable=False)
    work_role = db.Column(db.String(100), nullable=False)
    institution_name = db.Column(db.String(150), nullable=True)

    password = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.now)

    assigned_services = db.relationship(
        "StaffService",
        backref="staff",
        cascade="all, delete-orphan",
        lazy=True
    )


# =========================================
# STAFF ASSIGNED SERVICES MODEL
# =========================================

class StaffService(db.Model):
    __tablename__ = "staff_services"

    staff_id = db.Column(
        db.Integer,
        db.ForeignKey("staff.id"),
        primary_key=True
    )

    service_name = db.Column(
        db.String(100),
        primary_key=True
    )
