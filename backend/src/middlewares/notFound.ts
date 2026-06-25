import type { RequestHandler } from "express";
import { ApiError } from "../utils/ApiError.js";

const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new ApiError(404, "Resource not found"));
};

export default notFoundHandler;
