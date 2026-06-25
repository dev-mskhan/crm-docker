import mongoose from "mongoose";
import type { ICustomerDocument } from "./customer.types.js";

const activitySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { _id: false }
);

const customerSchema = new mongoose.Schema<ICustomerDocument>(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    email: { type: String },
    phone: { type: String },
    company: { type: String },
    status: {
      type: String,
      enum: ["lead", "active", "inactive"],
      default: "lead",
    },
    activityTimeline: { type: [activitySchema], default: [] },
  },
  { timestamps: true }
);

const CustomerModel = mongoose.model<ICustomerDocument>("Customer", customerSchema);

export default CustomerModel;
