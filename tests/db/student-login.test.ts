import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
let admin: string, staff: string;
let aliceId: string, bobId: string, aliceLogin: string;

async function addStudent(name: string) {
  await t.asUser(staff);
  const type = await t.one<{ id: number }>(`select id from training_types where name = 'Regular'`);
  return (
    await t.one<{ id: string }>(
      `insert into students (full_name, guardian_name, guardian_phone, training_type_id, join_date)
       values ($1, 'Parent', '9876543210', $2, '2026-01-01') returning id`,
      [name, type.id],
    )
  ).id;
}

beforeAll(async () => {
  t = await createTestDb();
  admin = await t.createUser("admin@academy.test");
  staff = await t.createUser("staff@academy.test");
  await t.asSuperuser();
  await t.db.query(`update profiles set role = 'staff' where id = $1`, [staff]);

  aliceId = await addStudent("Alice");
  bobId = await addStudent("Bob");

  await t.asUser(staff);
  await t.db.query(`select generate_monthly_fees('2026-03-01')`);
  const aliceFee = await t.one<{ id: string }>(`select id from fee_records where student_id = $1`, [aliceId]);
  const bobFee = await t.one<{ id: string }>(`select id from fee_records where student_id = $1`, [bobId]);
  await t.db.query(`select record_payment($1, 500, 'upi', '2026-03-05')`, [aliceFee.id]);
  await t.db.query(`select record_payment($1, 700, 'cash', '2026-03-05')`, [bobFee.id]);
  await t.db.query(`select request_discount($1, 'fixed', 100, 'pending one', '2026-03-01')`, [aliceId]);
  await t.asUser(admin);
  await t.db.query(`select request_discount($1, 'fixed', 200, 'approved one', '2026-03-01')`, [aliceId]);
  const item = await t.one<{ id: string }>(`insert into stock_items (name, sale_price) values ('Cap', 150) returning id`);
  const item2 = await t.one<{ id: string }>(`insert into stock_items (name, sale_price) values ('Secret Bat', 9000) returning id`);
  await t.db.query(`select record_stock_txn($1, 'stock_in', 5)`, [item.id]);
  await t.db.query(`select record_stock_txn($1, 'stock_in', 5)`, [item2.id]);
  await t.db.query(`select record_stock_txn($1, 'sale', 1, p_student_id => $2)`, [item.id, aliceId]);
  await t.db.query(`select record_stock_txn($1, 'sale', 1, p_student_id => $2)`, [item2.id, bobId]);

  // What the server does when staff create a student login (app_metadata is server-only).
  aliceLogin = await t.createUser("stu-0001@students.invalid", "Alice", { student_id: aliceId });
}, 60_000);

describe("student logins", () => {
  it("creates a student profile linked to the student, never staff/admin", async () => {
    await t.asSuperuser();
    const p = await t.one<{ role: string; student_id: string }>(`select role, student_id from profiles where id = $1`, [aliceLogin]);
    expect(p).toEqual({ role: "student", student_id: aliceId });
  });

  it("shows a student only their own student record and fees", async () => {
    await t.asUser(aliceLogin);
    const students = await t.all<{ id: string }>(`select id from v_students`);
    expect(students.map((s) => s.id)).toEqual([aliceId]);
    const fees = await t.all<{ student_id: string; discount_amount: string; payable: string }>(`select * from v_fee_records`);
    expect(fees.map((f) => f.student_id)).toEqual([aliceId]);
    expect(Number(fees[0].payable)).toBe(1300); // 1500 − approved ₹200 (pending ₹100 ignored)
  });

  it("shows only their own payments and approved discounts", async () => {
    await t.asUser(aliceLogin);
    const pays = await t.all<{ amount: string }>(`select amount from v_payments`);
    expect(pays.map((p) => Number(p.amount))).toEqual([500]);
    const discounts = await t.all<{ reason: string }>(`select reason from v_discounts`);
    expect(discounts.map((d) => d.reason)).toEqual(["approved one"]);
  });

  it("shows only kit they bought", async () => {
    await t.asUser(aliceLogin);
    const kit = await t.all<{ item_name: string }>(`select item_name from v_stock_transactions`);
    expect(kit.map((k) => k.item_name)).toEqual(["Cap"]);
    const items = await t.all<{ name: string }>(`select name from stock_items`);
    expect(items.map((i) => i.name)).toEqual(["Cap"]);
  });

  it("hides other people, the audit log and staff profiles", async () => {
    await t.asUser(aliceLogin);
    expect(await t.all(`select * from students where id = $1`, [bobId])).toEqual([]);
    expect(await t.all(`select * from audit_log`)).toEqual([]);
    const profiles = await t.all<{ id: string }>(`select id from profiles`);
    expect(profiles.map((p) => p.id)).toEqual([aliceLogin]);
  });

  it("cannot change anything", async () => {
    await t.asUser(aliceLogin);
    const fee = await t.one<{ id: string }>(`select id from fee_records`);
    await expect(t.db.query(`select record_payment($1, 1)`, [fee.id])).rejects.toThrow(/Not allowed/);
    await expect(t.db.query(`select generate_monthly_fees('2026-04-01')`)).rejects.toThrow(/Not allowed/);
    await expect(t.db.query(`select request_discount($1, 'fixed', 100, 'x', '2026-03-01')`, [aliceId])).rejects.toThrow(/Not allowed/);
    const upd = await t.db.query(`update students set full_name = 'Hacked' where id = $1`, [aliceId]);
    expect(upd.affectedRows ?? 0).toBe(0);
    const prof = await t.db.query(`update profiles set role = 'admin' where id = $1`, [aliceLogin]);
    expect(prof.affectedRows ?? 0).toBe(0);
  });

  it("lets staff switch the login off, which hides everything", async () => {
    await t.asUser(staff);
    await t.db.query(`select set_student_login_active($1, false)`, [aliceId]);
    await t.asUser(aliceLogin);
    expect(await t.all(`select * from v_students`)).toEqual([]);
    await t.asUser(staff);
    await t.db.query(`select set_student_login_active($1, true)`, [aliceId]);
    await t.asUser(aliceLogin);
    expect((await t.all(`select * from v_students`)).length).toBe(1);
  });

  it("allows only one login per student and keeps student/role consistent", async () => {
    await expect(t.createUser("dup@students.invalid", "Dup", { student_id: aliceId })).rejects.toThrow();
    await t.asSuperuser();
    await expect(t.db.query(`update profiles set role = 'staff' where id = $1`, [aliceLogin])).rejects.toThrow(/student_role_needs_student/);
  });

  describe("photos", () => {
    const jpeg = "/9j/4AAQSkZJRgABAQAAAQABAAD/2Q==";
    const save = (id: string, image = jpeg) => t.db.query(`select set_student_photo($1, $2)`, [id, image]);
    const seen = async () => (await t.all<{ student_id: string }>(`select student_id from student_photos`)).map((p) => p.student_id).sort();

    it("lets a student change only their own photo, and see only their own", async () => {
      await t.asUser(aliceLogin);
      await save(aliceId);
      await expect(save(bobId)).rejects.toThrow(/Not allowed/);
      await expect(t.db.query(`select remove_student_photo($1)`, [bobId])).rejects.toThrow(/Not allowed/);
      await t.asUser(staff);
      await save(bobId);
      expect(await seen()).toEqual([aliceId, bobId].sort());
      await t.asUser(aliceLogin);
      expect(await seen()).toEqual([aliceId]);
    });

    it("lets read-only users look but not change, and visitors see nothing", async () => {
      const viewer = await t.createUser("viewer@academy.test");
      await t.asUser(viewer);
      expect(await seen()).toHaveLength(2);
      await expect(save(aliceId)).rejects.toThrow(/Not allowed/);
      await t.asAnon();
      await expect(seen()).rejects.toThrow(/permission denied/);
      await expect(save(aliceId)).rejects.toThrow(/permission denied/);
    });

    it("takes only small JPEG pictures, and only through the function", async () => {
      await t.asUser(staff);
      await expect(save(aliceId, "PHNjcmlwdD4=")).rejects.toThrow(/check constraint/);
      await expect(save(aliceId, "/9j/<script>")).rejects.toThrow(/check constraint/);
      await expect(save(aliceId, "/9j/" + "A".repeat(400_000))).rejects.toThrow(/check constraint/);
      await expect(t.db.query(`update student_photos set image = image`)).rejects.toThrow(/permission denied/);
      await expect(t.db.query(`delete from student_photos`)).rejects.toThrow(/permission denied/);
    });

    it("logs who changed a photo without keeping the picture", async () => {
      await t.asUser(aliceLogin);
      await save(aliceId);
      await t.db.query(`select remove_student_photo($1)`, [aliceId]);
      expect(await seen()).toEqual([]);
      await t.asSuperuser();
      const log = await t.all<{ action: string; changed_by: string; data: string }>(
        `select action, changed_by, coalesce(old_data::text, '') || coalesce(new_data::text, '') as data
           from audit_log where table_name = 'student_photos' and row_id = $1 order by id`,
        [aliceId],
      );
      expect(log.map((l) => l.action)).toEqual(["INSERT", "UPDATE", "DELETE"]);
      expect(log.every((l) => l.changed_by === aliceLogin && l.data.includes("Alice") && !l.data.includes("/9j/"))).toBe(true);
    });
  });

  it("still gives staff the full picture", async () => {
    await t.asUser(staff);
    expect((await t.all(`select * from v_students`)).length).toBe(2);
    expect((await t.all(`select * from v_discounts`)).length).toBe(2);
  });
});
