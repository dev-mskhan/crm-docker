import CustomerModel from "./customer.model.js";
import type { ICustomerDocument } from "./customer.types.js";
import { ApiError } from "../../utils/ApiError.js";
import { getOrSet, redisClient } from "../../config/redis.js";
import mongoose from "mongoose";

class CustomerService {
  private buildFilter(tenantId?: string) {
    return tenantId ? { tenantId } : {};
  }

  public async listCustomers(tenantId?: string): Promise<ICustomerDocument[]> {
    if (!tenantId) {
      return CustomerModel.find().lean().exec();
    }

    return getOrSet<ICustomerDocument[]>(`customers:${tenantId}`, 300, async () => {
      return CustomerModel.find({ tenantId }).lean().exec();
    });
  }

  public async createCustomer(data: Partial<ICustomerDocument>, tenantId: string): Promise<ICustomerDocument> {
    if (!tenantId) {
      throw new ApiError(400, "Tenant ID is required");
    }

    const customer = await CustomerModel.create({ ...data, tenantId });
    await redisClient.del(`customers:${tenantId}`);
    return customer;
  }

  public async getCustomerById(id: string, tenantId?: string): Promise<ICustomerDocument> {
    const filter = { _id: id, ...this.buildFilter(tenantId) };
    const customer = await CustomerModel.findOne(filter).lean().exec();

    if (!customer) {
      throw new ApiError(404, "Customer not found");
    }

    return customer;
  }

  public async updateCustomer(id: string, data: Partial<ICustomerDocument>, tenantId?: string): Promise<ICustomerDocument> {
    const filter = { _id: id, ...this.buildFilter(tenantId) };
    const customer = await CustomerModel.findOneAndUpdate(filter, data, { new: true, runValidators: true }).lean().exec();

    if (!customer) {
      throw new ApiError(404, "Customer not found");
    }

    if (tenantId) {
      await redisClient.del(`customers:${tenantId}`);
    }

    return customer;
  }

  public async deleteCustomer(id: string, tenantId?: string): Promise<void> {
    const filter = { _id: id, ...this.buildFilter(tenantId) };
    const result = await CustomerModel.deleteOne(filter).exec();

    if (result.deletedCount !== 1) {
      throw new ApiError(404, "Customer not found");
    }

    if (tenantId) {
      await redisClient.del(`customers:${tenantId}`);
    }
  }

  public async addActivity(id: string, action: string, userId: string, tenantId?: string): Promise<ICustomerDocument> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, "Invalid customer ID");
    }

    const filter = { _id: id, ...this.buildFilter(tenantId) };
    const customer = await CustomerModel.findOne(filter).exec();

    if (!customer) {
      throw new ApiError(404, "Customer not found");
    }

    customer.activityTimeline.push({
      action,
      performedBy: new mongoose.Types.ObjectId(userId),
      timestamp: new Date(),
    });

    await customer.save();

    if (tenantId) {
      await redisClient.del(`customers:${tenantId}`);
    }

    return customer;
  }
}

export default new CustomerService();
