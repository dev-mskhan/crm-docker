import type { RequestHandler } from "express";
import { Role } from "../modules/auth/auth.types.js";
import { ApiError } from "../utils/ApiError.js";

const authorize = (...roles: Role[]): RequestHandler => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "Forbidden"));
    }

    next();
  };
};

export default authorize;
