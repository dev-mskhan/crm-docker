import type { RequestHandler } from "express";
import TenantService from "./tenant.service.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { ApiError } from "../../utils/ApiError.js";

export const getTenantById: RequestHandler = async (req, res, next) => {
  try {
    const tenantId = req.params.id;

    if (!req.tenantId || req.tenantId !== tenantId) {
      throw new ApiError(403, "Forbidden");
    }

    const tenant = await TenantService.getTenantById(tenantId);

    if (!tenant) {
      throw new ApiError(404, "Tenant not found");
    }

    res.json(new ApiResponse("Tenant retrieved", tenant));
  } catch (error: unknown) {
    next(error);
  }
};
