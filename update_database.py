from sqlalchemy import inspect, text
from app import app
from database import db


def update_token_table():

    new_columns = {
        "category": "VARCHAR(100)",
        "visit_date": "VARCHAR(20)",
        "starting_address": "VARCHAR(250)",
        "destination": "VARCHAR(250)",
        "departure_time": "VARCHAR(20)",
        "return_time": "VARCHAR(20)",
        "outpass_reason": "VARCHAR(500)"
    }

    with app.app_context():

        inspector = inspect(db.engine)

        if "token" not in inspector.get_table_names():
            db.create_all()
            inspector = inspect(db.engine)

        existing_columns = {
            column["name"]
            for column in inspector.get_columns("token")
        }

        for column_name, column_type in new_columns.items():

            if column_name not in existing_columns:

                db.session.execute(
                    text(
                        f"ALTER TABLE token ADD COLUMN "
                        f"{column_name} {column_type}"
                    )
                )

                print(f"Added column: {column_name}")

            else:
                print(f"Already exists: {column_name}")

        db.session.commit()

        print("\nDatabase update completed successfully!")


if __name__ == "__main__":
    update_token_table()