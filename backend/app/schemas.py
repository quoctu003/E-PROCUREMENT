from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# -------------------- Auth & Registration --------------------

class BuyerRegisterRequest(BaseModel):
    company_name: str = Field(..., min_length=2, max_length=255)
    tax_code: str = Field(..., min_length=5, max_length=50)
    address: str = Field(..., min_length=3, max_length=500)
    contact_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: str = Field(..., min_length=6, max_length=50)
    password: str = Field(..., min_length=6, max_length=128)


class SupplierRegisterRequest(BuyerRegisterRequest):
    category: str = Field(..., min_length=2, max_length=150)
    products_services: str = Field(..., min_length=3)
    capabilities: str = Field(..., min_length=3)
    certifications_summary: Optional[str] = None
    years_in_business: Optional[int] = Field(default=None, ge=0, le=200)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=6, max_length=128)


class SupportInquiryRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    company_name: Optional[str] = None
    message: str = Field(..., min_length=5)


class CompanyOut(BaseModel):
    id: int
    company_type: str
    name: str
    tax_code: str
    address: str
    contact_name: str
    email: str
    phone: str
    status: str
    rejection_reason: Optional[str] = None
    lock_reason: Optional[str] = None
    category: Optional[str] = None
    products_services: Optional[str] = None
    capabilities: Optional[str] = None
    certifications_summary: Optional[str] = None
    years_in_business: Optional[int] = None
    base_rating: float = 0.0
    base_on_time_rate: float = 0.0
    base_completed_orders: int = 0
    is_demo: bool = False
    verified_at: Optional[datetime] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserOut(BaseModel):
    """Strictly NEVER includes password_hash (Section 3C)."""
    id: int
    company_id: Optional[int] = None
    role: str
    buyer_permission: Optional[str] = None
    full_name: str
    email: str
    phone: str
    status: str
    is_demo: bool = False
    last_login_at: Optional[datetime] = None
    created_at: datetime
    company: Optional[CompanyOut] = None

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# -------------------- Admin --------------------

class AdminCompanyActionRequest(BaseModel):
    reason: Optional[str] = None


class AdminUserLockRequest(BaseModel):
    reason: Optional[str] = None


# -------------------- Buyer PR / RFQ / Approval / PO --------------------

class PRCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    category: str = Field(default="Bao bì & Thùng carton", max_length=150)
    item_name: str = Field(..., min_length=2, max_length=255)
    specifications: str = Field(..., min_length=3)
    quantity: int = Field(..., gt=0)
    unit: str = Field(default="cái", max_length=50)
    delivery_location: str = Field(..., min_length=3, max_length=500)
    required_delivery_date: Optional[datetime] = None
    target_budget: Optional[float] = Field(default=None, gt=0)
    conditions: Optional[str] = None


class RFQCreateRequest(BaseModel):
    pr_id: Optional[int] = None
    title: str = Field(..., min_length=3, max_length=255)
    category: str = Field(default="Bao bì & Thùng carton", max_length=150)
    item_name: str = Field(..., min_length=2, max_length=255)
    specifications: str = Field(..., min_length=3)
    quantity: int = Field(..., gt=0)
    unit: str = Field(default="cái", max_length=50)
    delivery_location: str = Field(..., min_length=3, max_length=500)
    quote_deadline: datetime
    conditions: Optional[str] = None
    target_budget: Optional[float] = Field(default=None, gt=0)
    show_budget_to_suppliers: bool = False
    is_supplier_list_public: bool = False
    supplier_company_ids: List[int] = Field(default_factory=list)


class RFQInviteRequest(BaseModel):
    supplier_company_ids: List[int] = Field(..., min_length=1)


class ApprovalSubmitRequest(BaseModel):
    quote_id: int
    request_note: str = Field(..., min_length=3)
    include_ai_summary: bool = True


class ApprovalDecisionRequest(BaseModel):
    review_note: Optional[str] = None


class POCreateRequest(BaseModel):
    rfq_id: int
    notes: Optional[str] = None
    delivery_location: Optional[str] = None


class POStatusUpdateRequest(BaseModel):
    status: str
    note: Optional[str] = None


class SupplierEvaluationCreateRequest(BaseModel):
    po_id: Optional[int] = None
    supplier_company_id: int
    quality_score: int = Field(..., ge=1, le=5)
    delivery_score: int = Field(..., ge=1, le=5)
    service_score: int = Field(..., ge=1, le=5)
    on_time_delivery: bool = True
    comment: Optional[str] = None


class BuyerTeamUserCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: str = ""
    password: str = Field(..., min_length=6, max_length=128)
    buyer_permission: str = Field(default="staff", pattern="^(staff|approver)$")


# -------------------- Supplier Profile & Quote --------------------

class SupplierProfileUpdateRequest(BaseModel):
    address: Optional[str] = None
    contact_name: Optional[str] = None
    phone: Optional[str] = None
    category: Optional[str] = None
    products_services: Optional[str] = None
    capabilities: Optional[str] = None
    certifications_summary: Optional[str] = None
    years_in_business: Optional[int] = Field(default=None, ge=0, le=200)


class QuoteSubmitRequest(BaseModel):
    unit_price: float = Field(..., gt=0)
    quantity: int = Field(..., gt=0)
    delivery_days: int = Field(..., gt=0, le=365)
    payment_terms: str = Field(..., min_length=2, max_length=255)
    valid_until: datetime
    notes: Optional[str] = None
    attachment_ids: List[int] = Field(default_factory=list)


# -------------------- Messaging (Section 3F) --------------------

class RFQMessageCreateRequest(BaseModel):
    supplier_company_id: Optional[int] = None  # Required when Buyer sends; ignored/forced to self when Supplier sends
    content: str = Field(..., min_length=1, max_length=3000)


# -------------------- Shared Helpers --------------------

class FileAttachmentOut(BaseModel):
    id: int
    entity_type: str
    entity_id: Optional[int] = None
    original_filename: str
    content_type: str
    file_size: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
