import { z } from "zod";

const phone = z
  .string({ error: "Phone number is required" })
  .regex(/^\+?[0-9][0-9 -]{6,14}$/, "Enter a valid phone number (digits, spaces, + or -)");

export const studentSchema = z.object({
  full_name: z.string({ error: "Name is required" }).min(2, "Name is too short").max(120),
  date_of_birth: z.iso.date("Use a valid date").optional(),
  guardian_name: z.string({ error: "Parent / guardian name is required" }).min(2).max(120),
  guardian_phone: phone,
  alt_phone: phone.optional(),
  email: z.email("Enter a valid email").optional(),
  address: z.string().max(500).optional(),
  training_type_id: z.coerce.number({ error: "Choose a training type" }).int().positive("Choose a training type"),
  session: z.enum(["morning", "evening", "both"], { error: "Choose a session" }),
  fee_override: z.coerce.number().min(0, "Fee cannot be negative").optional(),
  join_date: z.iso.date("Use a valid date"),
  status: z.enum(["active", "inactive"]).default("active"),
  guardian_consent: z.literal("on").optional(),
  notes: z.string().max(1000).optional(),
});

export type StudentInput = z.infer<typeof studentSchema>;
