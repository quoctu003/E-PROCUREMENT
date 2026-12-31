from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session, joinedload

from app.audit import log_audit
from app.database import get_db
from app.models import (
    Company,
    FileAttachment,
    PurchaseOrder,
    Quote,
    RFQ,
    RFQInvitation,
    User,
)
from app.schemas import (
    CompanyOut,
    FileAttachmentOut,
    POStatusUpdateRequest,
    QuoteSubmitRequest,
    SupplierProfileUpdateRequest,
)
from app.security import require_supplier

router = APIRouter(prefix="/api/supplier", tags=["Supplier"])


def _next_quote_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(Quote).count() + 1
    while True:
        code = f"BG-{year}-{count:04d}"
        if not db.query(Quote).filter(Quote.quote_code == code).first():
            return code
        count += 1


def _serialize_rfq_for_supplier(db: Session, inv: RFQInvitation, supplier_company_id: int) -> dict:
    """
    Strictly enforces Section 3E & 5 Confidentiality:
    - Only RFQs where this supplier has an explicit invitation.
    - NEVER exposes target_budget unless rfq.show_budget_to_suppliers is True.
    - NEVER exposes competing suppliers' quotes or identities unless rfq.is_supplier_list_public is True.
    """
    rfq = inv.rfq
    own_quote = (
        db.query(Quote)
        .filter(Quote.rfq_id == rfq.id, Quote.supplier_company_id == supplier_company_id)
        .first()
    )
    own_quote_data = None
    if own_quote:
        atts = (
            db.query(FileAttachment)
            .filter(FileAttachment.entity_type == "quote_attachment", FileAttachment.entity_id == own_quote.id)
            .all()
        )
        own_quote_data = {
            "id": own_quote.id,
            "quote_code": own_quote.quote_code,
            "unit_price": own_quote.unit_price,
            "quantity": own_quote.quantity,
            "total_price": own_quote.total_price,
            "delivery_days": own_quote.delivery_days,
            "payment_terms": own_quote.payment_terms,
            "valid_until": own_quote.valid_until,
            "notes": own_quote.notes,
            "status": own_quote.status,
            "attachments": [FileAttachmentOut.model_validate(a).model_dump() for a in atts],
            "created_at": own_quote.created_at,
            "updated_at": own_quote.updated_at,
        }

    # Only include competitor names (NEVER their quotes!) if Buyer explicitly chose public supplier list
    public_invited_names = None
    if rfq.is_supplier_list_public:
        invs = (
            db.query(RFQInvitation)
            .options(joinedload(RFQInvitation.supplier_company))
            .filter(RFQInvitation.rfq_id == rfq.id)
            .all()
        )
        public_invited_names = [i.supplier_company.name for i in invs if i.supplier_company]

    rfq_attachments = (
        db.query(FileAttachment)
        .filter(FileAttachment.entity_type == "rfq_attachment", FileAttachment.entity_id == rfq.id)
        .order_by(FileAttachment.created_at.desc())
        .all()
    )

    return {
        "id": rfq.id,
        "rfq_code": rfq.rfq_code,
        "buyer_company_name": rfq.buyer_company.name if rfq.buyer_company else None,
        "buyer_address": rfq.buyer_company.address if rfq.buyer_company else None,
        "title": rfq.title,
        "category": rfq.category,
        "item_name": rfq.item_name,
        "specifications": rfq.specifications,
        "quantity": rfq.quantity,
        "unit": rfq.unit,
        "delivery_location": rfq.delivery_location,
        "quote_deadline": rfq.quote_deadline,
        "conditions": rfq.conditions,
        # Confidentiality guard: target_budget hidden unless explicitly permitted!
        "target_budget": rfq.target_budget if rfq.show_budget_to_suppliers else None,
        "show_budget_to_suppliers": rfq.show_budget_to_suppliers,
        "is_supplier_list_public": rfq.is_supplier_list_public,
        "public_invited_suppliers": public_invited_names,
        "rfq_status": rfq.status,
        "invitation_status": inv.status,
        "invited_at": inv.invited_at,
        "my_quote": own_quote_data,
        "rfq_attachments": [FileAttachmentOut.model_validate(a).model_dump() for a in rfq_attachments],
        "is_demo": rfq.is_demo,
    }


@router.get("/dashboard")
def supplier_dashboard(user: User = Depends(require_supplier), db: Session = Depends(get_db)):
    cid = user.company_id
    invitations = db.query(RFQInvitation).filter(RFQInvitation.supplier_company_id == cid).all()
    quotes = db.query(Quote).filter(Quote.supplier_company_id == cid).all()
    pos = db.query(PurchaseOrder).filter(PurchaseOrder.supplier_company_id == cid).all()

    return {
        "kpis": {
            "invited_rfqs": len(invitations),
            "pending_quote_invitations": sum(1 for i in invitations if i.status in ("invited", "viewed")),
            "total_quotes": len(quotes),
            "quotes_submitted": sum(1 for q in quotes if q.status == "submitted"),
            "quotes_under_review": sum(1 for q in quotes if q.status == "under_review"),
            "quotes_selected": sum(1 for q in quotes if q.status == "selected"),
            "quotes_not_selected": sum(1 for q in quotes if q.status == "not_selected"),
            "total_pos": len(pos),
            "total_won_value": sum(p.total_amount for p in pos),
        },
        "has_demo_data": any(q.is_demo for q in quotes) or any(p.is_demo for p in pos),
    }


@router.get("/profile")
def get_supplier_profile(user: User = Depends(require_supplier), db: Session = Depends(get_db)):
    company = db.query(Company).filter(Company.id == user.company_id).first()
    certs = (
        db.query(FileAttachment)
        .filter(FileAttachment.entity_type == "supplier_certification", FileAttachment.entity_id == company.id)
        .order_by(FileAttachment.created_at.desc())
        .all()
    )
    return {
        "company": CompanyOut.model_validate(company).model_dump(),
        "certifications": [FileAttachmentOut.model_validate(c).model_dump() for c in certs],
    }


@router.put("/profile")
def update_supplier_profile(
    payload: SupplierProfileUpdateRequest,
    request: Request,
    user: User = Depends(require_supplier),
    db: Session = Depends(get_db),
):
    company = db.query(Company).filter(Company.id == user.company_id).first()
    for field in [
        "address",
        "contact_name",
        "phone",
        "category",
        "products_services",
        "capabilities",
        "certifications_summary",
        "years_in_business",
    ]:
        val = getattr(payload, field)
        if val is not None:
            setattr(company, field, val.strip() if isinstance(val, str) else val)

    log_audit(
        db,
        action="update_supplier_profile",
        actor=user,
        entity_type="company",
        entity_id=company.id,
        details=f"Nhà cung cấp '{company.name}' cập nhật hồ sơ doanh nghiệp & danh mục hàng hóa.",
        request=request,
    )
    db.commit()
    return {"message": "Đã cập nhật hồ sơ nhà cung cấp thành công.", "company": CompanyOut.model_validate(company).model_dump()}


@router.get("/rfqs")
def list_invited_rfqs(user: User = Depends(require_supplier), db: Session = Depends(get_db)):
    """Strictly returns ONLY RFQs to which this Supplier was invited."""
    invs = (
        db.query(RFQInvitation)
        .options(joinedload(RFQInvitation.rfq).joinedload(RFQ.buyer_company))
        .filter(RFQInvitation.supplier_company_id == user.company_id)
        .order_by(RFQInvitation.invited_at.desc())
        .all()
    )
    return [_serialize_rfq_for_supplier(db, inv, user.company_id) for inv in invs]


@router.get("/rfqs/{rfq_id}")
def get_invited_rfq_detail(rfq_id: int, user: User = Depends(require_supplier), db: Session = Depends(get_db)):
    inv = (
        db.query(RFQInvitation)
        .options(joinedload(RFQInvitation.rfq).joinedload(RFQ.buyer_company))
        .filter(RFQInvitation.rfq_id == rfq_id, RFQInvitation.supplier_company_id == user.company_id)
        .first()
    )
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bạn không được mời tham gia RFQ này hoặc RFQ ở chế độ riêng tư.",
        )

    if inv.status == "invited":
        inv.status = "viewed"
        db.commit()

    return _serialize_rfq_for_supplier(db, inv, user.company_id)


@router.post("/rfqs/{rfq_id}/quote", status_code=status.HTTP_201_CREATED)
def submit_quote(
    rfq_id: int,
    payload: QuoteSubmitRequest,
    request: Request,
    user: User = Depends(require_supplier),
    db: Session = Depends(get_db),
):
    inv = (
        db.query(RFQInvitation)
        .options(joinedload(RFQInvitation.rfq))
        .filter(RFQInvitation.rfq_id == rfq_id, RFQInvitation.supplier_company_id == user.company_id)
        .first()
    )
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ nhà cung cấp được mời mới được phép gửi báo giá cho RFQ này.",
        )

    rfq = inv.rfq
    if rfq.status in ("pending_approval", "approved", "po_issued", "closed"):
        raise HTTPException(status_code=400, detail="RFQ đã đóng nhận báo giá hoặc đang trong giai đoạn phê duyệt.")

    deadline = rfq.quote_deadline
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > deadline:
        raise HTTPException(status_code=400, detail="Đã quá thời hạn nhận báo giá của RFQ này.")

    total_price = round(payload.unit_price * payload.quantity, 2)

    existing_quote = (
        db.query(Quote)
        .filter(Quote.rfq_id == rfq.id, Quote.supplier_company_id == user.company_id)
        .first()
    )

    if existing_quote:
        existing_quote.unit_price = payload.unit_price
        existing_quote.quantity = payload.quantity
        existing_quote.total_price = total_price
        existing_quote.delivery_days = payload.delivery_days
        existing_quote.payment_terms = payload.payment_terms.strip()
        existing_quote.valid_until = payload.valid_until
        existing_quote.notes = payload.notes.strip() if payload.notes else None
        existing_quote.submitted_by_id = user.id
        quote = existing_quote
        action_msg = f"Cập nhật báo giá {quote.quote_code}"
    else:
        quote = Quote(
            quote_code=_next_quote_code(db),
            rfq_id=rfq.id,
            supplier_company_id=user.company_id,
            submitted_by_id=user.id,
            unit_price=payload.unit_price,
            quantity=payload.quantity,
            total_price=total_price,
            delivery_days=payload.delivery_days,
            payment_terms=payload.payment_terms.strip(),
            valid_until=payload.valid_until,
            notes=payload.notes.strip() if payload.notes else None,
            status="submitted",
        )
        db.add(quote)
        db.flush()
        action_msg = f"Gửi báo giá mới {quote.quote_code}"

    inv.status = "quoted"

    # Link any uploaded files belonging strictly to this supplier company
    if payload.attachment_ids:
        files = (
            db.query(FileAttachment)
            .filter(
                FileAttachment.id.in_(payload.attachment_ids),
                FileAttachment.owner_company_id == user.company_id,
                FileAttachment.entity_type == "quote_attachment",
            )
            .all()
        )
        for f in files:
            f.entity_id = quote.id

    log_audit(
        db,
        action="submit_quote",
        actor=user,
        entity_type="quote",
        entity_id=quote.id,
        details=f"{action_msg} cho {rfq.rfq_code}: đơn giá {quote.unit_price:,.0f} VNĐ x {quote.quantity} = {quote.total_price:,.0f} VNĐ, giao {quote.delivery_days} ngày.",
        request=request,
    )
    db.commit()

    return {
        "id": quote.id,
        "quote_code": quote.quote_code,
        "total_price": quote.total_price,
        "status": quote.status,
        "message": f"{action_msg} thành công. Báo giá được bảo mật riêng với Buyer.",
    }


@router.get("/quotes")
def list_supplier_quotes(user: User = Depends(require_supplier), db: Session = Depends(get_db)):
    """Strictly returns ONLY this Supplier's own quote history."""
    quotes = (
        db.query(Quote)
        .options(joinedload(Quote.rfq).joinedload(RFQ.buyer_company))
        .filter(Quote.supplier_company_id == user.company_id)
        .order_by(Quote.created_at.desc())
        .all()
    )
    result = []
    for q in quotes:
        atts = (
            db.query(FileAttachment)
            .filter(FileAttachment.entity_type == "quote_attachment", FileAttachment.entity_id == q.id)
            .all()
        )
        result.append(
            {
                "id": q.id,
                "quote_code": q.quote_code,
                "rfq_id": q.rfq_id,
                "rfq_code": q.rfq.rfq_code if q.rfq else None,
                "rfq_title": q.rfq.title if q.rfq else None,
                "item_name": q.rfq.item_name if q.rfq else None,
                "unit": q.rfq.unit if q.rfq else None,
                "buyer_company_name": q.rfq.buyer_company.name if q.rfq and q.rfq.buyer_company else None,
                "unit_price": q.unit_price,
                "quantity": q.quantity,
                "total_price": q.total_price,
                "delivery_days": q.delivery_days,
                "payment_terms": q.payment_terms,
                "valid_until": q.valid_until,
                "notes": q.notes,
                "status": q.status,
                "attachments": [FileAttachmentOut.model_validate(a).model_dump() for a in atts],
                "created_at": q.created_at,
                "updated_at": q.updated_at,
            }
        )
    return result


@router.get("/pos")
def list_supplier_pos(user: User = Depends(require_supplier), db: Session = Depends(get_db)):
    """Strictly returns ONLY POs issued to this Supplier."""
    pos = (
        db.query(PurchaseOrder)
        .options(
            joinedload(PurchaseOrder.buyer_company),
            joinedload(PurchaseOrder.supplier_company),
            joinedload(PurchaseOrder.rfq),
            joinedload(PurchaseOrder.quote),
            joinedload(PurchaseOrder.issued_by),
        )
        .filter(PurchaseOrder.supplier_company_id == user.company_id)
        .order_by(PurchaseOrder.issued_at.desc())
        .all()
    )
    return [
        {
            "id": po.id,
            "po_code": po.po_code,
            "rfq_id": po.rfq_id,
            "rfq_code": po.rfq.rfq_code if po.rfq else None,
            "quote_code": po.quote.quote_code if po.quote else None,
            "buyer_company_name": po.buyer_company.name if po.buyer_company else None,
            "buyer_tax_code": po.buyer_company.tax_code if po.buyer_company else None,
            "buyer_address": po.buyer_company.address if po.buyer_company else None,
            "buyer_contact": po.buyer_company.contact_name if po.buyer_company else None,
            "buyer_phone": po.buyer_company.phone if po.buyer_company else None,
            "supplier_company_name": po.supplier_company.name if po.supplier_company else None,
            "supplier_tax_code": po.supplier_company.tax_code if po.supplier_company else None,
            "supplier_address": po.supplier_company.address if po.supplier_company else None,
            "issued_by_name": po.issued_by.full_name if po.issued_by else None,
            "item_name": po.item_name,
            "specifications": po.specifications,
            "quantity": po.quantity,
            "unit": po.unit,
            "unit_price": po.unit_price,
            "total_amount": po.total_amount,
            "delivery_location": po.delivery_location,
            "delivery_days": po.delivery_days,
            "payment_terms": po.payment_terms,
            "notes": po.notes,
            "status": po.status,
            "is_demo": po.is_demo,
            "issued_at": po.issued_at,
            "updated_at": po.updated_at,
        }
        for po in pos
    ]


@router.patch("/pos/{po_id}/status")
def update_supplier_po_status(
    po_id: int,
    payload: POStatusUpdateRequest,
    request: Request,
    user: User = Depends(require_supplier),
    db: Session = Depends(get_db),
):
    po = (
        db.query(PurchaseOrder)
        .filter(PurchaseOrder.id == po_id, PurchaseOrder.supplier_company_id == user.company_id)
        .first()
    )
    if not po:
        raise HTTPException(status_code=404, detail="Không tìm thấy PO gửi cho nhà cung cấp của bạn.")

    allowed_transitions = {
        "issued": ["confirmed"],
        "confirmed": ["in_delivery"],
        "in_delivery": ["delivered"],
    }
    allowed = allowed_transitions.get(po.status, [])
    if payload.status not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Không thể chuyển trạng thái PO từ '{po.status}' sang '{payload.status}'.",
        )

    po.status = payload.status
    po_status_vi = {
        "confirmed": "NCC đã xác nhận",
        "in_delivery": "Đang giao hàng",
        "delivered": "Đã giao hàng",
    }
    log_audit(
        db,
        action="update_po_status",
        actor=user,
        entity_type="purchase_order",
        entity_id=po.id,
        details=f"NCC cập nhật trạng thái PO {po.po_code} sang '{po_status_vi.get(po.status, po.status)}'.",
        request=request,
    )
    db.commit()
    return {"message": f"Đã cập nhật trạng thái đơn hàng {po.po_code}.", "status": po.status}
