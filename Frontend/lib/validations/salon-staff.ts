import { z } from "zod";

export const salonStaffFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email"),
  phone_number: z.string().optional(),
  employee_type_id: z.string().optional(),
  join_date: z.date().nullable().optional(),
});

export type SalonStaffFormValues = z.infer<typeof salonStaffFormSchema>;

export type SalonStaffFormErrors = Partial<Record<keyof SalonStaffFormValues, string>>;

export function validateSalonStaffForm(
  data: SalonStaffFormValues
): { success: true; data: SalonStaffFormValues } | { success: false; errors: SalonStaffFormErrors } {
  const result = salonStaffFormSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors: SalonStaffFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof SalonStaffFormValues;
    if (key && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return { success: false, errors };
}

export function buildSalonStaffApiPayload(data: SalonStaffFormValues) {
  const payload: Record<string, string> = {
    name: data.name.trim(),
    email: data.email.trim(),
  };
  if (data.phone_number?.trim()) payload.phone_number = data.phone_number.trim();
  if (data.employee_type_id) payload.employee_type_id = data.employee_type_id;
  if (data.join_date) payload.join_date = data.join_date.toISOString();
  return payload;
}
