import type{ ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import logger from "../utils/logger.js";
import { ApiError } from "../utils/ApiError.js";

const { JsonWebTokenError, TokenExpiredError } = jwt;

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  logger.error({ err }, "Unhandled error");

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: err.flatten().fieldErrors,
    });
  }

  if (err instanceof mongoose.Error) {
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  if (err instanceof TokenExpiredError) {
    return res.status(401).json({
      success: false,
      message: "Token expired",
    });
  }

  if (err instanceof JsonWebTokenError) {
    return res.status(401).json({
      success: false,
      message: "Invalid token",
    });
  }

  return res.status(500).json({
    success: false,
    message: err instanceof Error ? err.message : "Internal server error",
  });
};

export default errorHandler;
