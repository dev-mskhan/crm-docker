import type { RequestHandler } from "express";
import mongoose from "mongoose";
import TaskService from "./task.service.js";
import type { ITaskDocument } from "./task.types.js";
import {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from "./task.validation.js";
import { ApiResponse } from "../../utils/ApiResponse.js";

export const listTasks: RequestHandler = async (req, res, next) => {
  try {
    const tasks = await TaskService.listTasks(req.tenantId);
    res.json(new ApiResponse("Task list retrieved", tasks));
  } catch (error: unknown) {
    next(error);
  }
};

export const createTask: RequestHandler = async (req, res, next) => {
  try {
    const data = createTaskSchema.parse(req.body);
    const task = await TaskService.createTask(
      {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
        createdBy: new mongoose.Types.ObjectId(req.user!.id),
      } as unknown as Partial<ITaskDocument>,
      req.tenantId!,
    );

    res.status(201).json(new ApiResponse("Task created", task));
  } catch (error: unknown) {
    next(error);
  }
};

export const getTaskById: RequestHandler = async (req, res, next) => {
  try {
    const task = await TaskService.getTaskById(
      req.params.id as string,
      req.tenantId,
    );
    res.json(new ApiResponse("Task retrieved", task));
  } catch (error: unknown) {
    next(error);
  }
};

export const updateTask: RequestHandler = async (req, res, next) => {
  try {
    const data = updateTaskSchema.parse(req.body);
    const task = await TaskService.updateTask(
      req.params.id as string,
      data as unknown as Partial<ITaskDocument>,
      req.tenantId,
    );
    res.json(new ApiResponse("Task updated", task));
  } catch (error: unknown) {
    next(error);
  }
};

export const updateTaskStatus: RequestHandler = async (req, res, next) => {
  try {
    const data = updateTaskStatusSchema.parse(req.body);
    const task = await TaskService.changeTaskStatus(
      req.params.id as string,
      data.status,
      req.tenantId,
    );
    res.json(new ApiResponse("Task status updated", task));
  } catch (error: unknown) {
    next(error);
  }
};

export const deleteTask: RequestHandler = async (req, res, next) => {
  try {
    await TaskService.deleteTask(req.params.id as string, req.tenantId);
    res.json(new ApiResponse("Task deleted", { id: req.params.id }));
  } catch (error: unknown) {
    next(error);
  }
};
