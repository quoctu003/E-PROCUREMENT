from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import Base, engine
from app.models import User
from app.security import hash_password


def ensure_default_admin(db: Session) -> None:
    """Ensures a single platform Admin account exists so new Buyer/Supplier registrations can be approved."""
    existing_admin = db.query(User).filter(User.role == "admin").first()
    if existing_admin:
        return

    admin = User(
        role="admin",
        full_name="Quản trị viên Hệ thống",
        email="admin@eprocure.vn",
        phone="028-3800-9999",
        password_hash=hash_password("Admin@123"),
        status="approved",
        is_demo=False,
    )
    db.add(admin)
    db.commit()


def reset_database_clean(db: Session) -> None:
    """Helper used by automated tests to start from a clean DB containing only the default Admin."""
    db.close()
    with engine.begin() as conn:
        conn.execute(text("PRAGMA foreign_keys=OFF"))
        Base.metadata.drop_all(bind=conn)
        conn.execute(text("PRAGMA foreign_keys=ON"))
    Base.metadata.create_all(bind=engine)
    new_db = Session(bind=engine)
    try:
        ensure_default_admin(new_db)
    finally:
        new_db.close()
