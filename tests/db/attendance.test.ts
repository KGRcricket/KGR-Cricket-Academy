import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type TestDb } from "./harness";

let t: TestDb;
let staff: string, viewer: string, alice: string, bob: string, aliceLogin: string;
let today: string;

type Mark = { student_id: string; status: string | null };
const save = (day: string, marks: Mark[], session = "morning") =>
  t.one<{ n: number }>(`select save_attendance($1, $2::jsonb, $3) as n`, [day, JSON.stringify(marks), session]);
const on = async (day: string) => t.all<Mark>(`select student_id, status from attendance where day = $1`, [day]);

beforeAll(async () => {
  t = await createTestDb();
  await t.createUser("admin@academy.test");
  staff = await t.createUser("staff@academy.test");
  viewer = await t.createUser("viewer@academy.test");
  await t.asSuperuser();
  await t.db.query(`update profiles set role = 'staff' where id = $1`, [staff]);
  today = (await t.one<{ d: string }>(`select academy_today()::text as d`)).d;
  await t.asUser(staff);
  const add = async (name: string) =>
    (
      await t.one<{ id: string }>(
        `insert into students (full_name, guardian_name, guardian_phone, training_type_id, join_date)
         values ($1, 'Parent', '9876543210', (select id from training_types where name = 'Regular'), '2026-01-05') returning id`,
        [name],
      )
    ).id;
  alice = await add("Alice");
  bob = await add("Bob");
  aliceLogin = await t.createUser("stu-0001@students.invalid", "Alice", { student_id: alice });
}, 60_000);

describe("attendance", () => {
  it("lets staff mark, change and clear a day, counting only real changes", async () => {
    await t.asUser(staff);
    expect((await save("2026-02-02", [{ student_id: alice, status: "present" }, { student_id: bob, status: "absent" }])).n).toBe(2);
    expect((await save("2026-02-02", [{ student_id: alice, status: "present" }, { student_id: bob, status: "present" }])).n).toBe(1);
    expect((await on("2026-02-02")).map((m) => m.status)).toEqual(["present", "present"]);
    expect((await save("2026-02-02", [{ student_id: bob, status: null }])).n).toBe(1);
    expect(await on("2026-02-02")).toEqual([{ student_id: alice, status: "present" }]);
  });

  it("refuses future days, days before joining, unknown students and other words", async () => {
    await t.asUser(staff);
    const mark = [{ student_id: alice, status: "present" }];
    await expect(t.one(`select save_attendance($1::date + 1, $2::jsonb)`, [today, JSON.stringify(mark)])).rejects.toThrow(/today or an earlier day/);
    await expect(save("2026-01-04", mark)).rejects.toThrow(/had not joined yet/);
    await expect(save("2026-02-03", [{ student_id: "00000000-0000-4000-8000-000000000000", status: "present" }])).rejects.toThrow(/Student not found/);
    await expect(save("2026-02-03", [...mark, { student_id: bob, status: "late" }])).rejects.toThrow(/check constraint/);
    expect(await on("2026-02-03")).toEqual([]); // nothing half saved
    expect((await save(today, mark)).n).toBe(1);
  });

  it("adds up each month", async () => {
    await t.asUser(staff);
    await save("2026-03-02", [{ student_id: alice, status: "present" }]);
    await save("2026-03-04", [{ student_id: alice, status: "absent" }]);
    const row = await t.one(`select present, absent, marks, session from v_attendance_months where student_id = $1 and month = '2026-03-01'`, [alice]);
    expect(row).toEqual({ present: 1, absent: 1, marks: { "2": "present", "4": "absent" }, session: "morning" });
  });

  it("keeps morning and evening apart", async () => {
    await t.asUser(staff);
    await save("2026-05-04", [{ student_id: alice, status: "present" }]);
    expect((await save("2026-05-04", [{ student_id: alice, status: "absent" }], "evening")).n).toBe(1);
    const rows = await t.all(`select session, present, absent from v_attendance_months where student_id = $1 and month = '2026-05-01' order by session`, [alice]);
    expect(rows).toEqual([
      { session: "evening", present: 0, absent: 1 },
      { session: "morning", present: 1, absent: 0 },
    ]);
    await save("2026-05-04", [{ student_id: alice, status: null }], "evening");
    expect(await on("2026-05-04")).toEqual([{ student_id: alice, status: "present" }]);
    await expect(save("2026-05-04", [{ student_id: alice, status: "present" }], "night")).rejects.toThrow(/morning or the evening/);
  });

  it("stores a student's session and shows it in the list", async () => {
    await t.asUser(staff);
    await t.db.query(`update students set session = 'both' where id = $1`, [alice]);
    expect(await t.all(`select full_name, session from v_students order by full_name`)).toEqual([
      { full_name: "Alice", session: "both" },
      { full_name: "Bob", session: null },
    ]);
    await expect(t.db.query(`update students set session = 'night' where id = $1`, [alice])).rejects.toThrow(/check constraint/);
    await t.asAnon();
    await expect(t.all(`select * from v_students`)).rejects.toThrow(/permission denied/);
  });

  it("lets read-only users look, and students see only their own; neither can mark", async () => {
    await t.asUser(staff);
    await save("2026-03-02", [{ student_id: bob, status: "present" }]);
    await t.asUser(viewer);
    expect(await on("2026-03-02")).toHaveLength(2);
    await expect(save("2026-03-02", [{ student_id: bob, status: "absent" }])).rejects.toThrow(/Not allowed/);
    await t.asUser(aliceLogin);
    expect((await on("2026-03-02")).map((m) => m.student_id)).toEqual([alice]);
    expect(new Set((await t.all<Mark>(`select student_id from v_attendance_months`)).map((m) => m.student_id))).toEqual(new Set([alice]));
    await expect(save("2026-03-04", [{ student_id: alice, status: "present" }])).rejects.toThrow(/Not allowed/);
    await t.asUser(staff);
    await expect(t.db.query(`update attendance set status = 'present'`)).rejects.toThrow(/permission denied/);
    await t.asAnon();
    await expect(on("2026-03-02")).rejects.toThrow(/permission denied/);
  });

  it("writes one activity entry per save, with names and what changed", async () => {
    await t.asUser(staff);
    await save("2026-04-01", [{ student_id: alice, status: "present" }, { student_id: bob, status: "present" }]);
    await save("2026-04-01", [{ student_id: bob, status: "absent" }]);
    await save("2026-04-01", [{ student_id: bob, status: "absent" }]); // no change, no entry
    await t.asSuperuser();
    const log = await t.all<{ action: string; old_data: Record<string, string>; new_data: Record<string, string>; changed_by: string }>(
      `select action, old_data, new_data, changed_by from audit_log where table_name = 'attendance' and row_id = '2026-04-01' order by id`,
    );
    expect(log.map((l) => l.action)).toEqual(["INSERT", "UPDATE"]);
    expect(log[1]!.old_data).toEqual({ name: "01 Apr 2026, morning", "Bob (STU-0002)": "Present" });
    expect(log[1]!.new_data).toEqual({ name: "01 Apr 2026, morning", "Bob (STU-0002)": "Absent" });
    expect(log.every((l) => l.changed_by === staff)).toBe(true);
  });
});
