import mongoose from "mongoose";
import TaskModel from "./task.model.js";
import type { ITaskDocument, TaskStatus } from "./task.types.js";
import { ApiError } from "../../utils/ApiError.js";

class TaskService {
  private buildFilter(tenantId?: string) {
    return tenantId ? { tenantId } : {};
  }

  public async listTasks(tenantId?: string): Promise<ITaskDocument[]> {
    return TaskModel.find(this.buildFilter(tenantId)).lean().exec();
  }

  public async createTask(data: Partial<ITaskDocument>, tenantId: string): Promise<ITaskDocument> {
    if (!tenantId) {
      throw new ApiError(400, "Tenant ID is required");
    }

    const task = await TaskModel.create({ ...data, tenantId });
    return task;
  }

  public async getTaskById(id: string, tenantId?: string): Promise<ITaskDocument> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, "Invalid task ID");
    }

    const task = await TaskModel.findOne({ _id: id, ...this.buildFilter(tenantId) }).lean().exec();

    if (!task) {
      throw new ApiError(404, "Task not found");
    }

    return task;
  }

  public async updateTask(id: string, data: Partial<ITaskDocument>, tenantId?: string): Promise<ITaskDocument> {
    const task = await TaskModel.findOneAndUpdate({ _id: id, ...this.buildFilter(tenantId) }, data, {
      new: true,
      runValidators: true,
    })
      .lean()
      .exec();

    if (!task) {
      throw new ApiError(404, "Task not found");
    }

    return task;
  }

  public async changeTaskStatus(id: string, status: TaskStatus, tenantId?: string): Promise<ITaskDocument> {
    const task = await TaskModel.findOneAndUpdate(
      { _id: id, ...this.buildFilter(tenantId) },
      { status },
      { new: true, runValidators: true }
    )
      .lean()
      .exec();

    if (!task) {
      throw new ApiError(404, "Task not found");
    }

    return task;
  }

  public async deleteTask(id: string, tenantId?: string): Promise<void> {
    const result = await TaskModel.deleteOne({ _id: id, ...this.buildFilter(tenantId) }).exec();

    if (result.deletedCount !== 1) {
      throw new ApiError(404, "Task not found");
    }
  }
}

export default new TaskService();
