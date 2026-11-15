
from database import db
from datetime import datetime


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


class Token(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    token_number = db.Column(db.String(10), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    service = db.Column(db.String(100), nullable=False)

    # Institution selected by the customer
    # Institution selected by the customer
    industry = db.Column(db.String(100), nullable=True)
    institution_name = db.Column(db.String(150), nullable=True)
    # Token statuses:
    # WAITING, SERVING, READY, COMPLETED, REMOVED
    status = db.Column(db.String(20), default="WAITING", nullable=False)

    emergency = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.now)
    turn_time = db.Column(db.DateTime)
    ready_deadline = db.Column(db.DateTime)


# =========================
# STAFF MODEL
# =========================

class Staff(db.Model):

    id = db.Column(db.Integer, primary_key=True)

    # Staff personal details
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    phone = db.Column(db.String(15), nullable=False)

    # Staff identification
    staff_id = db.Column(db.String(50), unique=True, nullable=False)

    # Industry and job role
    industry = db.Column(db.String(100), nullable=False)
    work_role = db.Column(db.String(100), nullable=False)

    # Institution name registered by staff
    institution_name = db.Column(db.String(150), nullable=True)

    # Login password
    password = db.Column(db.String(255), nullable=False)

    created_at = db.Column(db.DateTime, default=datetime.now)
