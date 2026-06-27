import mongoose from "mongoose";

export enum Role {
  SUPER_ADMIN = "super_admin",
  COMPANY_ADMIN = "company_admin",
  EMPLOYEE = "employee",
}

export interface TokenPayload {
  id: string;
  role: Role;
  tenantId: string;
}

export interface AuthRegisterInput {
  tenantName: string;
  tenantSlug?: string;
  name: string;
  email: string;
  password: string;
}

export interface AuthLoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  id: string;
  name: string;
  email: string;
  role: Role;
  tenantId: string;
}
