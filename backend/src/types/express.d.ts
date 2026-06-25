import { Role } from "../modules/auth/auth.types.js";

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; role: Role; tenantId: string };
      tenantId?: string;
    }
  }
}
