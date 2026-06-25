import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import type { IUserDocument } from "./user.types.js";
import { Role } from "../auth/auth.types.js";

const userSchema = new mongoose.Schema<IUserDocument>(
  {
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(Role), required: true },
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    verificationToken: { type: String, select: false },
    verificationTokenExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

userSchema.index({ email: 1, tenantId: 1 }, { unique: true });

userSchema.pre<IUserDocument>("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 10);
  return;
});

const UserModel = mongoose.model<IUserDocument>("User", userSchema);

export default UserModel;
