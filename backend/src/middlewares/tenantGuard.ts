import type { RequestHandler } from "express";
import { Role } from "../modules/auth/auth.types.js";
import { ApiError } from "../utils/ApiError.js";

const tenantGuard: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, "Authentication required"));
  }

  if (req.user.role !== Role.SUPER_ADMIN) {
    req.tenantId = req.user.tenantId;
  }

  next();
};

export default tenantGuard;
