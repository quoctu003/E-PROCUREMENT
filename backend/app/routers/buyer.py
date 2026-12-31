import json
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.ai_evaluator import analyze_rfq_quotes, get_supplier_history_metrics
from app.audit import log_audit
from app.database import get_db
from app.models import (
    ApprovalRequest,
    Company,
    FileAttachment,
    PurchaseOrder,
    PurchaseRequisition,
    Quote,
    RFQ,
    RFQInvitation,
    SupplierEvaluation,
    User,
)
from app.schemas import (
    ApprovalDecisionRequest,
    ApprovalSubmitRequest,
    BuyerTeamUserCreateRequest,
    CompanyOut,
    FileAttachmentOut,
    POCreateRequest,
    POStatusUpdateRequest,
    PRCreateRequest,
    RFQCreateRequest,
    RFQInviteRequest,
    SupplierEvaluationCreateRequest,
    UserOut,
)
from app.security import hash_password, require_buyer, require_buyer_approver

router = APIRouter(prefix="/api/buyer", tags=["Buyer"])


def _next_code(db: Session, model, code_field: str, prefix: str) -> str:
    year = datetime.now(timezone.utc).year
    count = db.query(model).count() + 1
    while True:
        code = f"{prefix}-{year}-{count:04d}"
        exists = db.query(model).filter(getattr(model, code_field) == code).first()
        if not exists:
            return code
        count += 1


def _get_buyer_rfq_or_404(db: Session, rfq_id: int, buyer_company_id: int) -> RFQ:
    """Enforces strict multi-tenant isolation: Buyer can ONLY access RFQs of their own company."""
    rfq = (
        db.query(RFQ)
        .options(
            joinedload(RFQ.pr),
            joinedload(RFQ.created_by),
            joinedload(RFQ.invitations).joinedload(RFQInvitation.supplier_company),
            joinedload(RFQ.quotes).joinedload(Quote.supplier_company),
            joinedload(RFQ.approvals).joinedload(ApprovalRequest.requested_by),
            joinedload(RFQ.approvals).joinedload(ApprovalRequest.reviewed_by),
        )
        .filter(RFQ.id == rfq_id, RFQ.buyer_company_id == buyer_company_id)
        .first()
    )
    if not rfq:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy RFQ hoặc bạn không có quyền truy cập RFQ của doanh nghiệp khác.",
        )
    return rfq


def _serialize_quote_for_buyer(db: Session, q: Quote) -> dict:
    attachments = (
        db.query(FileAttachment)
        .filter(FileAttachment.entity_type == "quote_attachment", FileAttachment.entity_id == q.id)
        .all()
    )
    hist = get_supplier_history_metrics(db, q.supplier_company)
    return {
        "id": q.id,
        "quote_code": q.quote_code,
        "rfq_id": q.rfq_id,
        "supplier_company_id": q.supplier_company_id,
        "supplier_name": q.supplier_company.name,
        "supplier_tax_code": q.supplier_company.tax_code,
        "supplier_category": q.supplier_company.category,
        "supplier_rating": hist["rating"],
        "supplier_on_time_rate": hist["on_time_rate"],
        "supplier_completed_orders": hist["completed_orders"],
        "unit_price": q.unit_price,
        "quantity": q.quantity,
        "total_price": q.total_price,
        "delivery_days": q.delivery_days,
        "payment_terms": q.payment_terms,
        "valid_until": q.valid_until,
        "notes": q.notes,
        "status": q.status,
        "is_demo": q.is_demo,
        "attachments": [FileAttachmentOut.model_validate(a).model_dump() for a in attachments],
        "created_at": q.created_at,
        "updated_at": q.updated_at,
    }


def _serialize_po(po: PurchaseOrder) -> dict:
    return {
        "id": po.id,
        "po_code": po.po_code,
        "rfq_id": po.rfq_id,
        "rfq_code": po.rfq.rfq_code if po.rfq else None,
        "quote_id": po.quote_id,
        "quote_code": po.quote.quote_code if po.quote else None,
        "approval_id": po.approval_id,
        "buyer_company_id": po.buyer_company_id,
        "buyer_company_name": po.buyer_company.name if po.buyer_company else None,
        "buyer_tax_code": po.buyer_company.tax_code if po.buyer_company else None,
        "supplier_company_id": po.supplier_company_id,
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


# -------------------- Dashboard & Reports (Sections 3D & 3G) --------------------

@router.get("/dashboard")
def buyer_dashboard(user: User = Depends(require_buyer), db: Session = Depends(get_db)):
    cid = user.company_id
    rfqs = db.query(RFQ).options(joinedload(RFQ.invitations), joinedload(RFQ.quotes)).filter(RFQ.buyer_company_id == cid).all()
    pos = db.query(PurchaseOrder).options(joinedload(PurchaseOrder.supplier_company)).filter(PurchaseOrder.buyer_company_id == cid).all()
    prs = db.query(PurchaseRequisition).filter(PurchaseRequisition.buyer_company_id == cid).all()
    pending_approvals = (
        db.query(ApprovalRequest)
        .filter(ApprovalRequest.buyer_company_id == cid, ApprovalRequest.status == "pending")
        .count()
    )

    total_invitations = sum(len(r.invitations) for r in rfqs)
    total_quotes = sum(len(r.quotes) for r in rfqs)
    response_rate = round((total_quotes / total_invitations) * 100.0, 1) if total_invitations > 0 else 0.0
    total_purchase_value = sum(p.total_amount for p in pos)

    # Processing time: average hours from RFQ created_at to PO issued_at (only real generated POs)
    proc_hours_list: List[float] = []
    rfq_map = {r.id: r for r in rfqs}
    for p in pos:
        r = rfq_map.get(p.rfq_id)
        if r and r.created_at and p.issued_at:
            t1 = r.created_at.replace(tzinfo=timezone.utc) if r.created_at.tzinfo is None else r.created_at
            t2 = p.issued_at.replace(tzinfo=timezone.utc) if p.issued_at.tzinfo is None else p.issued_at
            diff_h = max(0.01, (t2 - t1).total_seconds() / 3600.0)
            proc_hours_list.append(diff_h)
    avg_processing_hours = round(sum(proc_hours_list) / len(proc_hours_list), 2) if proc_hours_list else None

    rfq_status_labels = {
        "open": "Đang mở nhận báo giá",
        "evaluating": "Đang đánh giá",
        "pending_approval": "Chờ phê duyệt",
        "approved": "Đã phê duyệt",
        "po_issued": "Đã phát hành PO",
        "closed": "Đã đóng",
    }
    rfq_by_status = [
        {"status": k, "label": label, "count": sum(1 for r in rfqs if r.status == k)}
        for k, label in rfq_status_labels.items()
    ]

    po_status_labels = {
        "issued": "Đã phát hành",
        "confirmed": "NCC đã xác nhận",
        "in_delivery": "Đang giao hàng",
        "delivered": "Đã giao hàng",
        "completed": "Hoàn thành",
    }
    po_by_status = [
        {"status": k, "label": label, "count": sum(1 for p in pos if p.status == k)}
        for k, label in po_status_labels.items()
    ]

    rfq_response_chart = [
        {
            "rfq_code": r.rfq_code,
            "title": r.title[:28] + ("..." if len(r.title) > 28 else ""),
            "invited": len(r.invitations),
            "quoted": len(r.quotes),
        }
        for r in rfqs[-8:]
    ]

    spend_by_supplier_map: dict[str, float] = {}
    for p in pos:
        sname = p.supplier_company.name if p.supplier_company else f"NCC #{p.supplier_company_id}"
        spend_by_supplier_map[sname] = spend_by_supplier_map.get(sname, 0.0) + p.total_amount
    spend_by_supplier = [{"supplier_name": k, "total_amount": v} for k, v in spend_by_supplier_map.items()]

    has_demo = any(r.is_demo for r in rfqs) or any(p.is_demo for p in pos)

    return {
        "kpis": {
            "total_prs": len(prs),
            "total_rfqs": len(rfqs),
            "total_invitations": total_invitations,
            "total_quotes_received": total_quotes,
            "supplier_response_rate": response_rate,
            "pending_approvals": pending_approvals,
            "total_pos": len(pos),
            "total_purchase_value": total_purchase_value,
            "avg_processing_hours": avg_processing_hours,
        },
        "charts": {
            "rfq_by_status": rfq_by_status,
            "po_by_status": po_by_status,
            "rfq_response_chart": rfq_response_chart,
            "spend_by_supplier": spend_by_supplier,
        },
        "data_source_notice": "Số liệu được tổng hợp trực tiếp từ dữ liệu phát sinh trong hệ thống của doanh nghiệp bạn (không tự tạo số liệu giả)."
        + (" Bao gồm dữ liệu gắn nhãn Demo." if has_demo else ""),
        "has_demo_data": has_demo,
    }


# -------------------- Suppliers Directory & Evaluation --------------------

@router.get("/suppliers")
def list_verified_suppliers(
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    q = db.query(Company).filter(Company.company_type == "supplier", Company.status == "approved")
    if category and category != "all":
        q = q.filter(Company.category == category)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Company.name.ilike(like),
                Company.products_services.ilike(like),
                Company.category.ilike(like),
                Company.tax_code.ilike(like),
            )
        )

    suppliers = q.order_by(Company.name.asc()).all()
    out = []
    for s in suppliers:
        hist = get_supplier_history_metrics(db, s)
        certs = (
            db.query(FileAttachment)
            .filter(FileAttachment.entity_type == "supplier_certification", FileAttachment.entity_id == s.id)
            .all()
        )
        my_po_count = (
            db.query(PurchaseOrder)
            .filter(PurchaseOrder.buyer_company_id == user.company_id, PurchaseOrder.supplier_company_id == s.id)
            .count()
        )
        my_evals = (
            db.query(SupplierEvaluation)
            .filter(SupplierEvaluation.buyer_company_id == user.company_id, SupplierEvaluation.supplier_company_id == s.id)
            .order_by(SupplierEvaluation.created_at.desc())
            .all()
        )
        out.append(
            {
                **CompanyOut.model_validate(s).model_dump(),
                "metrics": hist,
                "my_po_count": my_po_count,
                "certifications": [FileAttachmentOut.model_validate(f).model_dump() for f in certs],
                "evaluations": [
                    {
                        "id": e.id,
                        "po_id": e.po_id,
                        "quality_score": e.quality_score,
                        "delivery_score": e.delivery_score,
                        "service_score": e.service_score,
                        "overall_score": e.overall_score,
                        "on_time_delivery": e.on_time_delivery,
                        "comment": e.comment,
                        "created_at": e.created_at,
                    }
                    for e in my_evals
                ],
            }
        )
    return out


@router.post("/evaluations", status_code=status.HTTP_201_CREATED)
def create_supplier_evaluation(
    payload: SupplierEvaluationCreateRequest,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    sup = (
        db.query(Company)
        .filter(Company.id == payload.supplier_company_id, Company.company_type == "supplier", Company.status == "approved")
        .first()
    )
    if not sup:
        raise HTTPException(status_code=404, detail="Không tìm thấy nhà cung cấp hợp lệ.")

    overall = round((payload.quality_score + payload.delivery_score + payload.service_score) / 3.0, 2)
    ev = SupplierEvaluation(
        po_id=payload.po_id,
        buyer_company_id=user.company_id,
        supplier_company_id=sup.id,
        evaluator_id=user.id,
        quality_score=payload.quality_score,
        delivery_score=payload.delivery_score,
        service_score=payload.service_score,
        overall_score=overall,
        on_time_delivery=payload.on_time_delivery,
        comment=payload.comment,
    )
    db.add(ev)
    db.flush()
    log_audit(
        db,
        action="evaluate_supplier",
        actor=user,
        entity_type="supplier_evaluation",
        entity_id=ev.id,
        details=f"Đánh giá NCC '{sup.name}': {overall}/5 sao (Giao đúng hạn: {'Có' if payload.on_time_delivery else 'Không'}).",
        request=request,
    )
    db.commit()
    return {"message": "Đã lưu đánh giá nhà cung cấp.", "id": ev.id, "overall_score": overall}


# -------------------- Purchase Requisitions (PR) --------------------

@router.get("/prs")
def list_prs(user: User = Depends(require_buyer), db: Session = Depends(get_db)):
    prs = (
        db.query(PurchaseRequisition)
        .options(joinedload(PurchaseRequisition.created_by))
        .filter(PurchaseRequisition.buyer_company_id == user.company_id)
        .order_by(PurchaseRequisition.created_at.desc())
        .all()
    )
    return [
        {
            "id": p.id,
            "pr_code": p.pr_code,
            "title": p.title,
            "category": p.category,
            "item_name": p.item_name,
            "specifications": p.specifications,
            "quantity": p.quantity,
            "unit": p.unit,
            "delivery_location": p.delivery_location,
            "required_delivery_date": p.required_delivery_date,
            "target_budget": p.target_budget,
            "conditions": p.conditions,
            "status": p.status,
            "is_demo": p.is_demo,
            "created_by_name": p.created_by.full_name if p.created_by else None,
            "created_at": p.created_at,
        }
        for p in prs
    ]


@router.post("/prs", status_code=status.HTTP_201_CREATED)
def create_pr(
    payload: PRCreateRequest,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    pr = PurchaseRequisition(
        pr_code=_next_code(db, PurchaseRequisition, "pr_code", "PR"),
        buyer_company_id=user.company_id,
        created_by_id=user.id,
        title=payload.title.strip(),
        category=payload.category.strip(),
        item_name=payload.item_name.strip(),
        specifications=payload.specifications.strip(),
        quantity=payload.quantity,
        unit=payload.unit.strip(),
        delivery_location=payload.delivery_location.strip(),
        required_delivery_date=payload.required_delivery_date,
        target_budget=payload.target_budget,
        conditions=payload.conditions.strip() if payload.conditions else None,
        status="draft",
    )
    db.add(pr)
    db.flush()

    log_audit(
        db,
        action="create_pr",
        actor=user,
        entity_type="purchase_requisition",
        entity_id=pr.id,
        details=f"Tạo Yêu cầu mua hàng {pr.pr_code}: {pr.quantity} {pr.unit} {pr.item_name}.",
        request=request,
    )
    db.commit()
    return {"id": pr.id, "pr_code": pr.pr_code, "message": f"Đã tạo Yêu cầu mua hàng {pr.pr_code}."}


# -------------------- RFQs & Invitations --------------------

@router.get("/rfqs")
def list_buyer_rfqs(user: User = Depends(require_buyer), db: Session = Depends(get_db)):
    rfqs = (
        db.query(RFQ)
        .options(joinedload(RFQ.invitations), joinedload(RFQ.quotes), joinedload(RFQ.approvals))
        .filter(RFQ.buyer_company_id == user.company_id)
        .order_by(RFQ.created_at.desc())
        .all()
    )
    result = []
    for r in rfqs:
        po = db.query(PurchaseOrder).filter(PurchaseOrder.rfq_id == r.id).first()
        latest_approval = r.approvals[-1] if r.approvals else None
        result.append(
            {
                "id": r.id,
                "rfq_code": r.rfq_code,
                "pr_id": r.pr_id,
                "title": r.title,
                "category": r.category,
                "item_name": r.item_name,
                "quantity": r.quantity,
                "unit": r.unit,
                "delivery_location": r.delivery_location,
                "quote_deadline": r.quote_deadline,
                "target_budget": r.target_budget,
                "is_private": r.is_private,
                "status": r.status,
                "invited_count": len(r.invitations),
                "quote_count": len(r.quotes),
                "latest_approval_status": latest_approval.status if latest_approval else None,
                "po_code": po.po_code if po else None,
                "po_id": po.id if po else None,
                "is_demo": r.is_demo,
                "created_at": r.created_at,
            }
        )
    return result


@router.post("/rfqs", status_code=status.HTTP_201_CREATED)
def create_rfq(
    payload: RFQCreateRequest,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    pr = None
    if payload.pr_id:
        pr = (
            db.query(PurchaseRequisition)
            .filter(PurchaseRequisition.id == payload.pr_id, PurchaseRequisition.buyer_company_id == user.company_id)
            .first()
        )
        if not pr:
            raise HTTPException(status_code=404, detail="Không tìm thấy Yêu cầu mua hàng (PR) của doanh nghiệp.")

    rfq = RFQ(
        rfq_code=_next_code(db, RFQ, "rfq_code", "RFQ"),
        pr_id=pr.id if pr else None,
        buyer_company_id=user.company_id,
        created_by_id=user.id,
        title=payload.title.strip(),
        category=payload.category.strip(),
        item_name=payload.item_name.strip(),
        specifications=payload.specifications.strip(),
        quantity=payload.quantity,
        unit=payload.unit.strip(),
        delivery_location=payload.delivery_location.strip(),
        quote_deadline=payload.quote_deadline,
        conditions=payload.conditions.strip() if payload.conditions else None,
        target_budget=payload.target_budget,
        show_budget_to_suppliers=payload.show_budget_to_suppliers,
        is_supplier_list_public=payload.is_supplier_list_public,
        is_private=True,  # Section 5: RFQ always private to invited suppliers
        status="open",
    )
    db.add(rfq)
    db.flush()

    if pr:
        pr.status = "converted_to_rfq"

    invited_names: List[str] = []
    for sup_id in set(payload.supplier_company_ids):
        sup = (
            db.query(Company)
            .filter(Company.id == sup_id, Company.company_type == "supplier", Company.status == "approved")
            .first()
        )
        if sup:
            db.add(
                RFQInvitation(
                    rfq_id=rfq.id,
                    supplier_company_id=sup.id,
                    invited_by_id=user.id,
                    status="invited",
                )
            )
            invited_names.append(sup.name)

    log_audit(
        db,
        action="create_rfq",
        actor=user,
        entity_type="rfq",
        entity_id=rfq.id,
        details=f"Phát hành RFQ riêng tư {rfq.rfq_code} ({rfq.quantity} {rfq.unit} {rfq.item_name})"
        + (f", đã mời {len(invited_names)} NCC: {', '.join(invited_names)}" if invited_names else "."),
        request=request,
    )
    db.commit()
    return {"id": rfq.id, "rfq_code": rfq.rfq_code, "invited_count": len(invited_names), "message": f"Đã phát hành {rfq.rfq_code} thành công."}


@router.get("/rfqs/{rfq_id}")
def get_buyer_rfq_detail(rfq_id: int, user: User = Depends(require_buyer), db: Session = Depends(get_db)):
    rfq = _get_buyer_rfq_or_404(db, rfq_id, user.company_id)
    po = (
        db.query(PurchaseOrder)
        .options(
            joinedload(PurchaseOrder.buyer_company),
            joinedload(PurchaseOrder.supplier_company),
            joinedload(PurchaseOrder.rfq),
            joinedload(PurchaseOrder.quote),
            joinedload(PurchaseOrder.issued_by),
        )
        .filter(PurchaseOrder.rfq_id == rfq.id)
        .first()
    )

    ai_analysis = None
    if rfq.ai_analysis_json:
        try:
            ai_analysis = json.loads(rfq.ai_analysis_json)
        except Exception:
            ai_analysis = None

    rfq_attachments = (
        db.query(FileAttachment)
        .filter(FileAttachment.entity_type == "rfq_attachment", FileAttachment.entity_id == rfq.id)
        .order_by(FileAttachment.created_at.desc())
        .all()
    )

    return {
        "id": rfq.id,
        "rfq_code": rfq.rfq_code,
        "pr_id": rfq.pr_id,
        "pr_code": rfq.pr.pr_code if rfq.pr else None,
        "title": rfq.title,
        "category": rfq.category,
        "item_name": rfq.item_name,
        "specifications": rfq.specifications,
        "quantity": rfq.quantity,
        "unit": rfq.unit,
        "delivery_location": rfq.delivery_location,
        "quote_deadline": rfq.quote_deadline,
        "conditions": rfq.conditions,
        "target_budget": rfq.target_budget,
        "show_budget_to_suppliers": rfq.show_budget_to_suppliers,
        "is_supplier_list_public": rfq.is_supplier_list_public,
        "is_private": rfq.is_private,
        "status": rfq.status,
        "is_demo": rfq.is_demo,
        "created_by_name": rfq.created_by.full_name if rfq.created_by else None,
        "created_at": rfq.created_at,
        "attachments": [FileAttachmentOut.model_validate(a).model_dump() for a in rfq_attachments],
        "invitations": [
            {
                "id": inv.id,
                "supplier_company_id": inv.supplier_company_id,
                "supplier_name": inv.supplier_company.name,
                "supplier_category": inv.supplier_company.category,
                "supplier_email": inv.supplier_company.email,
                "status": inv.status,
                "invited_at": inv.invited_at,
            }
            for inv in rfq.invitations
        ],
        "quotes": [_serialize_quote_for_buyer(db, q) for q in rfq.quotes],
        "ai_analysis": ai_analysis,
        "ai_analyzed_at": rfq.ai_analyzed_at,
        "approvals": [
            {
                "id": a.id,
                "quote_id": a.quote_id,
                "quote_code": a.quote.quote_code if a.quote else None,
                "supplier_name": a.quote.supplier_company.name if a.quote and a.quote.supplier_company else None,
                "total_price": a.quote.total_price if a.quote else None,
                "request_note": a.request_note,
                "ai_summary_ref": a.ai_summary_ref,
                "status": a.status,
                "requested_by_name": a.requested_by.full_name if a.requested_by else None,
                "reviewed_by_name": a.reviewed_by.full_name if a.reviewed_by else None,
                "review_note": a.review_note,
                "requested_at": a.requested_at,
                "reviewed_at": a.reviewed_at,
            }
            for a in sorted(rfq.approvals, key=lambda x: x.requested_at, reverse=True)
        ],
        "purchase_order": _serialize_po(po) if po else None,
    }


@router.post("/rfqs/{rfq_id}/invite")
def invite_suppliers_to_rfq(
    rfq_id: int,
    payload: RFQInviteRequest,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    rfq = _get_buyer_rfq_or_404(db, rfq_id, user.company_id)
    if rfq.status in ("approved", "po_issued", "closed"):
        raise HTTPException(status_code=400, detail="Không thể mời thêm nhà cung cấp cho RFQ đã duyệt hoặc đã phát hành PO.")

    existing_ids = {inv.supplier_company_id for inv in rfq.invitations}
    newly_invited: List[str] = []

    for sup_id in set(payload.supplier_company_ids):
        if sup_id in existing_ids:
            continue
        sup = (
            db.query(Company)
            .filter(Company.id == sup_id, Company.company_type == "supplier", Company.status == "approved")
            .first()
        )
        if not sup:
            raise HTTPException(status_code=400, detail=f"Nhà cung cấp ID={sup_id} chưa được xác minh hoặc không tồn tại.")
        db.add(
            RFQInvitation(
                rfq_id=rfq.id,
                supplier_company_id=sup.id,
                invited_by_id=user.id,
                status="invited",
            )
        )
        newly_invited.append(sup.name)

    if newly_invited:
        log_audit(
            db,
            action="invite_supplier",
            actor=user,
            entity_type="rfq",
            entity_id=rfq.id,
            details=f"Mời {len(newly_invited)} NCC tham gia {rfq.rfq_code}: {', '.join(newly_invited)}.",
            request=request,
        )
        db.commit()

    return {"message": f"Đã mời thêm {len(newly_invited)} nhà cung cấp.", "invited": newly_invited}


# -------------------- AI Quote Analysis (Sections 3D & 5) --------------------

@router.post("/rfqs/{rfq_id}/ai-analyze")
def run_ai_evaluation(
    rfq_id: int,
    request: Request,
    profile: str = Query(default="balanced"),
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    rfq = _get_buyer_rfq_or_404(db, rfq_id, user.company_id)
    if not rfq.quotes:
        raise HTTPException(status_code=400, detail="RFQ chưa nhận được báo giá nào để AI phân tích.")

    analysis = analyze_rfq_quotes(db, rfq, rfq.quotes, profile=profile)
    rfq.ai_analysis_json = json.dumps(analysis, ensure_ascii=False)
    rfq.ai_analyzed_at = datetime.now(timezone.utc)

    if rfq.status == "open":
        rfq.status = "evaluating"
    for q in rfq.quotes:
        if q.status == "submitted":
            q.status = "under_review"

    log_audit(
        db,
        action="run_ai_analysis",
        actor=user,
        entity_type="rfq",
        entity_id=rfq.id,
        details=f"Chạy AI Mô phỏng phân tích {len(rfq.quotes)} báo giá cho {rfq.rfq_code}. Đề xuất tham khảo: {analysis.get('recommended_supplier_name')}.",
        request=request,
    )
    db.commit()
    return analysis


# -------------------- Approval Workflow (Sections 3D & 4) --------------------

@router.post("/rfqs/{rfq_id}/approvals", status_code=status.HTTP_201_CREATED)
def submit_approval_request(
    rfq_id: int,
    payload: ApprovalSubmitRequest,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    rfq = _get_buyer_rfq_or_404(db, rfq_id, user.company_id)
    if rfq.status in ("approved", "po_issued", "closed"):
        raise HTTPException(status_code=400, detail="RFQ này đã được phê duyệt hoặc đã phát hành PO.")

    existing_pending = (
        db.query(ApprovalRequest)
        .filter(ApprovalRequest.rfq_id == rfq.id, ApprovalRequest.status == "pending")
        .first()
    )
    if existing_pending:
        raise HTTPException(status_code=400, detail="RFQ đang có một yêu cầu phê duyệt ở trạng thái Chờ duyệt.")

    quote = db.query(Quote).options(joinedload(Quote.supplier_company)).filter(
        Quote.id == payload.quote_id, Quote.rfq_id == rfq.id
    ).first()
    if not quote:
        raise HTTPException(status_code=404, detail="Không tìm thấy báo giá thuộc RFQ này.")

    ai_summary_ref = None
    if payload.include_ai_summary and rfq.ai_analysis_json:
        try:
            ai_data = json.loads(rfq.ai_analysis_json)
            ai_summary_ref = ai_data.get("summary")
        except Exception:
            ai_summary_ref = None

    req = ApprovalRequest(
        rfq_id=rfq.id,
        quote_id=quote.id,
        buyer_company_id=user.company_id,
        requested_by_id=user.id,
        request_note=payload.request_note.strip(),
        ai_summary_ref=ai_summary_ref,
        status="pending",
    )
    db.add(req)
    rfq.status = "pending_approval"
    for q in rfq.quotes:
        if q.status == "submitted":
            q.status = "under_review"
    db.flush()

    log_audit(
        db,
        action="submit_approval",
        actor=user,
        entity_type="approval_request",
        entity_id=req.id,
        details=f"Gửi yêu cầu phê duyệt chọn NCC '{quote.supplier_company.name}' ({quote.quote_code}, {quote.total_price:,.0f} VNĐ) cho {rfq.rfq_code}.",
        request=request,
    )
    db.commit()
    return {"id": req.id, "status": req.status, "message": "Đã gửi yêu cầu phê duyệt. Chờ người có thẩm quyền xem xét."}


@router.get("/approvals")
def list_buyer_approvals(
    status: Optional[str] = Query(default=None),
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    q = (
        db.query(ApprovalRequest)
        .options(
            joinedload(ApprovalRequest.rfq),
            joinedload(ApprovalRequest.quote).joinedload(Quote.supplier_company),
            joinedload(ApprovalRequest.requested_by),
            joinedload(ApprovalRequest.reviewed_by),
        )
        .filter(ApprovalRequest.buyer_company_id == user.company_id)
    )
    if status and status != "all":
        q = q.filter(ApprovalRequest.status == status)
    items = q.order_by(ApprovalRequest.requested_at.desc()).all()

    return [
        {
            "id": a.id,
            "rfq_id": a.rfq_id,
            "rfq_code": a.rfq.rfq_code if a.rfq else None,
            "rfq_title": a.rfq.title if a.rfq else None,
            "rfq_status": a.rfq.status if a.rfq else None,
            "quote_id": a.quote_id,
            "quote_code": a.quote.quote_code if a.quote else None,
            "supplier_name": a.quote.supplier_company.name if a.quote and a.quote.supplier_company else None,
            "unit_price": a.quote.unit_price if a.quote else None,
            "quantity": a.quote.quantity if a.quote else None,
            "total_price": a.quote.total_price if a.quote else None,
            "delivery_days": a.quote.delivery_days if a.quote else None,
            "payment_terms": a.quote.payment_terms if a.quote else None,
            "request_note": a.request_note,
            "ai_summary_ref": a.ai_summary_ref,
            "status": a.status,
            "requested_by_name": a.requested_by.full_name if a.requested_by else None,
            "reviewed_by_name": a.reviewed_by.full_name if a.reviewed_by else None,
            "review_note": a.review_note,
            "requested_at": a.requested_at,
            "reviewed_at": a.reviewed_at,
        }
        for a in items
    ]


@router.post("/approvals/{approval_id}/approve")
def approve_quote_request(
    approval_id: int,
    payload: ApprovalDecisionRequest,
    request: Request,
    approver: User = Depends(require_buyer_approver),
    db: Session = Depends(get_db),
):
    """Strictly enforced: ONLY buyer_permission == 'approver' can approve selected supplier."""
    req = (
        db.query(ApprovalRequest)
        .options(
            joinedload(ApprovalRequest.rfq).joinedload(RFQ.quotes),
            joinedload(ApprovalRequest.quote).joinedload(Quote.supplier_company),
        )
        .filter(ApprovalRequest.id == approval_id, ApprovalRequest.buyer_company_id == approver.company_id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu phê duyệt thuộc doanh nghiệp.")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail="Yêu cầu phê duyệt này đã được xử lý trước đó.")

    req.status = "approved"
    req.reviewed_by_id = approver.id
    req.review_note = (payload.review_note or "").strip() or "Phê duyệt chọn nhà cung cấp theo đề xuất."
    req.reviewed_at = datetime.now(timezone.utc)

    rfq = req.rfq
    rfq.status = "approved"

    for q in rfq.quotes:
        if q.id == req.quote_id:
            q.status = "selected"
        else:
            q.status = "not_selected"

    log_audit(
        db,
        action="approve_quote",
        actor=approver,
        entity_type="approval_request",
        entity_id=req.id,
        details=f"Người có thẩm quyền phê duyệt chọn NCC '{req.quote.supplier_company.name}' ({req.quote.quote_code}) cho {rfq.rfq_code}.",
        request=request,
    )
    db.commit()
    return {"message": f"Đã phê duyệt nhà cung cấp '{req.quote.supplier_company.name}'. Có thể tiến hành tạo PO.", "status": "approved"}


@router.post("/approvals/{approval_id}/reject")
def reject_quote_request(
    approval_id: int,
    payload: ApprovalDecisionRequest,
    request: Request,
    approver: User = Depends(require_buyer_approver),
    db: Session = Depends(get_db),
):
    req = (
        db.query(ApprovalRequest)
        .options(joinedload(ApprovalRequest.rfq), joinedload(ApprovalRequest.quote).joinedload(Quote.supplier_company))
        .filter(ApprovalRequest.id == approval_id, ApprovalRequest.buyer_company_id == approver.company_id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu phê duyệt thuộc doanh nghiệp.")
    if req.status != "pending":
        raise HTTPException(status_code=400, detail="Yêu cầu phê duyệt này đã được xử lý trước đó.")

    note = (payload.review_note or "").strip() or "Cần xem xét lại phương án báo giá khác."
    req.status = "rejected"
    req.reviewed_by_id = approver.id
    req.review_note = note
    req.reviewed_at = datetime.now(timezone.utc)
    req.rfq.status = "evaluating"

    log_audit(
        db,
        action="reject_approval",
        actor=approver,
        entity_type="approval_request",
        entity_id=req.id,
        details=f"Từ chối đề xuất chọn NCC '{req.quote.supplier_company.name}' cho {req.rfq.rfq_code}. Lý do: {note}",
        request=request,
    )
    db.commit()
    return {"message": "Đã từ chối yêu cầu phê duyệt.", "status": "rejected"}


# -------------------- Purchase Orders (PO) --------------------

@router.get("/pos")
def list_buyer_pos(user: User = Depends(require_buyer), db: Session = Depends(get_db)):
    pos = (
        db.query(PurchaseOrder)
        .options(
            joinedload(PurchaseOrder.buyer_company),
            joinedload(PurchaseOrder.supplier_company),
            joinedload(PurchaseOrder.rfq),
            joinedload(PurchaseOrder.quote),
            joinedload(PurchaseOrder.issued_by),
        )
        .filter(PurchaseOrder.buyer_company_id == user.company_id)
        .order_by(PurchaseOrder.issued_at.desc())
        .all()
    )
    return [_serialize_po(p) for p in pos]


@router.post("/pos", status_code=status.HTTP_201_CREATED)
def issue_purchase_order(
    payload: POCreateRequest,
    request: Request,
    approver: User = Depends(require_buyer_approver),
    db: Session = Depends(get_db),
):
    """Strictly enforced: ONLY authorized approver can issue PO, and ONLY after quote approval."""
    rfq = _get_buyer_rfq_or_404(db, payload.rfq_id, approver.company_id)

    approved_req = (
        db.query(ApprovalRequest)
        .options(joinedload(ApprovalRequest.quote).joinedload(Quote.supplier_company))
        .filter(ApprovalRequest.rfq_id == rfq.id, ApprovalRequest.status == "approved")
        .order_by(ApprovalRequest.reviewed_at.desc())
        .first()
    )
    if not approved_req:
        raise HTTPException(
            status_code=400,
            detail="Không thể tạo PO khi báo giá chưa được người có thẩm quyền phê duyệt.",
        )

    existing_po = db.query(PurchaseOrder).filter(PurchaseOrder.rfq_id == rfq.id).first()
    if existing_po:
        raise HTTPException(status_code=400, detail=f"RFQ này đã phát hành đơn đặt hàng {existing_po.po_code}.")

    quote = approved_req.quote
    po = PurchaseOrder(
        po_code=_next_code(db, PurchaseOrder, "po_code", "PO"),
        rfq_id=rfq.id,
        quote_id=quote.id,
        approval_id=approved_req.id,
        buyer_company_id=approver.company_id,
        supplier_company_id=quote.supplier_company_id,
        issued_by_id=approver.id,
        item_name=rfq.item_name,
        specifications=rfq.specifications,
        quantity=quote.quantity,
        unit=rfq.unit,
        unit_price=quote.unit_price,
        total_amount=quote.total_price,
        delivery_location=(payload.delivery_location or rfq.delivery_location).strip(),
        delivery_days=quote.delivery_days,
        payment_terms=quote.payment_terms,
        notes=(payload.notes or rfq.conditions or "").strip() or None,
        status="issued",
    )
    db.add(po)
    rfq.status = "po_issued"
    db.flush()

    log_audit(
        db,
        action="issue_po",
        actor=approver,
        entity_type="purchase_order",
        entity_id=po.id,
        details=f"Phát hành PO {po.po_code} trị giá {po.total_amount:,.0f} VNĐ gửi tới NCC '{quote.supplier_company.name}' (từ {rfq.rfq_code}).",
        request=request,
    )
    db.commit()

    po_full = (
        db.query(PurchaseOrder)
        .options(
            joinedload(PurchaseOrder.buyer_company),
            joinedload(PurchaseOrder.supplier_company),
            joinedload(PurchaseOrder.rfq),
            joinedload(PurchaseOrder.quote),
            joinedload(PurchaseOrder.issued_by),
        )
        .filter(PurchaseOrder.id == po.id)
        .first()
    )
    return _serialize_po(po_full)


@router.patch("/pos/{po_id}/status")
def update_buyer_po_status(
    po_id: int,
    payload: POStatusUpdateRequest,
    request: Request,
    user: User = Depends(require_buyer),
    db: Session = Depends(get_db),
):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id, PurchaseOrder.buyer_company_id == user.company_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Không tìm thấy PO thuộc doanh nghiệp.")

    if payload.status not in ("completed",):
        raise HTTPException(status_code=400, detail="Buyer chỉ có thể xác nhận nghiệm thu Hoàn thành đơn hàng (completed).")

    po.status = "completed"
    log_audit(
        db,
        action="update_po_status",
        actor=user,
        entity_type="purchase_order",
        entity_id=po.id,
        details=f"Buyer xác nhận nghiệm thu hoàn thành PO {po.po_code}.",
        request=request,
    )
    db.commit()
    return {"message": f"Đã cập nhật PO {po.po_code} sang trạng thái Hoàn thành.", "status": po.status}


# -------------------- Internal Buyer Team (Segregation of Duties) --------------------

@router.get("/team")
def list_buyer_team(user: User = Depends(require_buyer), db: Session = Depends(get_db)):
    members = db.query(User).filter(User.company_id == user.company_id).order_by(User.created_at.asc()).all()
    return [UserOut.model_validate(m).model_dump() for m in members]


@router.post("/team", status_code=status.HTTP_201_CREATED)
def add_buyer_team_member(
    payload: BuyerTeamUserCreateRequest,
    request: Request,
    approver: User = Depends(require_buyer_approver),
    db: Session = Depends(get_db),
):
    email_norm = payload.email.lower().strip()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=400, detail="Email đã tồn tại trong hệ thống.")

    member = User(
        company_id=approver.company_id,
        role="buyer",
        buyer_permission=payload.buyer_permission,
        full_name=payload.full_name.strip(),
        email=email_norm,
        phone=payload.phone.strip(),
        password_hash=hash_password(payload.password),
        status="approved",
    )
    db.add(member)
    db.flush()
    perm_vi = "Người có thẩm quyền phê duyệt" if member.buyer_permission == "approver" else "Chuyên viên mua hàng"
    log_audit(
        db,
        action="create_team_user",
        actor=approver,
        entity_type="user",
        entity_id=member.id,
        details=f"Tạo tài khoản nhân sự Buyer '{member.email}' với quyền '{perm_vi}'.",
        request=request,
    )
    db.commit()
    return UserOut.model_validate(member).model_dump()
