import { z } from "zod";

export const createCustomerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  company: z.string().optional(),
  status: z.enum(["lead", "active", "inactive"]).optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

export const activitySchema = z.object({
  action: z.string().min(1),
});
