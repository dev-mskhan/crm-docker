import { z } from "zod";

export const registerSchema = z.object({
  tenantName: z.string().min(3),
  name: z.string().min(4),
  email: z.string().email(),
  password: z.string().min(8),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});
