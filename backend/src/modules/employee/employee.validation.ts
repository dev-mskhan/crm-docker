import { z } from "zod";
import { Role } from "../auth/auth.types.js";

export const inviteEmployeeSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  role: z.nativeEnum(Role).refine((value) => value !== Role.SUPER_ADMIN, {
    message: "Cannot assign super_admin role",
  }),
});

export const changeRoleSchema = z.object({
  role: z.nativeEnum(Role).refine((value) => value !== Role.SUPER_ADMIN, {
    message: "Cannot assign super_admin role",
  }),
});
