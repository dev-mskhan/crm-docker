export interface CustomerActivity {
  action: string;
  performedBy: string;
  timestamp: string;
}

export interface Customer {
  _id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  status: "active" | "inactive" | "lead";
  activityTimeline: CustomerActivity[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateCustomerInput {
  name: string;
  email: string;
  phone: string;
  company?: string;
  status?: "active" | "inactive" | "lead";
}
