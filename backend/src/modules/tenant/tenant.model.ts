import mongoose from "mongoose";
import type { ITenantDocument } from "./tenant.types.js";

const tenantSchema = new mongoose.Schema<ITenantDocument>(
  {
    name: { type: String, required: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const TenantModel = mongoose.model<ITenantDocument>("Tenant", tenantSchema);

export default TenantModel;
