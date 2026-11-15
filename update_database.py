from app import app
from database import db


with app.app_context():

    with db.engine.begin() as connection:

        # Check and update STAFF table
        staff_columns = [
            row[1] for row in
            connection.exec_driver_sql(
                "PRAGMA table_info(staff)"
            ).fetchall()
        ]

        if "institution_name" not in staff_columns:
            connection.exec_driver_sql(
                "ALTER TABLE staff ADD COLUMN institution_name VARCHAR(150)"
            )
            print("Staff institution_name column added.")

        # Check and update TOKEN table
        token_columns = [
            row[1] for row in
            connection.exec_driver_sql(
                "PRAGMA table_info(token)"
            ).fetchall()
        ]

        if "institution_name" not in token_columns:
            connection.exec_driver_sql(
                "ALTER TABLE token ADD COLUMN institution_name VARCHAR(150)"
            )
            print("Token institution_name column added.")

        if "industry" not in token_columns:
            connection.exec_driver_sql(
                "ALTER TABLE token ADD COLUMN industry VARCHAR(100)"
            )
            print("Token industry column added.")

    print("Database update completed successfully!")