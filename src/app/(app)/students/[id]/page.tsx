import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircleIcon, PencilIcon, PhoneIcon } from "lucide-react";
import { AttendanceCalendar, AttendanceMonths, AttendanceTotal } from "@/components/attendance-view";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { StudentPhotoButton } from "@/components/photo-editor";
import { StatCard } from "@/components/stat-card";
import { DiscountStatusBadge, FeeStatusBadge, StudentStatusBadge, VoidedBadge } from "@/components/status-badge";
import { StudentAvatar } from "@/components/student-avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FlashMessage } from "@/components/form/flash-message";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ActionFormButton } from "@/components/form/action-form-button";
import { joinSessions, sessionLabel } from "@/lib/attendance";
import { hasRole, requireRole } from "@/lib/auth";
import { BRAND_NAME } from "@/lib/brand";
import {
  currentMonthKey,
  formatDate,
  formatMoney,
  formatMonth,
  PAYMENT_MODE_LABEL,
  phoneForWhatsApp,
  STOCK_TXN_LABEL,
  todayISO,
} from "@/lib/format";
import { loadPhotoUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";
import { AddFeeRecordDialog, RecordPaymentDialog } from "../../fees/fee-dialogs";
import { RequestDiscountDialog } from "../../discounts/discount-dialogs";
import { RecordStockTxnDialog } from "../../stock/stock-dialogs";
import { setStudentStatus } from "../actions";
import { StudentLoginCard } from "./student-login-card";
import { loginIdFromEmail } from "../student-login";

export const metadata: Metadata = { title: "Student" };

export default async function StudentPage({ params, searchParams }: PageProps<"/students/[id]">) {
  const session = await requireRole("viewer");
  const isStaff = hasRole(session, "staff");
  const isAdmin = hasRole(session, "admin");
  const { id } = await params;
  const sp = await searchParams;

  const supabase = await createClient();
  const [{ data: student }, { data: fees }, { data: payments }, { data: discounts }, { data: stock }, { data: items }, { data: login }, photos, { data: marks }] = await Promise.all([
    supabase.from("v_students").select("*").eq("id", id).maybeSingle(),
    supabase.from("v_fee_records").select("*").eq("student_id", id).order("fee_month", { ascending: false }),
    supabase.from("v_payments").select("*").eq("student_id", id).order("paid_on", { ascending: false }).limit(50),
    supabase.from("v_discounts").select("*").eq("student_id", id).order("requested_at", { ascending: false }),
    supabase.from("v_stock_transactions").select("*").eq("student_id", id).order("txn_date", { ascending: false }).limit(50),
    isStaff
      ? supabase.from("v_stock_items").select("id, name, unit, balance, sale_price, cost_price").eq("active", true).order("name")
      : Promise.resolve({ data: [] as { id: string; name: string; unit: string; balance: number; sale_price: number | null; cost_price: number | null }[] }),
    supabase.from("profiles").select("active, email").eq("student_id", id).maybeSingle(),
    loadPhotoUrls(id),
    supabase.from("v_attendance_months").select("*").eq("student_id", id).order("month", { ascending: false }).limit(14),
  ]);
  if (!student) notFound();

  const photo = photos.get(id) ?? null;
  const today = todayISO();
  const month = currentMonthKey();
  const attendance = joinSessions(marks ?? []).slice(0, 7);
  const thisMonth = attendance.find((a) => a.month.startsWith(month));
  const self = [{ id: student.id, label: `${student.full_name} (${student.student_code})` }];
  const liveFees = (fees ?? []).filter((f) => f.status !== "void");
  const totalPaid = liveFees.reduce((s, f) => s + Number(f.amount_paid), 0);
  const unpaid = liveFees.filter((f) => f.status === "unpaid" || f.status === "partial");

  const reminder =
    student.outstanding > 0
      ? `https://wa.me/${phoneForWhatsApp(student.guardian_phone)}?text=${encodeURIComponent(
          `Dear ${student.guardian_name}, this is a reminder from ${BRAND_NAME} that ${formatMoney(
            student.outstanding,
          )} is pending for ${student.full_name} (${unpaid.map((f) => formatMonth(f.fee_month)).join(", ")}). Thank you.`,
        )}`
      : null;

  return (
    <>
      {sp.created ? (
        <FlashMessage param="created" message={`${student.full_name} added with ID ${student.student_code}. You can add this month's fee below.`} />
      ) : null}
      {sp.updated ? <FlashMessage param="updated" message={`${student.full_name} updated.`} /> : null}
      {sp.login === "1" ? (
        <Alert className="mb-4">
          <AlertDescription>
            Student login created. They sign in with Login ID{" "}
            <strong className="font-mono">{login ? loginIdFromEmail(login.email) ?? student.student_code : student.student_code}</strong> and the
            password you set.
          </AlertDescription>
        </Alert>
      ) : null}
      {typeof sp.login_error === "string" ? (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>
            The student was saved, but the login could not be created: {sp.login_error} You can try again from the Student login card below.
          </AlertDescription>
        </Alert>
      ) : null}

      <BackLink href="/students">Students</BackLink>
      <PageHeader
        title={student.full_name}
        media={
          isStaff ? (
            <StudentPhotoButton studentId={student.id} name={student.full_name} photo={photo} className="size-22" />
          ) : (
            <StudentAvatar name={student.full_name} photo={photo} className="size-20 text-2xl" />
          )
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{student.student_code}</span>·<span>{student.training_type}</span>·<span>{sessionLabel(student.session)}</span>·<StudentStatusBadge status={student.status} />
          </span>
        }
        actions={
          <>
            <a href={`tel:${student.guardian_phone.replace(/\s/g, "")}`} className={buttonVariants({ variant: "outline" })}>
              <PhoneIcon /> Call
            </a>
            {reminder ? (
              <a href={reminder} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                <MessageCircleIcon /> WhatsApp reminder
              </a>
            ) : null}
            {isStaff ? (
              <>
                <Link href={`/students/${student.id}/edit`} className={buttonVariants({ variant: "outline" })}>
                  <PencilIcon /> Edit
                </Link>
                <ActionFormButton
                  action={setStudentStatus}
                  fields={{ id: student.id, status: student.status === "active" ? "inactive" : "active" }}
                  variant="outline"
                  confirm={
                    student.status === "active"
                      ? "Has this student left? They will be marked inactive and will not get new monthly fees."
                      : undefined
                  }
                >
                  {student.status === "active" ? "Mark inactive" : "Re-activate"}
                </ActionFormButton>
              </>
            ) : null}
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Monthly fee" value={formatMoney(student.monthly_fee)} hint={student.fee_override != null ? "Special fee for this student" : "Normal fee"} />
        <StatCard
          label="Fees due"
          value={formatMoney(student.outstanding)}
          tone={student.outstanding > 0 ? "bad" : "good"}
          hint={student.unpaid_months ? `${student.unpaid_months} ${student.unpaid_months === 1 ? "month" : "months"} not fully paid` : "All paid up"}
        />
        <StatCard label="Total paid" value={formatMoney(totalPaid)} hint={`For ${liveFees.length} ${liveFees.length === 1 ? "month" : "months"}`} />
        <StatCard label="Joined" value={formatDate(student.join_date)} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">Parent / guardian</dt>
              <dd>{student.guardian_name}</dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{student.guardian_phone}</dd>
              {student.alt_phone ? (
                <>
                  <dt className="text-muted-foreground">Other phone</dt>
                  <dd>{student.alt_phone}</dd>
                </>
              ) : null}
              {student.email ? (
                <>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-all">{student.email}</dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">Date of birth</dt>
              <dd>{formatDate(student.date_of_birth)}</dd>
              {student.address ? (
                <>
                  <dt className="text-muted-foreground">Address</dt>
                  <dd>{student.address}</dd>
                </>
              ) : null}
              <dt className="text-muted-foreground">Consent</dt>
              <dd>{student.guardian_consent ? "Recorded" : <span className="text-amber-700">Not recorded</span>}</dd>
              {student.notes ? (
                <>
                  <dt className="text-muted-foreground">Notes</dt>
                  <dd className="whitespace-pre-wrap">{student.notes}</dd>
                </>
              ) : null}
            </dl>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>Monthly fees</CardTitle>
            {isStaff ? (
              <AddFeeRecordDialog
                students={self}
                defaultStudentId={student.id}
                defaultMonth={month}
                trigger={<Button size="sm" variant="outline">Add one fee</Button>}
              />
            ) : null}
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead className="text-right @max-lg/table:hidden">Fee</TableHead>
                  <TableHead className="text-right @max-lg/table:hidden">Paid</TableHead>
                  <TableHead className="text-right">Due</TableHead>
                  <TableHead className="@max-lg/table:hidden">Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(fees ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-16 text-center text-muted-foreground">
                      No fees yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  (fees ?? []).map((f) => (
                    <TableRow key={f.id} className={f.status === "void" ? "opacity-60" : undefined}>
                      <TableCell>
                        <Link href={`/fees/${f.id}`} className="font-medium hover:underline">
                          {formatMonth(f.fee_month)}
                        </Link>
                        {f.discount_amount > 0 ? (
                          <span className="block text-xs text-muted-foreground">−{formatMoney(f.discount_amount)} discount</span>
                        ) : null}
                        <span className="mt-1 block @lg/table:hidden">
                          <FeeStatusBadge status={f.status} />
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums @max-lg/table:hidden">{formatMoney(f.payable)}</TableCell>
                      <TableCell className="text-right tabular-nums @max-lg/table:hidden">{formatMoney(f.amount_paid)}</TableCell>
                      <TableCell className="text-right tabular-nums">{f.status === "void" ? "—" : formatMoney(f.outstanding)}</TableCell>
                      <TableCell className="@max-lg/table:hidden">
                        <FeeStatusBadge status={f.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        {isStaff && f.status !== "void" && f.outstanding > 0 ? (
                          <RecordPaymentDialog
                            fee={{ id: f.id, outstanding: f.outstanding, fee_month: f.fee_month, student_name: student.full_name }}
                            today={today}
                            trigger={<Button size="sm">Take payment</Button>}
                          />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Receipts</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Receipt</TableHead>
                  <TableHead className="@max-lg/table:hidden">Date</TableHead>
                  <TableHead className="@max-lg/table:hidden">For</TableHead>
                  <TableHead className="@max-lg/table:hidden">Paid by</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(payments ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-16 text-center text-muted-foreground">
                      No payments yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  (payments ?? []).map((p) => (
                    <TableRow key={p.id} className={p.voided ? "opacity-60" : undefined}>
                      <TableCell>
                        <Link href={`/fees/receipt/${p.id}`} className="hover:underline">
                          {p.receipt_no}
                        </Link>{" "}
                        <span className="block text-muted-foreground @lg/table:hidden">{formatDate(p.paid_on)}</span>
                        {p.voided ? <VoidedBadge /> : null}
                      </TableCell>
                      <TableCell className="@max-lg/table:hidden">{formatDate(p.paid_on)}</TableCell>
                      <TableCell className="@max-lg/table:hidden">{formatMonth(p.fee_month)}</TableCell>
                      <TableCell className="@max-lg/table:hidden">{PAYMENT_MODE_LABEL[p.mode] ?? p.mode}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatMoney(p.amount)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>Discounts</CardTitle>
            {isStaff ? (
              <RequestDiscountDialog
                students={self}
                defaultStudentId={student.id}
                defaultMonth={month}
                isAdmin={isAdmin}
                trigger={<Button size="sm" variant="outline">{isAdmin ? "Add discount" : "Request discount"}</Button>}
              />
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-3">
            {(discounts ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No discounts.</p>
            ) : (
              (discounts ?? []).map((d) => (
                <div key={d.id} className="grid gap-1 rounded-lg border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {d.discount_type === "percent" ? `${d.value}%` : formatMoney(d.value)} off
                    </span>
                    <DiscountStatusBadge status={d.status} />
                  </div>
                  <span className="text-muted-foreground">
                    {d.from_month === d.to_month ? formatMonth(d.from_month) : `${formatMonth(d.from_month)} – ${formatMonth(d.to_month)}`}
                  </span>
                  <span>{d.reason}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>Attendance in {formatMonth(`${month}-01`)}</CardTitle>
            <Link href="/attendance/month" className={buttonVariants({ variant: "outline", size: "sm" })}>
              Open the register
            </Link>
          </CardHeader>
          <CardContent className="grid gap-x-10 gap-y-6 lg:grid-cols-2">
            <AttendanceCalendar month={month} marks={thisMonth?.marks ?? {}} today={today} session={student.session} />
            <div className="grid content-start gap-6">
              <AttendanceTotal present={thisMonth?.present ?? 0} absent={thisMonth?.absent ?? 0} />
              {attendance.length ? (
                <div>
                  <h3 className="text-base font-semibold">Month by month</h3>
                  <AttendanceMonths rows={attendance} />
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <StudentLoginCard
          studentId={student.id}
          studentCode={student.student_code}
          login={login ? { active: login.active, loginId: loginIdFromEmail(login.email) ?? student.student_code } : null}
          canManage={isStaff}
        />

        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>Kit given or sold</CardTitle>
            {isStaff ? (
              <RecordStockTxnDialog
                items={items ?? []}
                students={self}
                defaultStudentId={student.id}
                defaultType="sale"
                isAdmin={isAdmin}
                today={today}
                trigger={<Button size="sm" variant="outline">Give or sell item</Button>}
              />
            ) : null}
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="@max-lg/table:hidden">Date</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead className="@max-lg/table:hidden">Type</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(stock ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-16 text-center text-muted-foreground">
                      Nothing given or sold to this student.
                    </TableCell>
                  </TableRow>
                ) : (
                  (stock ?? []).map((x) => (
                    <TableRow key={x.id} className={x.voided ? "opacity-60" : undefined}>
                      <TableCell className="@max-lg/table:hidden">{formatDate(x.txn_date)}</TableCell>
                      <TableCell>
                        <Link href={`/stock/${x.item_id}`} className="hover:underline">
                          {x.item_name}
                        </Link>{" "}
                        <span className="block text-muted-foreground @lg/table:hidden">{formatDate(x.txn_date)}</span>
                        {x.voided ? <VoidedBadge /> : null}
                      </TableCell>
                      <TableCell className="@max-lg/table:hidden">{STOCK_TXN_LABEL[x.txn_type] ?? x.txn_type}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {Math.abs(x.qty_change)} {x.unit}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {x.txn_type === "sale" && x.unit_price != null ? formatMoney(Math.abs(x.qty_change) * x.unit_price) : "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
