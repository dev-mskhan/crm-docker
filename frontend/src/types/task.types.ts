export interface Task {
  _id: string;
  title: string;
  description?: string;
  status: "open" | "in-progress" | "completed" | "blocked";
  priority: "low" | "medium" | "high";
  dueDate?: string;
  assignedTo?: string;
  customerId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: "open" | "in-progress" | "completed" | "blocked";
  priority?: "low" | "medium" | "high";
  dueDate?: string;
  assignedTo?: string;
  customerId?: string;
}
