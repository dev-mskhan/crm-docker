export interface Customer {
  _id: string;
  name: string;
  company: string;
  email: string;
  phone?: string;
  address?: string;
  status: "active" | "inactive" | "lead";
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerInput {
  name: string;
  company: string;
  email: string;
  phone?: string;
  address?: string;
  status?: "active" | "inactive" | "lead";
}
