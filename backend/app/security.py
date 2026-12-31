from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import ACCESS_TOKEN_EXPIRE_MINUTES, JWT_ALGORITHM, JWT_SECRET_KEY
from app.database import get_db
from app.models import Company, User

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "company_id": user.company_id,
        "buyer_permission": user.buyer_permission,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)).timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token xác thực không hợp lệ.",
        )


def get_current_user_any_status(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Allows authenticated users (including pending/rejected) to check their own status / profile."""
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Vui lòng đăng nhập để tiếp tục.",
        )
    payload = decode_access_token(credentials.credentials)
    user_id = int(payload["sub"])
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Tài khoản không tồn tại.")

    # Locked accounts are immediately revoked even if JWT has not expired
    if user.status == "locked":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản đã bị tạm khóa bởi Quản trị viên.",
        )
    if user.company_id:
        company = db.query(Company).filter(Company.id == user.company_id).first()
        if company and company.status == "locked":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doanh nghiệp đã bị tạm khóa bởi Quản trị viên.",
            )
    return user


def get_current_verified_user(user: User = Depends(get_current_user_any_status), db: Session = Depends(get_db)) -> User:
    """Strictly blocks unverified / rejected accounts from accessing any business endpoint (Section 3B)."""
    if user.role == "admin":
        if user.status != "approved":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tài khoản quản trị chưa hoạt động.")
        return user

    if user.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản đang chờ Admin xác minh hoặc chưa được duyệt. Không thể truy cập chức năng nghiệp vụ.",
        )
    company = db.query(Company).filter(Company.id == user.company_id).first() if user.company_id else None
    if not company or company.status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doanh nghiệp chưa được Admin xác minh. Không thể truy cập dữ liệu nội bộ hoặc RFQ.",
        )
    return user


def require_admin(user: User = Depends(get_current_verified_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chỉ Admin mới có quyền thực hiện thao tác này.")
    return user


def require_buyer(user: User = Depends(get_current_verified_user)) -> User:
    if user.role != "buyer" or not user.company_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chỉ doanh nghiệp Buyer đã xác minh mới có quyền truy cập.")
    return user


def require_buyer_approver(user: User = Depends(require_buyer)) -> User:
    """Enforces Section 3D: Only authorized approvers may approve quotes or issue POs."""
    if user.buyer_permission != "approver":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ người có thẩm quyền phê duyệt (Approver) trong doanh nghiệp mới được phép phê duyệt báo giá hoặc phát hành PO.",
        )
    return user


def require_supplier(user: User = Depends(get_current_verified_user)) -> User:
    if user.role != "supplier" or not user.company_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Chỉ nhà cung cấp Supplier đã xác minh mới có quyền truy cập.")
    return user
