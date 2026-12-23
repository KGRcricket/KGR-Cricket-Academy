/**
 * Database types for supabase-js, matching supabase/migrations/*.sql.
 *
 * Hand-written in the same shape `supabase gen types` produces. Once your
 * Supabase project is linked you can regenerate it with:
 *   npm run db:types
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type AppRole = "admin" | "staff" | "viewer" | "student";
export type StudentStatus = "active" | "inactive";
export type FeeStatus = "unpaid" | "partial" | "paid" | "void";
export type PaymentMode = "cash" | "upi" | "bank_transfer" | "card" | "other";
export type DiscountType = "fixed" | "percent";
export type DiscountStatus = "pending" | "approved" | "rejected" | "cancelled";
export type StockTxnType = "stock_in" | "issue" | "sale" | "usage" | "adjustment";

type Timestamp = string; // ISO timestamp
type DateStr = string; // YYYY-MM-DD

export type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string;
  role: AppRole;
  active: boolean;
  /** Set only for student logins. */
  student_id: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

export type AcademySettingsRow = {
  id: boolean;
  academy_name: string;
  fee_due_day: number;
  receipt_prefix: string;
  currency: string;
  timezone: string;
  updated_at: Timestamp;
};

export type TrainingTypeRow = {
  id: number;
  name: string;
  monthly_fee: number;
  description: string | null;
  active: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
};

/** Training sessions. A student is in one of them or in both; attendance is marked for each. */
export type Session = "morning" | "evening";
export type StudentSession = Session | "both";

export type StudentRow = {
  id: string;
  student_code: string;
  full_name: string;
  date_of_birth: DateStr | null;
  guardian_name: string;
  guardian_phone: string;
  alt_phone: string | null;
  email: string | null;
  address: string | null;
  training_type_id: number;
  /** Empty until someone chooses one. */
  session: StudentSession | null;
  fee_override: number | null;
  join_date: DateStr;
  status: StudentStatus;
  guardian_consent: boolean;
  notes: string | null;
  created_by: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

export type FeeRecordRow = {
  id: string;
  student_id: string;
  fee_month: DateStr;
  base_fee: number;
  discount_amount: number;
  payable: number;
  amount_paid: number;
  status: FeeStatus;
  due_date: DateStr | null;
  notes: string | null;
  void_reason: string | null;
  voided_by: string | null;
  voided_at: Timestamp | null;
  created_by: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

export type PaymentRow = {
  id: string;
  fee_record_id: string;
  amount: number;
  mode: PaymentMode;
  paid_on: DateStr;
  reference: string | null;
  receipt_no: string;
  notes: string | null;
  voided: boolean;
  void_reason: string | null;
  voided_by: string | null;
  voided_at: Timestamp | null;
  recorded_by: string | null;
  created_at: Timestamp;
};

export type DiscountRow = {
  id: string;
  student_id: string;
  discount_type: DiscountType;
  value: number;
  reason: string;
  from_month: DateStr;
  to_month: DateStr;
  status: DiscountStatus;
  requested_by: string | null;
  requested_at: Timestamp;
  decided_by: string | null;
  decided_at: Timestamp | null;
  decision_note: string | null;
};

export type StockItemRow = {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  cost_price: number | null;
  sale_price: number | null;
  reorder_level: number;
  active: boolean;
  notes: string | null;
  created_by: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
};

export type StockTransactionRow = {
  id: string;
  item_id: string;
  txn_type: StockTxnType;
  qty_change: number;
  unit_price: number | null;
  student_id: string | null;
  issued_to: string | null;
  supplier: string | null;
  reference: string | null;
  txn_date: DateStr;
  notes: string | null;
  voided: boolean;
  void_reason: string | null;
  voided_by: string | null;
  voided_at: Timestamp | null;
  created_by: string | null;
  created_at: Timestamp;
};

export type AuditLogRow = {
  id: number;
  table_name: string;
  row_id: string | null;
  action: string;
  old_data: Json | null;
  new_data: Json | null;
  changed_by: string | null;
  changed_at: Timestamp;
};

export type StudentPhotoRow = { student_id: string; /** Base64 JPEG. */ image: string; updated_at: Timestamp };

export type AttendanceRow = { student_id: string; day: DateStr; session: Session; status: "present" | "absent"; updated_at: Timestamp };

export type PaymentProofRow = {
  id: string;
  fee_record_id: string;
  amount: number;
  mode: PaymentMode;
  paid_on: DateStr;
  /** UTR, UPI or transaction ID. */
  reference: string;
  /** JPEG as "\\x…" hex. Ask for it only when showing the picture. */
  image: string;
  status: "waiting" | "accepted" | "rejected";
  reject_reason: string | null;
  payment_id: string | null;
  created_by: string | null;
  created_at: Timestamp;
  decided_by: string | null;
  decided_at: Timestamp | null;
};

// ----- Views -----
export type VPaymentProof = Omit<PaymentProofRow, "image" | "created_by" | "decided_by"> & {
  fee_month: DateStr;
  outstanding: number;
  student_id: string;
  student_code: string;
  student_name: string;
  /** Other receipts with the same payment number. */
  also_used_on: string | null;
};

export type VAttendanceMonth = {
  student_id: string;
  /** First day of the month. */
  month: DateStr;
  present: number;
  absent: number;
  /** Day of the month → mark. */
  marks: Record<string, "present" | "absent">;
  /** One row per session. */
  session: Session;
};

export type VStudent = StudentRow & {
  training_type: string;
  monthly_fee: number;
  outstanding: number;
  unpaid_months: number;
};

export type VFeeRecord = FeeRecordRow & {
  outstanding: number;
  student_code: string;
  student_name: string;
  guardian_name: string;
  guardian_phone: string;
  student_status: StudentStatus;
  training_type: string;
};

export type VPayment = PaymentRow & {
  fee_month: DateStr;
  student_id: string;
  student_code: string;
  student_name: string;
  recorded_by_name: string | null;
};

export type VDiscount = DiscountRow & {
  student_code: string;
  student_name: string;
  requested_by_name: string | null;
  decided_by_name: string | null;
};

export type VStockItem = StockItemRow & { balance: number; is_low_stock: boolean };

export type VStockTransaction = StockTransactionRow & {
  item_name: string;
  sku: string;
  unit: string;
  student_code: string | null;
  student_name: string | null;
};

export type DashboardSummary = {
  month: DateStr;
  active_students: number;
  inactive_students: number;
  by_training_type: { name: string; count: number }[];
  expected: number;
  collected: number;
  outstanding: number;
  discounts_given: number;
  paid_count: number;
  partial_count: number;
  unpaid_count: number;
  fee_records_count: number;
  total_arrears: number;
  pending_discounts: number;
  low_stock_count: number;
  trend: { month: DateStr; expected: number; collected: number }[];
};

// ----- supabase-js Database shape -----
type Table<Row, Required extends keyof Row, Generated extends keyof Row = never> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required | Generated>>;
  Update: Partial<Omit<Row, Generated>>;
  Relationships: [];
};
type View<Row> = { Row: Row; Relationships: [] };

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow, "id">;
      academy_settings: Table<AcademySettingsRow, never>;
      training_types: Table<TrainingTypeRow, "name" | "monthly_fee", "id">;
      students: Table<
        StudentRow,
        "full_name" | "guardian_name" | "guardian_phone" | "training_type_id",
        "id" | "student_code" | "created_by" | "created_at" | "updated_at"
      >;
      fee_records: Table<FeeRecordRow, "student_id" | "fee_month" | "base_fee", "payable">;
      payments: Table<PaymentRow, "fee_record_id" | "amount" | "receipt_no">;
      discounts: Table<DiscountRow, "student_id" | "discount_type" | "value" | "reason" | "from_month" | "to_month">;
      stock_items: Table<StockItemRow, "name", "id" | "sku" | "created_by" | "created_at" | "updated_at">;
      stock_transactions: Table<StockTransactionRow, "item_id" | "txn_type" | "qty_change">;
      student_photos: Table<StudentPhotoRow, "student_id" | "image">;
      attendance: Table<AttendanceRow, "student_id" | "day" | "session" | "status">;
      payment_proofs: Table<PaymentProofRow, "fee_record_id" | "amount" | "paid_on" | "reference" | "image">;
      audit_log: Table<AuditLogRow, "table_name" | "action", "id">;
    };
    Views: {
      v_students: View<VStudent>;
      v_attendance_months: View<VAttendanceMonth>;
      v_fee_records: View<VFeeRecord>;
      v_payments: View<VPayment>;
      v_payment_proofs: View<VPaymentProof>;
      v_discounts: View<VDiscount>;
      v_stock_items: View<VStockItem>;
      v_stock_transactions: View<VStockTransaction>;
    };
    Functions: {
      current_app_role: { Args: Record<string, never>; Returns: AppRole | null };
      is_admin: { Args: Record<string, never>; Returns: boolean };
      is_staff: { Args: Record<string, never>; Returns: boolean };
      is_member: { Args: Record<string, never>; Returns: boolean };
      academy_today: { Args: Record<string, never>; Returns: DateStr };
      my_student_id: { Args: Record<string, never>; Returns: string | null };
      set_student_login_active: { Args: { p_student_id: string; p_active: boolean }; Returns: undefined };
      set_student_photo: { Args: { p_student_id: string; p_image: string }; Returns: undefined };
      remove_student_photo: { Args: { p_student_id: string }; Returns: undefined };
      save_attendance: { Args: { p_day: DateStr; p_session: Session; p_marks: Json }; Returns: number };
      create_fee_record: {
        Args: { p_student_id: string; p_fee_month: DateStr; p_base_fee?: number | null; p_notes?: string | null };
        Returns: FeeRecordRow;
      };
      generate_monthly_fees: { Args: { p_fee_month: DateStr }; Returns: number };
      void_fee_record: { Args: { p_fee_id: string; p_reason: string }; Returns: undefined };
      record_payment: {
        Args: {
          p_fee_id: string;
          p_amount: number;
          p_mode?: PaymentMode;
          p_paid_on?: DateStr | null;
          p_reference?: string | null;
          p_notes?: string | null;
        };
        Returns: PaymentRow;
      };
      submit_payment_proof: {
        Args: { p_fee_id: string; p_amount: number; p_mode: PaymentMode; p_paid_on: DateStr; p_reference: string; p_image: string };
        Returns: string;
      };
      withdraw_payment_proof: { Args: { p_id: string }; Returns: undefined };
      accept_payment_proof: {
        Args: { p_id: string; p_amount: number; p_mode: PaymentMode; p_paid_on: DateStr; p_reference: string };
        Returns: PaymentRow;
      };
      reject_payment_proof: { Args: { p_id: string; p_reason: string }; Returns: undefined };
      void_payment: { Args: { p_payment_id: string; p_reason: string }; Returns: undefined };
      request_discount: {
        Args: {
          p_student_id: string;
          p_discount_type: DiscountType;
          p_value: number;
          p_reason: string;
          p_from_month: DateStr;
          p_to_month?: DateStr | null;
        };
        Returns: DiscountRow;
      };
      decide_discount: { Args: { p_discount_id: string; p_approve: boolean; p_note?: string | null }; Returns: undefined };
      cancel_discount: { Args: { p_discount_id: string; p_reason: string }; Returns: undefined };
      stock_balance: { Args: { p_item_id: string }; Returns: number };
      record_stock_txn: {
        Args: {
          p_item_id: string;
          p_txn_type: StockTxnType;
          p_quantity: number;
          p_unit_price?: number | null;
          p_student_id?: string | null;
          p_issued_to?: string | null;
          p_supplier?: string | null;
          p_reference?: string | null;
          p_txn_date?: DateStr | null;
          p_notes?: string | null;
        };
        Returns: StockTransactionRow;
      };
      void_stock_txn: { Args: { p_txn_id: string; p_reason: string }; Returns: undefined };
      dashboard_summary: { Args: { p_month: DateStr }; Returns: DashboardSummary };
    };
    Enums: {
      app_role: AppRole;
      student_status: StudentStatus;
      fee_status: FeeStatus;
      payment_mode: PaymentMode;
      discount_type: DiscountType;
      discount_status: DiscountStatus;
      stock_txn_type: StockTxnType;
    };
    CompositeTypes: Record<string, never>;
  };
};
