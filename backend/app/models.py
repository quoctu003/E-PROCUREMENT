from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)
    company_type = Column(String(20), nullable=False, index=True)  # 'buyer' | 'supplier'
    name = Column(String(255), nullable=False)
    tax_code = Column(String(50), unique=True, nullable=False, index=True)
    address = Column(String(500), nullable=False)
    contact_name = Column(String(150), nullable=False)
    email = Column(String(255), nullable=False)
    phone = Column(String(50), nullable=False)

    # 'pending' (Chờ xác minh) | 'approved' (Đã xác minh) | 'rejected' (Từ chối) | 'locked' (Tạm khóa)
    status = Column(String(20), nullable=False, default="pending", index=True)
    rejection_reason = Column(Text, nullable=True)
    lock_reason = Column(Text, nullable=True)

    # Supplier-specific profile fields
    category = Column(String(150), nullable=True, index=True)
    products_services = Column(Text, nullable=True)
    capabilities = Column(Text, nullable=True)
    certifications_summary = Column(Text, nullable=True)
    years_in_business = Column(Integer, nullable=True)
    base_rating = Column(Float, nullable=False, default=0.0)
    base_on_time_rate = Column(Float, nullable=False, default=0.0)
    base_completed_orders = Column(Integer, nullable=False, default=0)

    is_demo = Column(Boolean, nullable=False, default=False)
    verified_by_id = Column(Integer, ForeignKey("users.id", use_alter=True, name="fk_company_verified_by"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    users = relationship("User", back_populates="company", foreign_keys="User.company_id")


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=True, index=True)
    role = Column(String(20), nullable=False, index=True)  # 'admin' | 'buyer' | 'supplier'
    # Buyer internal authorization: 'staff' (Chuyên viên mua hàng) | 'approver' (Người có thẩm quyền phê duyệt & phát hành PO)
    buyer_permission = Column(String(20), nullable=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(255), unique=True, nullable=False, index=True)
    phone = Column(String(50), nullable=False, default="")
    password_hash = Column(String(255), nullable=False)
    status = Column(String(20), nullable=False, default="pending", index=True)  # 'pending' | 'approved' | 'rejected' | 'locked'
    is_demo = Column(Boolean, nullable=False, default=False)
    last_login_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    company = relationship("Company", back_populates="users", foreign_keys=[company_id])


class FileAttachment(Base):
    __tablename__ = "file_attachments"

    id = Column(Integer, primary_key=True, index=True)
    owner_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=True, index=True)
    uploaded_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    entity_type = Column(String(50), nullable=False, index=True)  # 'supplier_certification' | 'quote_attachment' | 'rfq_attachment'
    entity_id = Column(Integer, nullable=True, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), nullable=False, unique=True)
    content_type = Column(String(150), nullable=False, default="application/octet-stream")
    file_size = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class PurchaseRequisition(Base):
    __tablename__ = "purchase_requisitions"

    id = Column(Integer, primary_key=True, index=True)
    pr_code = Column(String(40), unique=True, nullable=False, index=True)
    buyer_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(255), nullable=False)
    category = Column(String(150), nullable=False, default="Bao bì & Thùng carton")
    item_name = Column(String(255), nullable=False)
    specifications = Column(Text, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit = Column(String(50), nullable=False, default="cái")
    delivery_location = Column(String(500), nullable=False)
    required_delivery_date = Column(DateTime(timezone=True), nullable=True)
    target_budget = Column(Float, nullable=True)
    conditions = Column(Text, nullable=True)
    status = Column(String(30), nullable=False, default="draft")  # 'draft' | 'converted_to_rfq' | 'cancelled'
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    buyer_company = relationship("Company", foreign_keys=[buyer_company_id])
    created_by = relationship("User", foreign_keys=[created_by_id])


class RFQ(Base):
    __tablename__ = "rfqs"

    id = Column(Integer, primary_key=True, index=True)
    rfq_code = Column(String(40), unique=True, nullable=False, index=True)
    pr_id = Column(Integer, ForeignKey("purchase_requisitions.id", ondelete="SET NULL"), nullable=True)
    buyer_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    created_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    title = Column(String(255), nullable=False)
    category = Column(String(150), nullable=False, default="Bao bì & Thùng carton")
    item_name = Column(String(255), nullable=False)
    specifications = Column(Text, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit = Column(String(50), nullable=False, default="cái")
    delivery_location = Column(String(500), nullable=False)
    quote_deadline = Column(DateTime(timezone=True), nullable=False)
    conditions = Column(Text, nullable=True)

    # Confidentiality flags (Sections 3E & 5)
    target_budget = Column(Float, nullable=True)
    show_budget_to_suppliers = Column(Boolean, nullable=False, default=False)
    is_supplier_list_public = Column(Boolean, nullable=False, default=False)
    is_private = Column(Boolean, nullable=False, default=True)

    # 'open' | 'evaluating' | 'pending_approval' | 'approved' | 'po_issued' | 'closed'
    status = Column(String(30), nullable=False, default="open", index=True)
    ai_analysis_json = Column(Text, nullable=True)
    ai_analyzed_at = Column(DateTime(timezone=True), nullable=True)

    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    pr = relationship("PurchaseRequisition", foreign_keys=[pr_id])
    buyer_company = relationship("Company", foreign_keys=[buyer_company_id])
    created_by = relationship("User", foreign_keys=[created_by_id])
    invitations = relationship("RFQInvitation", back_populates="rfq", cascade="all, delete-orphan")
    quotes = relationship("Quote", back_populates="rfq", cascade="all, delete-orphan")
    approvals = relationship("ApprovalRequest", back_populates="rfq", cascade="all, delete-orphan")


class RFQInvitation(Base):
    __tablename__ = "rfq_invitations"
    __table_args__ = (UniqueConstraint("rfq_id", "supplier_company_id", name="uq_rfq_supplier_invite"),)

    id = Column(Integer, primary_key=True, index=True)
    rfq_id = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    invited_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    status = Column(String(20), nullable=False, default="invited")  # 'invited' | 'viewed' | 'quoted' | 'declined'
    invited_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    rfq = relationship("RFQ", back_populates="invitations")
    supplier_company = relationship("Company", foreign_keys=[supplier_company_id])


class Quote(Base):
    __tablename__ = "quotes"
    __table_args__ = (UniqueConstraint("rfq_id", "supplier_company_id", name="uq_rfq_supplier_quote"),)

    id = Column(Integer, primary_key=True, index=True)
    quote_code = Column(String(40), unique=True, nullable=False, index=True)
    rfq_id = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    submitted_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    unit_price = Column(Float, nullable=False)
    quantity = Column(Integer, nullable=False)
    total_price = Column(Float, nullable=False)
    delivery_days = Column(Integer, nullable=False)
    payment_terms = Column(String(255), nullable=False)
    valid_until = Column(DateTime(timezone=True), nullable=False)
    notes = Column(Text, nullable=True)

    # Exact 4 statuses from Section 3E: 'submitted' (Đã gửi) | 'under_review' (Đang xem xét) | 'selected' (Được chọn) | 'not_selected' (Không được chọn)
    status = Column(String(20), nullable=False, default="submitted", index=True)
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    rfq = relationship("RFQ", back_populates="quotes")
    supplier_company = relationship("Company", foreign_keys=[supplier_company_id])
    submitted_by = relationship("User", foreign_keys=[submitted_by_id])


class ApprovalRequest(Base):
    __tablename__ = "approval_requests"

    id = Column(Integer, primary_key=True, index=True)
    rfq_id = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False, index=True)
    quote_id = Column(Integer, ForeignKey("quotes.id", ondelete="CASCADE"), nullable=False, index=True)
    buyer_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    requested_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    request_note = Column(Text, nullable=False)
    ai_summary_ref = Column(Text, nullable=True)

    # Exact 3 statuses from Section 3D: 'pending' (Chờ duyệt) | 'approved' (Đã duyệt) | 'rejected' (Từ chối)
    status = Column(String(20), nullable=False, default="pending", index=True)
    reviewed_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    review_note = Column(Text, nullable=True)
    requested_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)

    rfq = relationship("RFQ", back_populates="approvals")
    quote = relationship("Quote", foreign_keys=[quote_id])
    requested_by = relationship("User", foreign_keys=[requested_by_id])
    reviewed_by = relationship("User", foreign_keys=[reviewed_by_id])


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_code = Column(String(40), unique=True, nullable=False, index=True)
    rfq_id = Column(Integer, ForeignKey("rfqs.id", ondelete="RESTRICT"), nullable=False, index=True)
    quote_id = Column(Integer, ForeignKey("quotes.id", ondelete="RESTRICT"), nullable=False, index=True)
    approval_id = Column(Integer, ForeignKey("approval_requests.id", ondelete="RESTRICT"), nullable=False)
    buyer_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    issued_by_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    item_name = Column(String(255), nullable=False)
    specifications = Column(Text, nullable=False)
    quantity = Column(Integer, nullable=False)
    unit = Column(String(50), nullable=False)
    unit_price = Column(Float, nullable=False)
    total_amount = Column(Float, nullable=False)
    delivery_location = Column(String(500), nullable=False)
    delivery_days = Column(Integer, nullable=False)
    payment_terms = Column(String(255), nullable=False)
    notes = Column(Text, nullable=True)

    # 'issued' (Đã phát hành) | 'confirmed' (NCC đã xác nhận) | 'in_delivery' (Đang giao hàng) | 'delivered' (Đã giao hàng) | 'completed' (Hoàn thành)
    status = Column(String(30), nullable=False, default="issued", index=True)
    is_demo = Column(Boolean, nullable=False, default=False)
    issued_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow)

    rfq = relationship("RFQ", foreign_keys=[rfq_id])
    quote = relationship("Quote", foreign_keys=[quote_id])
    buyer_company = relationship("Company", foreign_keys=[buyer_company_id])
    supplier_company = relationship("Company", foreign_keys=[supplier_company_id])
    issued_by = relationship("User", foreign_keys=[issued_by_id])


class RFQMessage(Base):
    __tablename__ = "rfq_messages"

    id = Column(Integer, primary_key=True, index=True)
    rfq_id = Column(Integer, ForeignKey("rfqs.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    sender_role = Column(String(20), nullable=False)  # 'buyer' | 'supplier'
    content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    sender_user = relationship("User", foreign_keys=[sender_user_id])
    supplier_company = relationship("Company", foreign_keys=[supplier_company_id])


class SupplierEvaluation(Base):
    __tablename__ = "supplier_evaluations"

    id = Column(Integer, primary_key=True, index=True)
    po_id = Column(Integer, ForeignKey("purchase_orders.id", ondelete="SET NULL"), nullable=True)
    buyer_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    supplier_company_id = Column(Integer, ForeignKey("companies.id", ondelete="CASCADE"), nullable=False, index=True)
    evaluator_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    quality_score = Column(Integer, nullable=False)
    delivery_score = Column(Integer, nullable=False)
    service_score = Column(Integer, nullable=False)
    overall_score = Column(Float, nullable=False)
    on_time_delivery = Column(Boolean, nullable=False, default=True)
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    buyer_company = relationship("Company", foreign_keys=[buyer_company_id])
    supplier_company = relationship("Company", foreign_keys=[supplier_company_id])


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_email = Column(String(255), nullable=True)
    actor_role = Column(String(20), nullable=True)
    company_id = Column(Integer, ForeignKey("companies.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(60), nullable=False, index=True)
    entity_type = Column(String(50), nullable=True)
    entity_id = Column(Integer, nullable=True)
    details = Column(Text, nullable=True)
    ip_address = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token = Column(String(120), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class SupportInquiry(Base):
    __tablename__ = "support_inquiries"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(150), nullable=False)
    email = Column(String(255), nullable=False)
    company_name = Column(String(255), nullable=True)
    message = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
