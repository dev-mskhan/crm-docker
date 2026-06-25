import mongoose from "mongoose";

export interface ITenant {
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ITenantDocument extends ITenant, mongoose.Document {}
