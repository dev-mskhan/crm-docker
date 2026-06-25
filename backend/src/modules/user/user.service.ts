import UserModel from "./user.model.js";
import type { IUserDocument } from "./user.types.js";
import { ApiError } from "../../utils/ApiError.js";
import { Role } from "../auth/auth.types.js";

class UserService {
  private buildTenantFilter(tenantId?: string) {
    return tenantId ? { tenantId } : {};
  }

  public async listUsers(tenantId?: string): Promise<Omit<IUserDocument, "password">[]> {
    const filter = this.buildTenantFilter(tenantId);
    return UserModel.find(filter).select("-password").lean().exec();
  }

  public async getUserById(id: string, tenantId?: string): Promise<Omit<IUserDocument, "password">> {
    const filter = { _id: id, ...this.buildTenantFilter(tenantId) };
    const user = await UserModel.findOne(filter).select("-password").lean().exec();

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    return user;
  }

  public async updateUser(id: string, data: Partial<IUserDocument>, tenantId?: string): Promise<Omit<IUserDocument, "password">> {
    const filter = { _id: id, ...this.buildTenantFilter(tenantId) };
    const user = await UserModel.findOneAndUpdate(filter, data, { new: true, runValidators: true })
      .select("-password")
      .lean()
      .exec();

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    return user;
  }

  public async deleteUser(id: string, tenantId?: string): Promise<void> {
    const filter = { _id: id, ...this.buildTenantFilter(tenantId) };
    const result = await UserModel.deleteOne(filter).exec();

    if (result.deletedCount !== 1) {
      throw new ApiError(404, "User not found");
    }
  }

  public async changeUserRole(id: string, role: Role, tenantId?: string): Promise<Omit<IUserDocument, "password">> {
    return this.updateUser(id, { role }, tenantId);
  }
}

export default new UserService();
