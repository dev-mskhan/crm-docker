import type { RequestHandler } from "express";
import EmployeeService from "./employee.service.js";
import {
  inviteEmployeeSchema,
  changeRoleSchema,
} from "./employee.validation.js";
import { ApiResponse } from "../../utils/ApiResponse.js";

export const inviteEmployee: RequestHandler = async (req, res, next) => {
  try {
    const data = inviteEmployeeSchema.parse(req.body);
    const employee = await EmployeeService.inviteEmployee(req.tenantId!, data);
    res.status(201).json(new ApiResponse("Employee invited", employee));
  } catch (error: unknown) {
    next(error);
  }
};

export const listEmployees: RequestHandler = async (req, res, next) => {
  try {
    const employees = await EmployeeService.listEmployees(req.tenantId);
    res.json(new ApiResponse("Employees retrieved", employees));
  } catch (error: unknown) {
    next(error);
  }
};

export const changeEmployeeRole: RequestHandler = async (req, res, next) => {
  try {
    const data = changeRoleSchema.parse(req.body);
    const employee = await EmployeeService.changeEmployeeRole(
      req.params.id as string,
      data.role,
      req.tenantId,
    );
    res.json(new ApiResponse("Employee role updated", employee));
  } catch (error: unknown) {
    next(error);
  }
};
