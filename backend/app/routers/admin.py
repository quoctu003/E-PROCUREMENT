from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.database import get_db
from app.models import (
    AuditLog,
    Company,
    FileAttachment,
    PurchaseOrder,
    Quote,
    RFQ,
    SupportInquiry,
    User,
)
from app.schemas import (
    AdminCompanyActionRequest,
    AdminUserLockRequest,
    CompanyOut,
    FileAttachmentOut,
    UserOut,
)
from app.security import require_admin

router = APIRouter(prefix="/api/admin", tags=["Admin"])


@router.get("/dashboard")
def admin_dashboard(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    companies = db.query(Company).all()
    users = db.query(User).all()

    return {
        "companies": {
            "total": len(companies),
            "pending": sum(1 for c in companies if c.status == "pending"),
            "approved": sum(1 for c in companies if c.status == "approved"),
            "rejected": sum(1 for c in companies if c.status == "rejected"),
            "locked": sum(1 for c in companies if c.status == "locked"),
            "buyers": sum(1 for c in companies if c.company_type == "buyer"),
            "suppliers": sum(1 for c in companies if c.company_type == "supplier"),
        },
        "users": {
            "total": len(users),
            "admins": sum(1 for u in users if u.role == "admin"),
            "buyers": sum(1 for u in users if u.role == "buyer"),
            "suppliers": sum(1 for u in users if u.role == "supplier"),
            "locked": sum(1 for u in users if u.status == "locked"),
        },
        "platform_activity": {
            "total_rfqs": db.query(RFQ).count(),
            "total_quotes": db.query(Quote).count(),
            "total_pos": db.query(PurchaseOrder).count(),
            "total_audit_logs": db.query(AuditLog).count(),
            "support_inquiries": db.query(SupportInquiry).count(),
        },
        "has_demo_data": any(c.is_demo for c in companies),
    }


@router.get("/companies")
def list_companies(
    status: Optional[str] = Query(default=None),
    company_type: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Company).options(joinedload(Company.users))
    if status and status != "all":
        q = q.filter(Company.status == status)
    if company_type and company_type != "all":
        q = q.filter(Company.company_type == company_type)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Company.name.ilike(like),
                Company.tax_code.ilike(like),
                Company.email.ilike(like),
                Company.category.ilike(like),
            )
        )

    companies = q.order_by(Company.created_at.desc()).all()
    results = []
    for c in companies:
        certs = (
            db.query(FileAttachment)
            .filter(
                FileAttachment.entity_type == "supplier_certification",
                FileAttachment.entity_id == c.id,
            )
            .all()
        )
        results.append(
            {
                **CompanyOut.model_validate(c).model_dump(),
                "users": [
                    {
                        "id": u.id,
                        "full_name": u.full_name,
                        "email": u.email,
                        "role": u.role,
                        "buyer_permission": u.buyer_permission,
                        "status": u.status,
                        "last_login_at": u.last_login_at,
                    }
                    for u in c.users
                ],
                "certifications": [FileAttachmentOut.model_validate(f).model_dump() for f in certs],
            }
        )
    return results


@router.post("/companies/{company_id}/approve")
def approve_company(
    company_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Không tìm thấy doanh nghiệp.")

    company.status = "approved"
    company.rejection_reason = None
    company.lock_reason = None
    company.verified_by_id = admin.id
    company.verified_at = datetime.now(timezone.utc)

    users = db.query(User).filter(User.company_id == company.id).all()
    for u in users:
        if u.status in ("pending", "rejected"):
            u.status = "approved"

    log_audit(
        db,
        action="approve_company",
        actor=admin,
        entity_type="company",
        entity_id=company.id,
        details=f"Admin phê duyệt xác minh doanh nghiệp '{company.name}' ({company.company_type.upper()}, MST: {company.tax_code}).",
        request=request,
    )
    db.commit()
    return {"message": f"Đã duyệt xác minh doanh nghiệp '{company.name}'.", "status": company.status}


@router.post("/companies/{company_id}/reject")
def reject_company(
    company_id: int,
    payload: AdminCompanyActionRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Không tìm thấy doanh nghiệp.")

    reason = (payload.reason or "").strip() or "Hồ sơ xác minh doanh nghiệp chưa đầy đủ hoặc không hợp lệ."
    company.status = "rejected"
    company.rejection_reason = reason

    users = db.query(User).filter(User.company_id == company.id).all()
    for u in users:
        u.status = "rejected"

    log_audit(
        db,
        action="reject_company",
        actor=admin,
        entity_type="company",
        entity_id=company.id,
        details=f"Admin từ chối đăng ký doanh nghiệp '{company.name}'. Lý do: {reason}",
        request=request,
    )
    db.commit()
    return {"message": f"Đã từ chối doanh nghiệp '{company.name}'.", "status": company.status}


@router.post("/companies/{company_id}/lock")
def lock_company(
    company_id: int,
    payload: AdminCompanyActionRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Không tìm thấy doanh nghiệp.")

    reason = (payload.reason or "").strip() or "Tạm khóa do vi phạm chính sách hoặc yêu cầu kiểm tra."
    company.status = "locked"
    company.lock_reason = reason

    users = db.query(User).filter(User.company_id == company.id).all()
    for u in users:
        u.status = "locked"

    log_audit(
        db,
        action="lock_account",
        actor=admin,
        entity_type="company",
        entity_id=company.id,
        details=f"Admin tạm khóa doanh nghiệp '{company.name}'. Lý do: {reason}",
        request=request,
    )
    db.commit()
    return {"message": f"Đã tạm khóa doanh nghiệp '{company.name}'.", "status": company.status}


@router.post("/companies/{company_id}/unlock")
def unlock_company(
    company_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Không tìm thấy doanh nghiệp.")

    company.status = "approved"
    company.lock_reason = None

    users = db.query(User).filter(User.company_id == company.id).all()
    for u in users:
        u.status = "approved"

    log_audit(
        db,
        action="unlock_account",
        actor=admin,
        entity_type="company",
        entity_id=company.id,
        details=f"Admin mở khóa doanh nghiệp '{company.name}'.",
        request=request,
    )
    db.commit()
    return {"message": f"Đã mở khóa doanh nghiệp '{company.name}'.", "status": company.status}


@router.get("/users")
def list_users(
    role: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Section 3C: Manage Buyer/Supplier accounts — NEVER returns passwords."""
    q = db.query(User).options(joinedload(User.company))
    if role and role != "all":
        q = q.filter(User.role == role)
    if status and status != "all":
        q = q.filter(User.status == status)
    users = q.order_by(User.created_at.desc()).all()
    return [UserOut.model_validate(u).model_dump() for u in users]


@router.post("/users/{user_id}/lock")
def lock_user(
    user_id: int,
    payload: AdminUserLockRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Không thể tự khóa tài khoản Admin đang đăng nhập.")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài khoản.")

    user.status = "locked"
    reason = (payload.reason or "").strip() or "Tạm khóa bởi Quản trị viên."
    log_audit(
        db,
        action="lock_account",
        actor=admin,
        entity_type="user",
        entity_id=user.id,
        details=f"Admin tạm khóa tài khoản '{user.email}'. Lý do: {reason}",
        request=request,
    )
    db.commit()
    return {"message": f"Đã tạm khóa tài khoản '{user.email}'."}


@router.post("/users/{user_id}/unlock")
def unlock_user(
    user_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    user = db.query(User).options(joinedload(User.company)).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài khoản.")

    if user.company and user.company.status != "approved":
        user.status = user.company.status
    else:
        user.status = "approved"

    log_audit(
        db,
        action="unlock_account",
        actor=admin,
        entity_type="user",
        entity_id=user.id,
        details=f"Admin mở khóa tài khoản '{user.email}'.",
        request=request,
    )
    db.commit()
    return {"message": f"Đã mở khóa tài khoản '{user.email}'."}


@router.get("/audit-logs")
def get_audit_logs(
    action: Optional[str] = Query(default=None),
    actor_role: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=150, ge=1, le=500),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(AuditLog)
    if action and action != "all":
        q = q.filter(AuditLog.action == action)
    if actor_role and actor_role != "all":
        q = q.filter(AuditLog.actor_role == actor_role)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                AuditLog.actor_email.ilike(like),
                AuditLog.details.ilike(like),
                AuditLog.action.ilike(like),
            )
        )
    logs = q.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit).all()
    return [
        {
            "id": l.id,
            "actor_user_id": l.actor_user_id,
            "actor_email": l.actor_email,
            "actor_role": l.actor_role,
            "company_id": l.company_id,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "details": l.details,
            "ip_address": l.ip_address,
            "created_at": l.created_at,
        }
        for l in logs
    ]


@router.get("/support-inquiries")
def list_support_inquiries(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    items = db.query(SupportInquiry).order_by(SupportInquiry.created_at.desc()).limit(100).all()
    return [
        {
            "id": i.id,
            "name": i.name,
            "email": i.email,
            "company_name": i.company_name,
            "message": i.message,
            "created_at": i.created_at,
        }
        for i in items
    ]
