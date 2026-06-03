import { z } from "zod";

export const salonClientFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  phone_number: z.string().optional(),
  email: z
    .string()
    .trim()
    .refine((v) => !v || z.string().email().safeParse(v).success, "Enter a valid email"),
  salon_notes: z.string().optional(),
});

export type SalonClientFormValues = z.infer<typeof salonClientFormSchema>;

export type SalonClientFormErrors = Partial<Record<keyof SalonClientFormValues, string>>;

export function validateSalonClientForm(
  data: SalonClientFormValues
): { success: true; data: SalonClientFormValues } | { success: false; errors: SalonClientFormErrors } {
  const result = salonClientFormSchema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors: SalonClientFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof SalonClientFormValues;
    if (key && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return { success: false, errors };
}
