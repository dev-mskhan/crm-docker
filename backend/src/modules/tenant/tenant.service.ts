import TenantModel from "./tenant.model.js";
import type { ITenantDocument } from "./tenant.types.js";
import { ApiError } from "../../utils/ApiError.js";

class TenantService {
  public async createTenant(name: string, slug: string): Promise<ITenantDocument> {
    const existing = await TenantModel.findOne({ $or: [{ name }, { slug }] }).exec();

    if (existing) {
      throw new ApiError(400, "Tenant name or slug already exists");
    }

    const tenant = await TenantModel.create({ name, slug });
    return tenant;
  }

  public async getTenantById(id: string): Promise<ITenantDocument | null> {
    return TenantModel.findById(id).exec();
  }
}

export default new TenantService();
