from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine


def add_password_hash_column(engine: Engine) -> None:
    inspector = inspect(engine)

    if "users" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"]
        for column in inspector.get_columns("users")
    }

    if "password_hash" in existing_columns:
        return

    with engine.begin() as connection:
        connection.execute(
            text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)")
        )