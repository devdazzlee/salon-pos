import { z } from "zod";

export const salonServiceFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  price: z
    .number({ message: "Enter a valid price" })
    .positive("Price must be greater than 0"),
  duration_minutes: z
    .number({ message: "Enter duration in minutes" })
    .int("Duration must be a whole number")
    .min(15, "Duration must be at least 15 minutes"),
  commission_rate: z
    .number({ message: "Enter commission percentage" })
    .min(0, "Commission cannot be negative")
    .max(100, "Commission cannot exceed 100%"),
});

export type SalonServiceFormValues = z.infer<typeof salonServiceFormSchema>;

/** Raw form state — numeric fields stay as strings so inputs can be cleared while typing. */
export type SalonServiceFormInput = {
  name: string;
  price: string;
  duration_minutes: string;
  commission_rate: string;
};

export type SalonServiceFormErrors = Partial<Record<keyof SalonServiceFormValues, string>>;

function parseNumericField(value: string): number {
  const trimmed = value.trim();
  if (trimmed === "") return Number.NaN;
  return Number(trimmed);
}

export function validateSalonServiceForm(
  data: SalonServiceFormInput
): { success: true; data: SalonServiceFormValues } | { success: false; errors: SalonServiceFormErrors } {
  const result = salonServiceFormSchema.safeParse({
    name: data.name,
    price: parseNumericField(data.price),
    duration_minutes: parseNumericField(data.duration_minutes),
    commission_rate: parseNumericField(data.commission_rate),
  });
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors: SalonServiceFormErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof SalonServiceFormValues;
    if (key && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return { success: false, errors };
}
