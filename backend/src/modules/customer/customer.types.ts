import mongoose from "mongoose";

export type CustomerStatus = "lead" | "active" | "inactive";

export interface ICustomerActivity {
  action: string;
  performedBy: mongoose.Types.ObjectId;
  timestamp: Date;
}

export interface ICustomer {
  tenantId: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  status: CustomerStatus;
  activityTimeline: ICustomerActivity[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ICustomerDocument extends ICustomer, mongoose.Document {}
