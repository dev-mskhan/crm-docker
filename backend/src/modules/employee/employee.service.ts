import crypto from "crypto";
import UserModel from "../user/user.model.js";
import { ApiError } from "../../utils/ApiError.js";
import { Role } from "../auth/auth.types.js";
import mongoose from "mongoose";

class EmployeeService {
  public async inviteEmployee(
    tenantId: string,
    data: { name: string; email: string; role: Role },
  ): Promise<{ id: string; name: string; email: string; role: Role }> {
    const existing = await UserModel.findOne({
      email: data.email,
      tenantId,
    }).exec();
    if (existing) {
      throw new ApiError(400, "Employee email already exists");
    }

    const temporaryPassword = crypto.randomBytes(16).toString("hex");
    const user = await UserModel.create({
      tenantId: new mongoose.Types.ObjectId(tenantId),
      name: data.name,
      email: data.email,
      password: temporaryPassword,
      role: data.role,
      isVerified: true,
    });

    // enqueue invite email with credentials
    try {
      const { enqueueEmail } = await import("../../utils/emailQueue.js");
      await enqueueEmail({
        type: "inviteEmployee",
        to: user.email,
        name: user.name,
        password: temporaryPassword,
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error("Failed to enqueue invite email", err);
    }

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }

  public async listEmployees(tenantId?: string) {
    return UserModel.find(tenantId ? { tenantId } : {})
      .select("-password")
      .lean()
      .exec();
  }

  public async changeEmployeeRole(id: string, role: Role, tenantId?: string) {
    const user = await UserModel.findOneAndUpdate(
      tenantId ? { _id: id, tenantId } : { _id: id },
      { role },
      { new: true, runValidators: true },
    )
      .select("-password")
      .lean()
      .exec();

    if (!user) {
      throw new ApiError(404, "Employee not found");
    }

    return user;
  }
}

export default new EmployeeService();
