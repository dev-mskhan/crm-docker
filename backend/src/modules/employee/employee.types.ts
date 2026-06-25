import mongoose from "mongoose";
import { Role } from "../auth/auth.types.js";

export interface IEmployeeInvite {
  name: string;
  email: string;
  role: Role.COMPANY_ADMIN | Role.EMPLOYEE;
}

export interface IEmployeeDocument {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
