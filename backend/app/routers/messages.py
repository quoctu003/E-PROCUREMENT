from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.database import get_db
from app.models import RFQ, RFQInvitation, RFQMessage, User
from app.schemas import RFQMessageCreateRequest
from app.security import get_current_verified_user

router = APIRouter(prefix="/api/rfqs", tags=["Messages & Clarification"])


@router.get("/{rfq_id}/messages")
def list_rfq_messages(
    rfq_id: int,
    supplier_company_id: Optional[int] = Query(default=None),
    user: User = Depends(get_current_verified_user),
    db: Session = Depends(get_db),
):
    """
    Section 3F: Private clarification messages per RFQ.
    - Buyer can view threads with invited Suppliers of their own RFQ.
    - Supplier can ONLY view their own private thread with the Buyer (NEVER competing suppliers).
    """
    rfq = db.query(RFQ).filter(RFQ.id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="Không tìm thấy RFQ.")

    if user.role == "buyer":
        if rfq.buyer_company_id != user.company_id:
            raise HTTPException(status_code=403, detail="Bạn không có quyền xem trao đổi của RFQ doanh nghiệp khác.")
        q = (
            db.query(RFQMessage)
            .options(joinedload(RFQMessage.sender_user), joinedload(RFQMessage.supplier_company))
            .filter(RFQMessage.rfq_id == rfq.id)
        )
        if supplier_company_id:
            q = q.filter(RFQMessage.supplier_company_id == supplier_company_id)
    elif user.role == "supplier":
        inv = (
            db.query(RFQInvitation)
            .filter(RFQInvitation.rfq_id == rfq.id, RFQInvitation.supplier_company_id == user.company_id)
            .first()
        )
        if not inv:
            raise HTTPException(status_code=403, detail="Bạn không được mời tham gia RFQ này.")
        # Strictly force own supplier thread!
        q = (
            db.query(RFQMessage)
            .options(joinedload(RFQMessage.sender_user), joinedload(RFQMessage.supplier_company))
            .filter(RFQMessage.rfq_id == rfq.id, RFQMessage.supplier_company_id == user.company_id)
        )
    else:
        raise HTTPException(status_code=403, detail="Tin nhắn RFQ chỉ dành cho các bên liên quan (Buyer và Supplier được mời).")

    messages = q.order_by(RFQMessage.created_at.asc()).all()
    return {
        "formal_quote_notice": "Lưu ý: Kênh trao đổi chỉ dùng để làm rõ quy cách, số lượng, thời gian giao hoặc điều kiện. Báo giá chính thức bắt buộc phải gửi qua Biểu mẫu báo giá.",
        "messages": [
            {
                "id": m.id,
                "rfq_id": m.rfq_id,
                "supplier_company_id": m.supplier_company_id,
                "supplier_company_name": m.supplier_company.name if m.supplier_company else None,
                "sender_user_id": m.sender_user_id,
                "sender_name": m.sender_user.full_name if m.sender_user else None,
                "sender_role": m.sender_role,
                "content": m.content,
                "created_at": m.created_at,
            }
            for m in messages
        ],
    }


@router.post("/{rfq_id}/messages", status_code=status.HTTP_201_CREATED)
def send_rfq_message(
    rfq_id: int,
    payload: RFQMessageCreateRequest,
    request: Request,
    user: User = Depends(get_current_verified_user),
    db: Session = Depends(get_db),
):
    rfq = db.query(RFQ).filter(RFQ.id == rfq_id).first()
    if not rfq:
        raise HTTPException(status_code=404, detail="Không tìm thấy RFQ.")

    if user.role == "buyer":
        if rfq.buyer_company_id != user.company_id:
            raise HTTPException(status_code=403, detail="Không có quyền trao đổi trên RFQ của doanh nghiệp khác.")
        if not payload.supplier_company_id:
            raise HTTPException(status_code=400, detail="Vui lòng chọn nhà cung cấp cần trao đổi.")
        inv = (
            db.query(RFQInvitation)
            .filter(RFQInvitation.rfq_id == rfq.id, RFQInvitation.supplier_company_id == payload.supplier_company_id)
            .first()
        )
        if not inv:
            raise HTTPException(status_code=400, detail="Nhà cung cấp này chưa được mời tham gia RFQ.")
        target_supplier_id = payload.supplier_company_id
    elif user.role == "supplier":
        inv = (
            db.query(RFQInvitation)
            .filter(RFQInvitation.rfq_id == rfq.id, RFQInvitation.supplier_company_id == user.company_id)
            .first()
        )
        if not inv:
            raise HTTPException(status_code=403, detail="Bạn không được mời tham gia RFQ này.")
        target_supplier_id = user.company_id
    else:
        raise HTTPException(status_code=403, detail="Chỉ Buyer và Supplier liên quan mới được trao đổi trong RFQ.")

    msg = RFQMessage(
        rfq_id=rfq.id,
        supplier_company_id=target_supplier_id,
        sender_user_id=user.id,
        sender_role=user.role,
        content=payload.content.strip(),
    )
    db.add(msg)
    db.flush()

    log_audit(
        db,
        action="send_message",
        actor=user,
        entity_type="rfq",
        entity_id=rfq.id,
        details=f"Gửi tin nhắn làm rõ yêu cầu trong {rfq.rfq_code} (luồng NCC ID={target_supplier_id}).",
        request=request,
    )
    db.commit()
    return {
        "id": msg.id,
        "rfq_id": msg.rfq_id,
        "supplier_company_id": msg.supplier_company_id,
        "sender_user_id": user.id,
        "sender_name": user.full_name,
        "sender_role": msg.sender_role,
        "content": msg.content,
        "created_at": msg.created_at,
    }
