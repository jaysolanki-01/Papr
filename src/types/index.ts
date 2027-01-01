export type UserRole = "owner" | "admin" | "employee" | "accountant" | "super_admin";

export type ProposalStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "changes_requested"
  | "sent"
  | "accepted"
  | "rejected"
  | "expired"
  | "cancelled";

export type InvoiceStatus =
  | "draft"
  | "issued"
  | "partially_paid"
  | "paid"
  | "overdue"
  | "cancelled";

export type PaymentMethod =
  | "upi"
  | "bank_transfer"
  | "cash"
  | "cheque"
  | "other";

export type InvoiceType =
  | "standard"
  | "advance"
  | "partial"
  | "final";

export type ClientType = "individual" | "business";

export type ApprovalAction =
  | "submitted"
  | "approved"
  | "rejected"
  | "changes_requested";

export type DiscountType = "percentage" | "fixed";

export type DocumentType = "invoice" | "proposal";

export interface Company {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  website: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  state_code: string | null;
  country: string;
  pincode: string | null;
  cin: string | null;
  gstin: string | null;
  pan: string | null;
  logo_url: string | null;
  signature_url: string | null;
  payment_qr_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  company_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface CompanySettings {
  id: string;
  company_id: string;
  invoice_prefix: string;
  proposal_prefix: string;
  financial_year_start_month: number;
  default_payment_terms: string | null;
  default_invoice_notes: string | null;
  default_proposal_terms: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_number: string | null;
  bank_ifsc: string | null;
  bank_branch: string | null;
  bank_upi_id: string | null;
  authorized_signatory_name: string | null;
  authorized_signatory_title: string | null;
  // PDF branding
  pdf_accent_color: string | null;
  proposal_pdf_layout: string | null;
  invoice_pdf_layout: string | null;
  // Legal notice settings (India)
  legal_advocate_name: string | null;
  legal_advocate_bar_no: string | null;
  legal_registered_address: string | null;
  legal_notice_period_days: number | null;
  // Integration settings
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_user: string | null;
  smtp_pass: string | null;
  smtp_from_name: string | null;
  smtp_from_email: string | null;
  whatsapp_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface Client {
  id: string;
  company_id: string;
  client_name: string;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  alternate_phone: string | null;
  website: string | null;
  gstin: string | null;
  billing_address: string | null;
  shipping_address: string | null;
  city: string | null;
  state: string | null;
  state_code: string | null;
  country: string;
  pincode: string | null;
  client_type: ClientType | null;
  notes: string | null;
  assigned_to: string | null;
  is_archived: boolean;
  is_deleted: boolean;
  deleted_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Service {
  id: string;
  company_id: string;
  name: string;
  category: string | null;
  description: string | null;
  billing_unit: string;
  default_rate_paise: number | null;
  hsn_sac: string | null;
  default_tax_percent: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Proposal {
  id: string;
  company_id: string;
  proposal_number: string | null;
  client_id: string;
  project_title: string;
  project_description: string | null;
  proposal_date: string;
  expiry_date: string | null;
  proposed_solution: string | null;
  scope_of_work: string | null;
  deliverables: string | null;
  timeline: string | null;
  pricing_scope_info: string | null;
  payment_terms: string | null;
  assumptions: string | null;
  proposed_schedule: string | null;
  conclusion: string | null;
  terms_and_conditions: string | null;
  additional_notes: string | null;
  subtotal_paise: number;
  discount_type: DiscountType | null;
  discount_value: number;
  discount_amount_paise: number;
  tax_amount_paise: number;
  total_paise: number;
  status: ProposalStatus;
  current_version: number;
  created_by: string | null;
  submitted_by: string | null;
  submitted_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  sent_by: string | null;
  sent_at: string | null;
  rejection_reason: string | null;
  requested_changes: string | null;
  last_reminder_at: string | null;
  approval_token: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  client?: Client;
}

export interface ProposalItem {
  id: string;
  proposal_id: string;
  sort_order: number;
  service_id: string | null;
  service_name: string;
  description: string | null;
  quantity: number;
  unit: string;
  rate_paise: number;
  discount_percent: number;
  discount_amount_paise: number;
  taxable_amount_paise: number;
  tax_percent: number;
  tax_amount_paise: number;
  total_paise: number;
  is_optional: boolean;
  phase: string | null;
  hsn_sac: string | null;
  created_at: string;
}

export interface Invoice {
  id: string;
  company_id: string;
  invoice_number: string | null;
  invoice_date: string;
  due_date: string | null;
  client_id: string;
  proposal_id: string | null;
  invoice_type: InvoiceType;
  is_gst_invoice: boolean;
  client_name_snapshot: string;
  client_address_snapshot: string | null;
  client_gstin_snapshot: string | null;
  supplier_gstin: string | null;
  place_of_supply: string | null;
  is_interstate: boolean;
  subtotal_paise: number;
  discount_amount_paise: number;
  taxable_amount_paise: number;
  cgst_amount_paise: number;
  sgst_amount_paise: number;
  igst_amount_paise: number;
  total_tax_paise: number;
  grand_total_paise: number;
  amount_paid_paise: number;
  outstanding_paise: number;
  payment_terms: string | null;
  notes: string | null;
  status: InvoiceStatus;
  issued_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  created_by: string | null;
  last_reminder_at: string | null;
  legal_notice_sent_at: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  recurring_invoice_id: string | null;
  razorpay_payment_link_id: string | null;
  razorpay_payment_link_url: string | null;
  razorpay_payment_link_status: string | null;
  currency: string;
  exchange_rate: number;
  client?: Client;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  sort_order: number;
  description: string;
  hsn_sac: string | null;
  quantity: number;
  unit: string;
  rate_paise: number;
  discount_percent: number;
  discount_amount_paise: number;
  taxable_amount_paise: number;
  cgst_percent: number;
  cgst_amount_paise: number;
  sgst_percent: number;
  sgst_amount_paise: number;
  igst_percent: number;
  igst_amount_paise: number;
  total_tax_paise: number;
  total_paise: number;
  parent_item_id: string | null;
  is_heading: boolean;
  created_at: string;
}

export interface Payment {
  id: string;
  company_id: string;
  invoice_id: string;
  client_id: string;
  payment_date: string;
  amount_paise: number;
  payment_method: PaymentMethod;
  transaction_id: string | null;
  bank_reference: string | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  invoice?: Invoice;
  client?: Client;
}

export interface Expense {
  id: string;
  company_id: string;
  expense_name: string;
  category: string | null;
  vendor: string | null;
  expense_date: string;
  amount_paise: number;
  gst_amount_paise: number;
  payment_method: string | null;
  receipt_url: string | null;
  notes: string | null;
  is_archived: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  company_id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}
