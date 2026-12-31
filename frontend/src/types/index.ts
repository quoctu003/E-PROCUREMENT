export type UserRole = 'admin' | 'buyer' | 'supplier';
export type BuyerPermission = 'staff' | 'approver' | null;
export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'locked';

export interface FileAttachment {
  id: number;
  entity_type: string;
  entity_id: number | null;
  original_filename: string;
  content_type: string;
  file_size: number;
  created_at: string;
}

export interface Company {
  id: number;
  company_type: 'buyer' | 'supplier';
  name: string;
  tax_code: string;
  address: string;
  contact_name: string;
  email: string;
  phone: string;
  status: AccountStatus;
  rejection_reason?: string | null;
  lock_reason?: string | null;
  category?: string | null;
  products_services?: string | null;
  capabilities?: string | null;
  certifications_summary?: string | null;
  years_in_business?: number | null;
  base_rating: number;
  base_on_time_rate: number;
  base_completed_orders: number;
  is_demo: boolean;
  verified_at?: string | null;
  created_at: string;
}

export interface User {
  id: number;
  company_id: number | null;
  role: UserRole;
  buyer_permission: BuyerPermission;
  full_name: string;
  email: string;
  phone: string;
  status: AccountStatus;
  is_demo: boolean;
  last_login_at?: string | null;
  created_at: string;
  company?: Company | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface SupplierMetrics {
  rating: number;
  on_time_rate: number;
  completed_orders: number;
  has_certifications: boolean;
  history_score: number;
  is_historical_demo_baseline: boolean;
}

export interface BuyerSupplierItem extends Company {
  metrics: SupplierMetrics;
  my_po_count: number;
  certifications: FileAttachment[];
  evaluations: Array<{
    id: number;
    po_id: number | null;
    quality_score: number;
    delivery_score: number;
    service_score: number;
    overall_score: number;
    on_time_delivery: boolean;
    comment: string | null;
    created_at: string;
  }>;
}

export interface PurchaseRequisition {
  id: number;
  pr_code: string;
  title: string;
  category: string;
  item_name: string;
  specifications: string;
  quantity: number;
  unit: string;
  delivery_location: string;
  required_delivery_date: string | null;
  target_budget: number | null;
  conditions: string | null;
  status: string;
  is_demo: boolean;
  created_by_name: string | null;
  created_at: string;
}

export interface BuyerRFQListItem {
  id: number;
  rfq_code: string;
  pr_id: number | null;
  title: string;
  category: string;
  item_name: string;
  quantity: number;
  unit: string;
  delivery_location: string;
  quote_deadline: string;
  target_budget: number | null;
  is_private: boolean;
  status: string;
  invited_count: number;
  quote_count: number;
  latest_approval_status: string | null;
  po_code: string | null;
  po_id: number | null;
  is_demo: boolean;
  created_at: string;
}

export interface BuyerQuote {
  id: number;
  quote_code: string;
  rfq_id: number;
  supplier_company_id: number;
  supplier_name: string;
  supplier_tax_code: string;
  supplier_category: string | null;
  supplier_rating: number;
  supplier_on_time_rate: number;
  supplier_completed_orders: number;
  unit_price: number;
  quantity: number;
  total_price: number;
  delivery_days: number;
  payment_terms: string;
  valid_until: string;
  notes: string | null;
  status: 'submitted' | 'under_review' | 'selected' | 'not_selected';
  is_demo: boolean;
  attachments: FileAttachment[];
  created_at: string;
  updated_at: string;
}

export interface AIRankingItem {
  rank: number;
  quote_id: number;
  quote_code: string;
  supplier_company_id: number;
  supplier_name: string;
  unit_price: number;
  total_price: number;
  delivery_days: number;
  payment_terms: string;
  supplier_rating: number;
  supplier_on_time_rate: number;
  scores: {
    price: number;
    delivery: number;
    payment: number;
    history: number;
    total: number;
  };
  pros: string[];
  cons: string[];
  risks: string[];
}

export interface AIAnalysisResult {
  is_simulated: boolean;
  profile?: string;
  profile_label?: string;
  simulation_label: string;
  disclaimer: string;
  generated_at: string;
  weights: {
    price: number;
    delivery: number;
    payment: number;
    history: number;
  };
  recommended_quote_id: number | null;
  recommended_supplier_name?: string;
  summary: string;
  rankings: AIRankingItem[];
}

export interface ApprovalRecord {
  id: number;
  rfq_id?: number;
  rfq_code?: string;
  rfq_title?: string;
  rfq_status?: string;
  quote_id: number;
  quote_code: string | null;
  supplier_name: string | null;
  unit_price?: number | null;
  quantity?: number | null;
  total_price: number | null;
  delivery_days?: number | null;
  payment_terms?: string | null;
  request_note: string;
  ai_summary_ref: string | null;
  status: 'pending' | 'approved' | 'rejected';
  requested_by_name: string | null;
  reviewed_by_name: string | null;
  review_note: string | null;
  requested_at: string;
  reviewed_at: string | null;
}

export interface PurchaseOrder {
  id: number;
  po_code: string;
  rfq_id: number;
  rfq_code: string | null;
  quote_id?: number;
  quote_code: string | null;
  approval_id?: number;
  buyer_company_id?: number;
  buyer_company_name: string | null;
  buyer_tax_code?: string | null;
  buyer_address?: string | null;
  buyer_contact?: string | null;
  buyer_phone?: string | null;
  supplier_company_id?: number;
  supplier_company_name: string | null;
  supplier_tax_code?: string | null;
  supplier_address?: string | null;
  issued_by_name?: string | null;
  item_name: string;
  specifications: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_amount: number;
  delivery_location: string;
  delivery_days: number;
  payment_terms: string;
  notes: string | null;
  status: 'issued' | 'confirmed' | 'in_delivery' | 'delivered' | 'completed' | 'cancelled';
  is_demo: boolean;
  issued_at: string;
  updated_at: string;
}

export interface BuyerRFQDetail {
  id: number;
  rfq_code: string;
  pr_id: number | null;
  pr_code: string | null;
  title: string;
  category: string;
  item_name: string;
  specifications: string;
  quantity: number;
  unit: string;
  delivery_location: string;
  quote_deadline: string;
  conditions: string | null;
  target_budget: number | null;
  show_budget_to_suppliers: boolean;
  is_supplier_list_public: boolean;
  is_private: boolean;
  status: string;
  is_demo: boolean;
  created_by_name: string | null;
  created_at: string;
  attachments?: FileAttachment[];
  invitations: Array<{
    id: number;
    supplier_company_id: number;
    supplier_name: string;
    supplier_category: string | null;
    supplier_email: string;
    status: string;
    invited_at: string;
  }>;
  quotes: BuyerQuote[];
  ai_analysis: AIAnalysisResult | null;
  ai_analyzed_at: string | null;
  approvals: ApprovalRecord[];
  purchase_order: PurchaseOrder | null;
}

export interface SupplierRFQItem {
  id: number;
  rfq_code: string;
  buyer_company_name: string | null;
  buyer_address: string | null;
  title: string;
  category: string;
  item_name: string;
  specifications: string;
  quantity: number;
  unit: string;
  delivery_location: string;
  quote_deadline: string;
  conditions: string | null;
  target_budget: number | null;
  show_budget_to_suppliers: boolean;
  is_supplier_list_public: boolean;
  public_invited_suppliers: string[] | null;
  rfq_status: string;
  invitation_status: string;
  invited_at: string;
  rfq_attachments?: FileAttachment[];
  is_demo: boolean;
  my_quote: {
    id: number;
    quote_code: string;
    unit_price: number;
    quantity: number;
    total_price: number;
    delivery_days: number;
    payment_terms: string;
    valid_until: string;
    notes: string | null;
    status: 'submitted' | 'under_review' | 'selected' | 'not_selected';
    attachments: FileAttachment[];
    created_at: string;
    updated_at: string;
  } | null;
}

export interface RFQMessage {
  id: number;
  rfq_id: number;
  supplier_company_id: number;
  supplier_company_name?: string | null;
  sender_user_id: number | null;
  sender_name: string | null;
  sender_role: 'buyer' | 'supplier';
  content: string;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  actor_user_id: number | null;
  actor_email: string | null;
  actor_role: string | null;
  company_id: number | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  details: string | null;
  ip_address: string | null;
  created_at: string;
}
