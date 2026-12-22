import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
let admin: string, staff: string, viewer: string;
let regularId: number, specialId: number;

const n = (v: unknown) => Number(v);

async function newStudent(name: string, typeId = regularId, extra: Record<string, unknown> = {}) {
  await t.asUser(staff);
  const cols = { full_name: name, guardian_name: `${name} Sr`, guardian_phone: "9876543210", training_type_id: typeId, join_date: "2026-01-15", ...extra };
  const keys = Object.keys(cols);
  return t.one<{ id: string; student_code: string }>(
    `insert into students (${keys.join(",")}) values (${keys.map((_, i) => `$${i + 1}`).join(",")}) returning id, student_code`,
    Object.values(cols),
  );
}

async function feeFor(studentId: string, month: string) {
  await t.asSuperuser();
  return t.one<{ id: string; base_fee: string; discount_amount: string; payable: string; amount_paid: string; status: string }>(
    `select * from fee_records where student_id = $1 and fee_month = $2 and status <> 'void'`, [studentId, month]);
}

beforeAll(async () => {
  t = await createTestDb();
  admin = await t.createUser("admin@academy.test", "Head Coach");
  staff = await t.createUser("staff@academy.test", "Front Desk");
  viewer = await t.createUser("viewer@academy.test", "Owner");
  await t.asSuperuser();
  await t.db.query(`update profiles set role = 'staff' where id = $1`, [staff]);
  const types = await t.all<{ id: number; name: string }>(`select id, name from training_types`);
  regularId = types.find((x) => x.name === "Regular")!.id;
  specialId = types.find((x) => x.name === "Special")!.id;
}, 60_000);

describe("users & roles", () => {
  it("makes the first user admin and later users viewers", async () => {
    await t.asSuperuser();
    const roles = await t.all<{ email: string; role: string }>(`select email, role from profiles order by created_at, email`);
    expect(roles.find((r) => r.email === "admin@academy.test")!.role).toBe("admin");
    expect(roles.find((r) => r.email === "viewer@academy.test")!.role).toBe("viewer");
  });

  it("never removes the last active admin", async () => {
    await t.asUser(admin);
    await expect(t.db.query(`update profiles set role = 'staff' where id = $1`, [admin])).rejects.toThrow(/last active admin/);
  });

  it("does not let staff change roles", async () => {
    await t.asUser(staff);
    const res = await t.db.query(`update profiles set role = 'admin' where id = $1`, [staff]);
    expect(res.affectedRows ?? 0).toBe(0);
  });
});

describe("students (STU)", () => {
  it("lets staff add students with an auto student code", async () => {
    const s = await newStudent("Rohit");
    expect(s.student_code).toMatch(/^STU-\d{4}$/);
  });

  it("rejects bad phone numbers", async () => {
    await expect(newStudent("Bad Phone", regularId, { guardian_phone: "abc" })).rejects.toThrow();
  });

  it("blocks viewers from adding students but lets them read", async () => {
    await t.asUser(viewer);
    await expect(
      t.db.query(`insert into students (full_name, guardian_name, guardian_phone, training_type_id) values ('X','Y','9876543210',$1)`, [regularId]),
    ).rejects.toThrow(/row-level security/);
    const rows = await t.all(`select * from students`);
    expect(rows.length).toBeGreaterThan(0);
  });

  it("hides everything from anonymous visitors", async () => {
    await t.asAnon();
    await expect(t.db.query(`select * from students`)).rejects.toThrow(/permission denied/);
    await expect(t.db.query(`select generate_monthly_fees('2026-02-01')`)).rejects.toThrow(/permission denied/);
  });

  it("keeps the student code immutable", async () => {
    const s = await newStudent("Immutable");
    await t.asUser(staff);
    await t.db.query(`update students set student_code = 'HACK' where id = $1`, [s.id]);
    const after = await t.one<{ student_code: string }>(`select student_code from students where id = $1`, [s.id]);
    expect(after.student_code).toBe(s.student_code);
  });

  it("never allows deletes", async () => {
    await t.asUser(admin);
    const res = await t.db.query(`delete from students`);
    expect(res.affectedRows ?? 0).toBe(0);
  });
});

describe("monthly fees & payments (FEE)", () => {
  let virat: { id: string };

  beforeAll(async () => {
    virat = await newStudent("Virat", specialId);
    await newStudent("Inactive Kid", regularId, { status: "inactive" });
    await newStudent("Future Joiner", regularId, { join_date: "2026-05-02" });
  });

  it("generates one fee record per active student, idempotently", async () => {
    await t.asUser(staff);
    const first = await t.one<{ n: number }>(`select generate_monthly_fees('2026-02-14') as n`);
    const second = await t.one<{ n: number }>(`select generate_monthly_fees('2026-02-01') as n`);
    expect(first.n).toBeGreaterThan(0);
    expect(second.n).toBe(0);

    await t.asSuperuser();
    const names = await t.all<{ full_name: string }>(
      `select s.full_name from fee_records f join students s on s.id = f.student_id where f.fee_month = '2026-02-01'`);
    expect(names.map((x) => x.full_name)).not.toContain("Inactive Kid");
    expect(names.map((x) => x.full_name)).not.toContain("Future Joiner");

    const fee = await feeFor(virat.id, "2026-02-01");
    expect(n(fee.base_fee)).toBe(3000);
    expect(fee.status).toBe("unpaid");
  });

  it("does not let viewers generate fees", async () => {
    await t.asUser(viewer);
    await expect(t.db.query(`select generate_monthly_fees('2026-03-01')`)).rejects.toThrow(/Not allowed/);
  });

  it("tracks partial then full payment, with receipt numbers", async () => {
    const fee = await feeFor(virat.id, "2026-02-01");
    await t.asUser(staff);
    const p1 = await t.one<{ receipt_no: string }>(`select * from record_payment($1, 1000, 'upi', '2026-02-05')`, [fee.id]);
    expect(p1.receipt_no).toMatch(/^RCPT-\d{4}-\d{5}$/);
    expect((await feeFor(virat.id, "2026-02-01")).status).toBe("partial");

    await t.asUser(staff);
    await t.db.query(`select record_payment($1, 2000, 'cash', '2026-02-06')`, [fee.id]);
    const after = await feeFor(virat.id, "2026-02-01");
    expect(after.status).toBe("paid");
    expect(n(after.amount_paid)).toBe(3000);
  });

  it("blocks overpayment, future dates and staff direct edits", async () => {
    const fee = await feeFor(virat.id, "2026-02-01");
    await t.asUser(staff);
    await expect(t.db.query(`select record_payment($1, 1)`, [fee.id])).rejects.toThrow(/more than the outstanding/);
    await expect(t.db.query(`select record_payment($1, 1, 'cash', '2099-01-01')`, [fee.id])).rejects.toThrow(/future/);
    const res = await t.db.query(`update fee_records set amount_paid = 0 where id = $1`, [fee.id]);
    expect(res.affectedRows ?? 0).toBe(0);
  });

  it("lets only admins void payments, and recalculates status", async () => {
    const fee = await feeFor(virat.id, "2026-02-01");
    await t.asSuperuser();
    const pay = await t.one<{ id: string }>(`select id from payments where fee_record_id = $1 and amount = 2000`, [fee.id]);

    await t.asUser(staff);
    await expect(t.db.query(`select void_payment($1, 'typo')`, [pay.id])).rejects.toThrow(/Only an admin/);

    await t.asUser(admin);
    await expect(t.db.query(`select void_payment($1, '  ')`, [pay.id])).rejects.toThrow(/reason/);
    await t.db.query(`select void_payment($1, 'Entered twice')`, [pay.id]);
    const after = await feeFor(virat.id, "2026-02-01");
    expect(after.status).toBe("partial");
    expect(n(after.amount_paid)).toBe(1000);
  });

  it("requires payments to be voided before voiding a fee record, then allows re-issue", async () => {
    const fee = await feeFor(virat.id, "2026-02-01");
    await t.asUser(admin);
    await expect(t.db.query(`select void_fee_record($1, 'wrong fee')`, [fee.id])).rejects.toThrow(/payments/);

    await t.asSuperuser();
    const pay = await t.one<{ id: string }>(`select id from payments where fee_record_id = $1 and not voided`, [fee.id]);
    await t.asUser(admin);
    await t.db.query(`select void_payment($1, 'refund')`, [pay.id]);
    await t.db.query(`select void_fee_record($1, 'wrong fee')`, [fee.id]);

    await t.asUser(staff);
    const reissued = await t.one<{ base_fee: string }>(`select * from create_fee_record($1, '2026-02-01', 2500)`, [virat.id]);
    expect(n(reissued.base_fee)).toBe(2500);
    await expect(t.db.query(`select create_fee_record($1, '2026-02-01')`, [virat.id])).rejects.toThrow(/already exists/);
  });
});

describe("discounts (DSC)", () => {
  let dhoni: { id: string };

  beforeAll(async () => {
    dhoni = await newStudent("Dhoni", regularId); // 1500 / month
    await t.asUser(staff);
    await t.db.query(`select create_fee_record($1, '2026-03-01')`, [dhoni.id]);
    await t.db.query(`select create_fee_record($1, '2026-04-01')`, [dhoni.id]);
  });

  it("does not apply a staff discount until an admin approves it", async () => {
    await t.asUser(staff);
    const d = await t.one<{ id: string; status: string }>(
      `select * from request_discount($1, 'percent', 20, 'Sibling discount', '2026-03-01', '2026-04-01')`, [dhoni.id]);
    expect(d.status).toBe("pending");
    expect(n((await feeFor(dhoni.id, "2026-03-01")).payable)).toBe(1500);

    await t.asUser(staff);
    await expect(t.db.query(`select decide_discount($1, true)`, [d.id])).rejects.toThrow(/Only an admin/);

    await t.asUser(admin);
    await t.db.query(`select decide_discount($1, true, 'ok')`, [d.id]);
    expect(n((await feeFor(dhoni.id, "2026-03-01")).payable)).toBe(1200);
    expect(n((await feeFor(dhoni.id, "2026-04-01")).payable)).toBe(1200);
  });

  it("applies to fee records generated after approval too", async () => {
    await t.asUser(admin);
    const d = await t.one<{ id: string; status: string }>(
      `select * from request_discount($1, 'fixed', 100, 'Kit help', '2026-06-01', '2026-06-01')`, [dhoni.id]);
    expect(d.status).toBe("approved"); // admin requests are auto-approved
    await t.db.query(`select create_fee_record($1, '2026-06-01')`, [dhoni.id]);
    expect(n((await feeFor(dhoni.id, "2026-06-01")).payable)).toBe(1400);
  });

  it("never lets payable go below zero", async () => {
    await t.asUser(admin);
    await t.db.query(`select request_discount($1, 'fixed', 5000, 'Scholarship', '2026-04-01')`, [dhoni.id]);
    const fee = await feeFor(dhoni.id, "2026-04-01");
    expect(n(fee.payable)).toBe(0);
    expect(n(fee.discount_amount)).toBe(1500);
    expect(fee.status).toBe("paid");
  });

  it("restores the fee when a discount is cancelled", async () => {
    await t.asSuperuser();
    const d = await t.one<{ id: string }>(`select id from discounts where reason = 'Scholarship'`);
    await t.asUser(admin);
    await t.db.query(`select cancel_discount($1, 'Scholarship withdrawn')`, [d.id]);
    expect(n((await feeFor(dhoni.id, "2026-04-01")).payable)).toBe(1200);
  });

  it("rejects percentages over 100", async () => {
    await t.asUser(admin);
    await expect(t.db.query(`select request_discount($1, 'percent', 150, 'x', '2026-03-01')`, [dhoni.id])).rejects.toThrow();
  });
});

describe("stock (INV)", () => {
  let itemId: string;

  beforeAll(async () => {
    await t.asUser(staff);
    const item = await t.one<{ id: string; sku: string }>(
      `insert into stock_items (name, category, sale_price, cost_price, reorder_level) values ('Leather Ball', 'Balls', 450, 350, 5) returning id, sku`);
    expect(item.sku).toMatch(/^ITM-\d{4}$/);
    itemId = item.id;
  });

  it("keeps a running balance from movements", async () => {
    await t.asUser(staff);
    await t.db.query(`select record_stock_txn($1, 'stock_in', 10, p_supplier => 'SG Sports')`, [itemId]);
    const sale = await t.one<{ qty_change: number; unit_price: string }>(`select * from record_stock_txn($1, 'sale', 3)`, [itemId]);
    expect(sale.qty_change).toBe(-3);
    expect(n(sale.unit_price)).toBe(450); // defaults to the item's sale price
    await t.db.query(`select record_stock_txn($1, 'issue', 2, p_issued_to => 'Coach Ravi')`, [itemId]);
    const bal = await t.one<{ balance: number; is_low_stock: boolean }>(`select balance, is_low_stock from v_stock_items where id = $1`, [itemId]);
    expect(bal.balance).toBe(5);
    expect(bal.is_low_stock).toBe(true);
  });

  it("blocks overselling and staff adjustments", async () => {
    await t.asUser(staff);
    await expect(t.db.query(`select record_stock_txn($1, 'sale', 6)`, [itemId])).rejects.toThrow(/Not enough stock/);
    await expect(t.db.query(`select record_stock_txn($1, 'adjustment', -1, p_notes => 'lost')`, [itemId])).rejects.toThrow(/Only an admin/);
    await t.asUser(admin);
    await t.db.query(`select record_stock_txn($1, 'adjustment', -1, p_notes => 'Damaged ball')`, [itemId]);
  });

  it("refuses to void a stock-in when that would make stock negative", async () => {
    await t.asSuperuser();
    const stockIn = await t.one<{ id: string }>(`select id from stock_transactions where item_id = $1 and txn_type = 'stock_in'`, [itemId]);
    await t.asUser(admin);
    await expect(t.db.query(`select void_stock_txn($1, 'wrong entry')`, [stockIn.id])).rejects.toThrow(/negative/);
  });

  it("blocks direct inserts into stock movements", async () => {
    await t.asUser(staff);
    await expect(
      t.db.query(`insert into stock_transactions (item_id, txn_type, qty_change) values ($1, 'stock_in', 100)`, [itemId]),
    ).rejects.toThrow(/row-level security/);
  });
});

describe("audit & dashboard", () => {
  it("records an audit trail that only admins can read", async () => {
    await t.asUser(viewer);
    expect((await t.all(`select * from audit_log`)).length).toBe(0);
    await t.asUser(admin);
    const rows = await t.all<{ table_name: string; changed_by: string }>(`select table_name, changed_by from audit_log where table_name = 'payments'`);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.changed_by === staff)).toBe(true);
  });

  it("summarises a month for the dashboard", async () => {
    await t.asUser(viewer);
    const { s } = await t.one<{ s: Record<string, unknown> }>(`select dashboard_summary('2026-03-01') as s`);
    expect(n(s.expected)).toBe(1200);
    expect(n(s.outstanding)).toBe(1200);
    expect(n(s.unpaid_count)).toBe(1);
    expect((s.trend as unknown[]).length).toBe(6);
    expect(n(s.low_stock_count)).toBeGreaterThan(0);
  });
});

describe("defaults & deactivated users", () => {
  it("fills join date from the academy timezone when omitted", async () => {
    await t.asUser(staff);
    const row = await t.one<{ join_date: string | Date }>(
      `insert into students (full_name, guardian_name, guardian_phone, training_type_id) values ('No Date', 'Parent', '9876543210', $1) returning join_date`,
      [regularId],
    );
    expect(row.join_date).toBeTruthy();
  });

  it("locks out deactivated users from data", async () => {
    const temp = await t.createUser("temp@academy.test", "Temp");
    await t.asSuperuser();
    await t.db.query(`update profiles set role = 'staff', active = false where id = $1`, [temp]);
    await t.asUser(temp);
    expect((await t.all(`select * from students`)).length).toBe(0);
    const own = await t.all<{ active: boolean }>(`select active from profiles where id = $1`, [temp]);
    expect(own[0].active).toBe(false); // can still see own profile (to show "account inactive")
    await expect(t.db.query(`select generate_monthly_fees('2026-07-01')`)).rejects.toThrow(/Not allowed/);
  });
});
