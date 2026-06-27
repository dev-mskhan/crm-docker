import type { RequestHandler } from "express";
import mongoose from "mongoose";
import CustomerService from "./customer.service.js";
import type { ICustomerDocument } from "./customer.types.js";
import {
  createCustomerSchema,
  updateCustomerSchema,
  activitySchema,
} from "./customer.validation.js";
import { ApiResponse } from "../../utils/ApiResponse.js";

export const listCustomers: RequestHandler = async (req, res, next) => {
  try {
    const customers = await CustomerService.listCustomers(req.tenantId);
    res.json(new ApiResponse("Customer list retrieved", customers));
  } catch (error: unknown) {
    next(error);
  }
};

export const createCustomer: RequestHandler = async (req, res, next) => {
  try {
    const data = createCustomerSchema.parse(req.body);
    const customer = await CustomerService.createCustomer(
      {
        ...data,
        createdBy: new mongoose.Types.ObjectId(req.user!.id),
      } as Partial<ICustomerDocument>,
      req.tenantId!,
    );

    res.status(201).json(new ApiResponse("Customer created", customer));
  } catch (error: unknown) {
    next(error);
  }
};

export const getCustomerById: RequestHandler = async (req, res, next) => {
  try {
    const customer = await CustomerService.getCustomerById(
      req.params.id as string,
      req.tenantId,
    );
    res.json(new ApiResponse("Customer retrieved", customer));
  } catch (error: unknown) {
    next(error);
  }
};

export const updateCustomer: RequestHandler = async (req, res, next) => {
  try {
    const data = updateCustomerSchema.parse(req.body);
    const customer = await CustomerService.updateCustomer(
      req.params.id as string,
      data as Partial<ICustomerDocument>,
      req.tenantId,
    );
    res.json(new ApiResponse("Customer updated", customer));
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteCustomer: RequestHandler = async (req, res, next) => {
  try {
    await CustomerService.deleteCustomer(req.params.id as string, req.tenantId);
    res.json(new ApiResponse("Customer deleted", { id: req.params.id }));
  } catch (error: unknown) {
    next(error);
  }
};

export const addCustomerActivity: RequestHandler = async (req, res, next) => {
  try {
    const data = activitySchema.parse(req.body);
    const customer = await CustomerService.addActivity(
      req.params.id as string,
      data.action,
      req.user!.id,
      req.tenantId,
    );
    res.json(new ApiResponse("Customer activity added", customer));
  } catch (error: unknown) {
    next(error);
  }
};
