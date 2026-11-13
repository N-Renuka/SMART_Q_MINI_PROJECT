from flask import Flask
from flask_cors import CORS
from database import db

app = Flask(__name__)

# Database configuration
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///smartq.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

# Initialize database
db.init_app(app)

# Enable CORS
CORS(app)

# Import models
from models import User, Token

# Import token routes
from routes.token_routes import token_bp

# Import user routes
from routes.user_routes import user_bp

# Create database tables
with app.app_context():
    db.create_all()

# Register token routes
app.register_blueprint(token_bp, url_prefix="/api")

# Register user routes
app.register_blueprint(user_bp, url_prefix="/api")


@app.route("/")
def home():
    return "SMART Q Backend Running"


if __name__ == "__main__":
    app.run(debug=True)