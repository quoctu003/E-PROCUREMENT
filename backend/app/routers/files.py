import secrets
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.audit import log_audit
from app.config import ALLOWED_UPLOAD_EXTENSIONS, MAX_UPLOAD_SIZE_BYTES, UPLOAD_DIR
from app.database import get_db
from app.models import FileAttachment, Quote, RFQ, RFQInvitation, User
from app.schemas import FileAttachmentOut
from app.security import get_current_user_any_status, get_current_verified_user

router = APIRouter(prefix="/api/files", tags=["Files & Attachments"])


@router.post("/upload", response_model=FileAttachmentOut, status_code=status.HTTP_201_CREATED)
async def upload_file(
    request: Request,
    file: UploadFile = File(...),
    entity_type: str = Form(...),
    entity_id: Optional[int] = Form(default=None),
    user: User = Depends(get_current_user_any_status),
    db: Session = Depends(get_db),
):
    if entity_type not in ("supplier_certification", "quote_attachment", "rfq_attachment"):
        raise HTTPException(status_code=400, detail="Loại tài liệu không hợp lệ.")

    # Pending users can ONLY upload their own supplier_certification during/after registration
    if user.status != "approved":
        if not (user.role == "supplier" and entity_type == "supplier_certification"):
            raise HTTPException(
                status_code=403,
                detail="Tài khoản chưa được xác minh chỉ có thể tải lên hồ sơ chứng nhận của chính doanh nghiệp mình.",
            )

    if entity_type == "supplier_certification":
        if user.role != "supplier" or not user.company_id:
            raise HTTPException(status_code=403, detail="Chỉ nhà cung cấp mới có thể tải hồ sơ chứng nhận.")
        entity_id = user.company_id
    elif entity_type == "quote_attachment":
        if user.role != "supplier" or not user.company_id:
            raise HTTPException(status_code=403, detail="Chỉ nhà cung cấp mới có thể đính kèm tài liệu báo giá.")
    elif entity_type == "rfq_attachment":
        if user.role != "buyer" or not user.company_id:
            raise HTTPException(status_code=403, detail="Chỉ doanh nghiệp Buyer mới có thể đính kèm tài liệu RFQ.")

    original_name = Path(file.filename or "document.bin").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Định dạng tệp '{ext}' không được hỗ trợ. Cho phép: {', '.join(sorted(ALLOWED_UPLOAD_EXTENSIONS))}.",
        )

    data = await file.read()
    if len(data) > MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Dung lượng tệp vượt quá giới hạn 10MB.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    stored_name = f"{entity_type}_{secrets.token_hex(8)}{ext}"
    (UPLOAD_DIR / stored_name).write_bytes(data)

    att = FileAttachment(
        owner_company_id=user.company_id,
        uploaded_by_id=user.id,
        entity_type=entity_type,
        entity_id=entity_id,
        original_filename=original_name,
        stored_filename=stored_name,
        content_type=file.content_type or "application/octet-stream",
        file_size=len(data),
    )
    db.add(att)
    db.flush()

    log_audit(
        db,
        action="upload_document",
        actor=user,
        entity_type=entity_type,
        entity_id=entity_id,
        details=f"Tải lên tài liệu '{original_name}' ({len(data)} bytes).",
        request=request,
    )
    db.commit()
    return FileAttachmentOut.model_validate(att)


@router.get("/{file_id}/download")
def download_file(
    file_id: int,
    request: Request,
    user: User = Depends(get_current_verified_user),
    db: Session = Depends(get_db),
):
    """
    Strictly enforces tenant & quote privacy before serving any file,
    AND records every document view/download in AuditLog (Section 5).
    """
    att = db.query(FileAttachment).filter(FileAttachment.id == file_id).first()
    if not att:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài liệu.")

    authorized = False
    if user.role == "admin":
        authorized = True
    elif att.entity_type == "supplier_certification":
        # Owner supplier or any verified Buyer can view supplier certification
        if user.role == "buyer" or (user.role == "supplier" and att.owner_company_id == user.company_id):
            authorized = True
    elif att.entity_type == "quote_attachment":
        if user.role == "supplier" and att.owner_company_id == user.company_id:
            authorized = True
        elif user.role == "buyer" and att.entity_id:
            quote = db.query(Quote).filter(Quote.id == att.entity_id).first()
            if quote:
                rfq = db.query(RFQ).filter(RFQ.id == quote.rfq_id).first()
                if rfq and rfq.buyer_company_id == user.company_id:
                    authorized = True
    elif att.entity_type == "rfq_attachment":
        if user.role == "buyer" and att.owner_company_id == user.company_id:
            authorized = True
        elif user.role == "supplier" and att.entity_id:
            inv = (
                db.query(RFQInvitation)
                .filter(RFQInvitation.rfq_id == att.entity_id, RFQInvitation.supplier_company_id == user.company_id)
                .first()
            )
            if inv:
                authorized = True

    if not authorized:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không có quyền xem hoặc tải tài liệu bảo mật này.",
        )

    file_path = UPLOAD_DIR / att.stored_filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Tệp vật lý không còn tồn tại trên máy chủ.")

    log_audit(
        db,
        action="download_document",
        actor=user,
        entity_type=att.entity_type,
        entity_id=att.entity_id,
        details=f"Xem/tải tài liệu '{att.original_filename}' (file_id={att.id}).",
        request=request,
    )
    db.commit()

    return FileResponse(
        path=str(file_path),
        filename=att.original_filename,
        media_type=att.content_type,
    )
