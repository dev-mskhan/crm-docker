import type { RequestHandler } from "express";
import UserService from "./user.service.js";
import type { IUserDocument } from "./user.types.js";
import { updateUserSchema } from "./user.validation.js";
import { ApiResponse } from "../../utils/ApiResponse.js";

export const listUsers: RequestHandler = async (req, res, next) => {
  try {
    const users = await UserService.listUsers(req.tenantId);
    res.json(new ApiResponse("User list retrieved", users));
  } catch (error: unknown) {
    next(error);
  }
};

export const getUserById: RequestHandler = async (req, res, next) => {
  try {
    const user = await UserService.getUserById(
      req.params.id as string,
      req.tenantId,
    );
    res.json(new ApiResponse("User retrieved", user));
  } catch (error: unknown) {
    next(error);
  }
};

export const updateUser: RequestHandler = async (req, res, next) => {
  try {
    const data = updateUserSchema.parse(req.body);
    const user = await UserService.updateUser(
      req.params.id as string,
      data as Partial<IUserDocument>,
      req.tenantId,
    );
    res.json(new ApiResponse("User updated", user));
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteUser: RequestHandler = async (req, res, next) => {
  try {
    await UserService.deleteUser(req.params.id as string, req.tenantId);
    res.json(new ApiResponse("User deleted", { id: req.params.id }));
  } catch (error: unknown) {
    next(error);
  }
};
