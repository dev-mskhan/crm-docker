import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().min(2, "Enter your name."),
  email: z.string().email("Enter a valid email."),
  phone: z.string().min(11, "Enter a valid phone number."),
  company: z.string().optional(),
  status: z.enum(["lead", "active", "inactive"]).optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const activitySchema = z.object({
  action: z.string().min(1),
});
