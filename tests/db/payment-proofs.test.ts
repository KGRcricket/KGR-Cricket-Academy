import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
let staff: string, viewer: string, aliceLogin: string, bobLogin: string;
let aliceFee: string, bobFee: string, today: string;

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString("base64");
const send = async (fee: string, amount: number, reference = "434512345678", image = JPEG) =>
  (await t.one<{ id: string }>(`select submit_payment_proof($1, $2, 'upi', $3, $4, $5) as id`, [fee, amount, today, reference, image])).id;
const accept = (id: string, amount: number, reference = "434512345678") =>
  t.one<{ id: string; receipt_no: string; reference: string; recorded_by: string }>(`select * from accept_payment_proof($1, $2, 'upi', $3, $4)`, [id, amount, today, reference]);
const fee = (id: string) => t.one<{ status: string; paid: number }>(`select status, amount_paid::float as paid from fee_records where id = $1`, [id]);

beforeAll(async () => {
  t = await createTestDb();
  await t.createUser("admin@academy.test");
  staff = await t.createUser("staff@academy.test");
  viewer = await t.createUser("viewer@academy.test");
  await t.asSuperuser();
  await t.db.query(`update profiles set role = 'staff' where id = $1`, [staff]);
  today = (await t.one<{ d: string }>(`select academy_today()::text as d`)).d;
  await t.asUser(staff);
  const add = async (name: string) => {
    const { id } = await t.one<{ id: string }>(
      `insert into students (full_name, guardian_name, guardian_phone, training_type_id, join_date)
       values ($1, 'Parent', '9876543210', (select id from training_types where name = 'Regular'), '2026-01-05') returning id`,
      [name],
    );
    const f = await t.one<{ id: string }>(`select id from create_fee_record($1, '2026-02-01', 2000)`, [id]);
    return { id, fee: f.id };
  };
  const alice = await add("Alice");
  const bob = await add("Bob");
  aliceFee = alice.fee;
  bobFee = bob.fee;
  aliceLogin = await t.createUser("stu-0001@students.invalid", "Alice", { student_id: alice.id });
  bobLogin = await t.createUser("stu-0002@students.invalid", "Bob", { student_id: bob.id });
}, 60_000);

describe("payment screenshots", () => {
  it("does not mark the fee paid until staff accept it, then makes the receipt with the number", async () => {
    await t.asUser(aliceLogin);
    const id = await send(aliceFee, 1500);
    expect(await fee(aliceFee)).toEqual({ status: "unpaid", paid: 0 });
    await expect(send(aliceFee, 500, "999912345678")).rejects.toThrow(/already sent a screenshot/);
    await expect(accept(id, 1500)).rejects.toThrow(/Not allowed/);

    await t.asUser(staff);
    const payment = await accept(id, 1500);
    expect(payment.receipt_no).toMatch(/^\S+-\d{4}-\d{5}$/);
    expect(payment).toMatchObject({ reference: "434512345678", recorded_by: staff });
    expect(await fee(aliceFee)).toEqual({ status: "partial", paid: 1500 });
    await expect(accept(id, 500)).rejects.toThrow(/already been checked/);

    await t.asUser(aliceLogin);
    const row = await t.one(`select status, payment_id from v_payment_proofs where id = $1`, [id]);
    expect(row).toEqual({ status: "accepted", payment_id: payment.id });
    await expect(send(aliceFee, 500, "4345-1234-5678")).rejects.toThrow(/already on a receipt/);
  });

  it("refuses wrong amounts, future dates, bad numbers and files that are not JPEG", async () => {
    await t.asUser(aliceLogin);
    await expect(send(aliceFee, 501, "111122223333")).rejects.toThrow(/more than the/);
    await expect(send(aliceFee, 0, "111122223333")).rejects.toThrow(/greater than zero/);
    await expect(send(aliceFee, 500, "12 34")).rejects.toThrow(/check constraint/);
    await expect(send(aliceFee, 500, "111122223333", Buffer.from("<svg>").toString("base64"))).rejects.toThrow(/check constraint/);
    await expect(
      t.one(`select submit_payment_proof($1, 500, 'upi', $2::date + 1, '111122223333', $3)`, [aliceFee, today, JPEG]),
    ).rejects.toThrow(/future/);
  });

  it("keeps students to their own fees and hides screenshots from read-only users", async () => {
    await t.asUser(aliceLogin);
    await expect(send(bobFee, 2000)).rejects.toThrow(/Not allowed/);
    await t.asUser(bobLogin);
    const id = await send(bobFee, 2000);
    await expect(t.db.query(`update payment_proofs set status = 'accepted'`)).rejects.toThrow(/permission denied/);
    await t.asUser(aliceLogin);
    expect(await t.all(`select id from payment_proofs where id = $1`, [id])).toEqual([]);
    await expect(t.one(`select withdraw_payment_proof($1)`, [id])).rejects.toThrow(/Not allowed/);
    await t.asUser(viewer);
    expect(await t.all(`select id from v_payment_proofs`)).toEqual([]);
    await expect(t.one(`select reject_payment_proof($1, 'no reason')`, [id])).rejects.toThrow(/Not allowed/);
    await t.asAnon();
    await expect(t.all(`select id from payment_proofs`)).rejects.toThrow(/permission denied/);
  });

  it("warns staff when the number is on another receipt; they can reject, and the student can send again", async () => {
    await t.asUser(staff);
    const p = await t.one<{ id: string; also_used_on: string }>(`select id, also_used_on from v_payment_proofs where status = 'waiting'`);
    expect(p.also_used_on).toMatch(/-00001$/);
    await expect(t.one(`select reject_payment_proof($1, ' ')`, [p.id])).rejects.toThrow(/reason is required/);
    await t.one(`select reject_payment_proof($1, 'Same number as another payment')`, [p.id]);
    expect(await fee(bobFee)).toEqual({ status: "unpaid", paid: 0 });

    await t.asUser(bobLogin);
    expect(await t.one(`select status, reject_reason from v_payment_proofs where id = $1`, [p.id])).toEqual({
      status: "rejected",
      reject_reason: "Same number as another payment",
    });
    const again = await send(bobFee, 2000, "555566667777");
    await t.one(`select withdraw_payment_proof($1)`, [again]);
    await t.asUser(staff);
    await expect(accept(again, 2000)).rejects.toThrow(/took this screenshot back/);
  });

  it("logs every step without the picture", async () => {
    await t.asSuperuser();
    const log = await t.all<{ action: string; old_data: object | null; new_data: object | null }>(
      `select action, old_data, new_data from audit_log where table_name = 'payment_proofs' order by id`,
    );
    expect(log.map((l) => l.action)).toEqual(["INSERT", "UPDATE", "INSERT", "UPDATE", "INSERT", "DELETE"]);
    expect(log[1]!.new_data).toMatchObject({ full_name: "Alice", status: "accepted", reference: "434512345678" });
    expect(JSON.stringify(log)).not.toMatch(/image/);
  });
});
