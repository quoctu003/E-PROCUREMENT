import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.database import get_db
from app.models import (
    Company,
    FileAttachment,
    PasswordResetToken,
    SupportInquiry,
    User,
)
from app.schemas import (
    AuthResponse,
    BuyerRegisterRequest,
    FileAttachmentOut,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SupplierRegisterRequest,
    SupportInquiryRequest,
    UserOut,
)
from app.security import (
    create_access_token,
    get_current_user_any_status,
    hash_password,
    verify_password,
)

router = APIRouter(tags=["Auth & Public"])


@router.get("/api/public/info")
def get_public_platform_info():
    """
    Section 3A: Landing page info ONLY.
    Strictly returns zero RFQ, quote, or internal company data.
    """
    return {
        "platform_name": "VietProcure B2B",
        "tagline": "Nền tảng E-Procurement B2B — Bảo mật báo giá, phân quyền rõ ràng, số hóa trọn quy trình thu mua",
        "is_prototype": True,
        "prototype_notice": "Hệ thống E-Procurement B2B với AI hỗ trợ đánh giá báo giá và quy trình thu mua số hóa.",
        "workflow_steps": [
            {"step": 1, "title": "Đăng ký & Xác minh", "desc": "Doanh nghiệp Buyer & Supplier đăng ký và được Admin xác minh trước khi giao dịch."},
            {"step": 2, "title": "Tạo PR & Phát hành RFQ", "desc": "Buyer lập yêu cầu mua hàng, tạo RFQ riêng tư và mời nhà cung cấp phù hợp."},
            {"step": 3, "title": "Nộp báo giá bảo mật", "desc": "Supplier được mời nộp báo giá riêng qua biểu mẫu chính thức, không lộ thông tin đối thủ."},
            {"step": 4, "title": "So sánh & AI hỗ trợ", "desc": "Buyer đối chiếu báo giá, tham khảo AI mô phỏng phân tích giá, tiến độ, thanh toán và lịch sử NCC."},
            {"step": 5, "title": "Phê duyệt & Phát hành PO", "desc": "Người có thẩm quyền phê duyệt nhà cung cấp được chọn và phát hành đơn đặt hàng (PO)."},
            {"step": 6, "title": "Theo dõi & Báo cáo", "desc": "Supplier xác nhận/giao hàng theo PO; Dashboard cập nhật số liệu thu mua minh bạch."},
        ],
    }


@router.post("/api/public/support")
def submit_support_inquiry(payload: SupportInquiryRequest, db: Session = Depends(get_db)):
    inquiry = SupportInquiry(
        name=payload.name.strip(),
        email=payload.email.lower().strip(),
        company_name=payload.company_name.strip() if payload.company_name else None,
        message=payload.message.strip(),
    )
    db.add(inquiry)
    db.commit()
    return {"message": "Đã ghi nhận yêu cầu hỗ trợ của bạn. Đội ngũ nền tảng sẽ phản hồi sớm nhất."}


@router.post("/api/auth/register/buyer", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_buyer(payload: BuyerRegisterRequest, request: Request, db: Session = Depends(get_db)):
    email_norm = payload.email.lower().strip()
    tax_norm = payload.tax_code.strip()

    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=400, detail="Email công ty đã được đăng ký trong hệ thống.")
    if db.query(Company).filter(Company.tax_code == tax_norm).first():
        raise HTTPException(status_code=400, detail="Mã số thuế doanh nghiệp đã tồn tại trong hệ thống.")

    company = Company(
        company_type="buyer",
        name=payload.company_name.strip(),
        tax_code=tax_norm,
        address=payload.address.strip(),
        contact_name=payload.contact_name.strip(),
        email=email_norm,
        phone=payload.phone.strip(),
        status="pending",
        is_demo=False,
    )
    db.add(company)
    db.flush()

    user = User(
        company_id=company.id,
        role="buyer",
        buyer_permission="approver",
        full_name=payload.contact_name.strip(),
        email=email_norm,
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        status="pending",
        is_demo=False,
    )
    db.add(user)
    db.flush()

    log_audit(
        db,
        action="register_company",
        actor=user,
        entity_type="company",
        entity_id=company.id,
        details=f"Đăng ký doanh nghiệp Buyer '{company.name}' (MST: {company.tax_code}) — trạng thái Chờ xác minh.",
        request=request,
    )
    db.commit()

    user = db.query(User).options(joinedload(User.company)).filter(User.id == user.id).first()
    token = create_access_token(user)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/api/auth/register/supplier", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_supplier(payload: SupplierRegisterRequest, request: Request, db: Session = Depends(get_db)):
    email_norm = payload.email.lower().strip()
    tax_norm = payload.tax_code.strip()

    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=400, detail="Email công ty đã được đăng ký trong hệ thống.")
    if db.query(Company).filter(Company.tax_code == tax_norm).first():
        raise HTTPException(status_code=400, detail="Mã số thuế doanh nghiệp đã tồn tại trong hệ thống.")

    company = Company(
        company_type="supplier",
        name=payload.company_name.strip(),
        tax_code=tax_norm,
        address=payload.address.strip(),
        contact_name=payload.contact_name.strip(),
        email=email_norm,
        phone=payload.phone.strip(),
        category=payload.category.strip(),
        products_services=payload.products_services.strip(),
        capabilities=payload.capabilities.strip(),
        certifications_summary=payload.certifications_summary.strip() if payload.certifications_summary else None,
        years_in_business=payload.years_in_business,
        status="pending",
        is_demo=False,
    )
    db.add(company)
    db.flush()

    user = User(
        company_id=company.id,
        role="supplier",
        full_name=payload.contact_name.strip(),
        email=email_norm,
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        status="pending",
        is_demo=False,
    )
    db.add(user)
    db.flush()

    log_audit(
        db,
        action="register_company",
        actor=user,
        entity_type="company",
        entity_id=company.id,
        details=f"Đăng ký doanh nghiệp Supplier '{company.name}' (MST: {company.tax_code}, Nhóm: {company.category}) — trạng thái Chờ xác minh.",
        request=request,
    )
    db.commit()

    user = db.query(User).options(joinedload(User.company)).filter(User.id == user.id).first()
    token = create_access_token(user)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/api/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    email_norm = payload.email.lower().strip()
    user = db.query(User).options(joinedload(User.company)).filter(User.email == email_norm).first()

    if not user or not verify_password(payload.password, user.password_hash):
        log_audit(
            db,
            action="login_failed",
            actor_email=email_norm,
            details="Đăng nhập thất bại: sai email hoặc mật khẩu.",
            request=request,
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email hoặc mật khẩu không chính xác.")

    if user.status == "locked" or (user.company and user.company.status == "locked"):
        reason = (user.company.lock_reason if user.company and user.company.lock_reason else None) or "Liên hệ Admin để biết thêm chi tiết."
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Tài khoản hoặc doanh nghiệp đang bị tạm khóa. ({reason})",
        )

    user.last_login_at = datetime.now(timezone.utc)
    role_vi = {"admin": "Quản trị viên", "buyer": "Buyer", "supplier": "Supplier"}
    status_vi = {"approved": "Đã xác minh", "pending": "Chờ xác minh", "rejected": "Từ chối", "locked": "Tạm khóa"}
    log_audit(
        db,
        action="login",
        actor=user,
        entity_type="user",
        entity_id=user.id,
        details=f"Đăng nhập hệ thống thành công (vai trò: {role_vi.get(user.role, user.role)}, trạng thái: {status_vi.get(user.status, user.status)}).",
        request=request,
    )
    db.commit()
    db.refresh(user)

    token = create_access_token(user)
    return AuthResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/api/auth/logout")
def logout(request: Request, user: User = Depends(get_current_user_any_status), db: Session = Depends(get_db)):
    log_audit(
        db,
        action="logout",
        actor=user,
        entity_type="user",
        entity_id=user.id,
        details="Đăng xuất khỏi hệ thống.",
        request=request,
    )
    db.commit()
    return {"message": "Đã đăng xuất thành công."}


@router.get("/api/auth/me")
def get_me(user: User = Depends(get_current_user_any_status), db: Session = Depends(get_db)):
    user_full = db.query(User).options(joinedload(User.company)).filter(User.id == user.id).first()
    certs = []
    if user_full.company_id:
        certs = (
            db.query(FileAttachment)
            .filter(
                FileAttachment.entity_type == "supplier_certification",
                FileAttachment.entity_id == user_full.company_id,
            )
            .order_by(FileAttachment.created_at.desc())
            .all()
        )
    return {
        "user": UserOut.model_validate(user_full).model_dump(),
        "certifications": [FileAttachmentOut.model_validate(c).model_dump() for c in certs],
    }


@router.post("/api/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, request: Request, db: Session = Depends(get_db)):
    email_norm = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email_norm).first()
    if not user:
        return {
            "message": "Nếu email tồn tại trong hệ thống, mã đặt lại mật khẩu đã được tạo.",
            "is_simulated_email": True,
            "demo_reset_token": None,
        }

    token = f"RST-{secrets.token_hex(4).upper()}"
    reset_entry = PasswordResetToken(
        user_id=user.id,
        token=token,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
        used=False,
    )
    db.add(reset_entry)
    log_audit(
        db,
        action="forgot_password_request",
        actor=user,
        entity_type="user",
        entity_id=user.id,
        details="Yêu cầu đặt lại mật khẩu (mô phỏng gửi mã qua email local).",
        request=request,
    )
    db.commit()

    return {
        "message": "Đã tạo mã đặt lại mật khẩu (hiệu lực 30 phút). Vì đang chạy Prototype local không có SMTP, mã được hiển thị mô phỏng bên dưới để kiểm thử.",
        "is_simulated_email": True,
        "demo_reset_token": token,
    }


@router.post("/api/auth/reset-password")
def reset_password(payload: ResetPasswordRequest, request: Request, db: Session = Depends(get_db)):
    record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token == payload.token.strip(), PasswordResetToken.used == False)
        .first()
    )
    if not record:
        raise HTTPException(status_code=400, detail="Mã đặt lại mật khẩu không hợp lệ hoặc đã được sử dụng.")

    expires = record.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Mã đặt lại mật khẩu đã hết hạn.")

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Tài khoản không tồn tại.")

    user.password_hash = hash_password(payload.new_password)
    record.used = True

    log_audit(
        db,
        action="password_reset",
        actor=user,
        entity_type="user",
        entity_id=user.id,
        details="Đặt lại mật khẩu thành công qua mã xác thực.",
        request=request,
    )
    db.commit()
    return {"message": "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới."}
