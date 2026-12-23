import { z } from "zod";

/** Short list on purpose — most academies are in India. */
export const TIMEZONES = [
  { value: "Asia/Kolkata", label: "India (Asia/Kolkata)" },
  { value: "Asia/Dubai", label: "UAE (Asia/Dubai)" },
  { value: "Asia/Colombo", label: "Sri Lanka (Asia/Colombo)" },
  { value: "Asia/Dhaka", label: "Bangladesh (Asia/Dhaka)" },
  { value: "Asia/Kathmandu", label: "Nepal (Asia/Kathmandu)" },
  { value: "Asia/Singapore", label: "Singapore (Asia/Singapore)" },
  { value: "Europe/London", label: "UK (Europe/London)" },
] as const;

export const ROLES = [
  { value: "admin", label: "Admin", hint: "Everything, including settings, users and discount approval" },
  { value: "staff", label: "Staff", hint: "Add students, record fees, payments and stock" },
  { value: "viewer", label: "View only", hint: "Can look, cannot change anything" },
] as const;

const role = z.enum(["admin", "staff", "viewer"], { error: "Choose a role" });
const password = z
  .string({ error: "Password is required" })
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer");

export const academySchema = z.object({
  academy_name: z.string({ error: "Academy name is required" }).min(2, "Name is too short").max(80),
  fee_due_day: z.coerce
    .number({ error: "Enter a day between 1 and 28" })
    .int("Enter a whole number")
    .min(1, "Enter a day between 1 and 28")
    .max(28, "Enter a day between 1 and 28"),
  receipt_prefix: z
    .string({ error: "Receipt prefix is required" })
    .transform((v) => v.toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{1,8}$/, "Use up to 8 letters (A–Z) or digits, no spaces")),
  timezone: z.enum(TIMEZONES.map((t) => t.value) as [string, ...string[]], { error: "Choose a timezone" }),
});

export const trainingTypeSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string({ error: "Name is required" }).min(2, "Name is too short").max(40, "Keep the name under 40 characters"),
  monthly_fee: z.coerce
    .number({ error: "Enter the monthly fee" })
    .min(0, "Fee cannot be negative")
    .max(10000000, "That fee looks too large"),
  description: z.string().max(200).optional(),
  active: z.literal("on").optional(),
});

export const updateUserSchema = z.object({
  id: z.uuid("Unknown user"),
  role,
  active: z.enum(["true", "false"]),
});

export const createUserSchema = z.object({
  email: z.email("Enter a valid email"),
  full_name: z.string({ error: "Name is required" }).min(2, "Name is too short").max(120),
  role,
  password,
});

export const resetPasswordSchema = z.object({
  id: z.uuid("Unknown user"),
  password,
});
