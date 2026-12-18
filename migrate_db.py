
from sqlalchemy import inspect, text
from app import app, db


def migrate_token_table():

    with app.app_context():

        inspector = inspect(db.engine)

        if "token" not in inspector.get_table_names():
            print("ERROR: Token table does not exist.")
            return

        existing_columns = {
            column["name"]
            for column in inspector.get_columns("token")
        }

        migrations = {
            "emergency_requested": """
                ALTER TABLE token
                ADD COLUMN emergency_requested BOOLEAN NOT NULL DEFAULT 0
            """,

            "medical_certificate": """
                ALTER TABLE token
                ADD COLUMN medical_certificate VARCHAR(255)
            """,

            "verification_status": """
                ALTER TABLE token
                ADD COLUMN verification_status VARCHAR(30)
                NOT NULL DEFAULT 'NOT_REQUIRED'
            """,

            "service_started_at": """
                ALTER TABLE token
                ADD COLUMN service_started_at DATETIME
            """
        }

        with db.engine.begin() as connection:

            for column_name, sql in migrations.items():

                if column_name not in existing_columns:

                    connection.execute(text(sql))

                    print(f"ADDED: {column_name}")

                else:

                    print(f"EXISTS: {column_name}")

        print("\nUpdated Token table columns:")

        updated_columns = inspect(db.engine).get_columns("token")

        for column in updated_columns:
            print("-", column["name"])

        print("\nToken table migration completed successfully.")


if __name__ == "__main__":
    migrate_token_table()
