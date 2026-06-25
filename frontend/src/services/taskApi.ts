import { baseApi } from "./baseApi";
import type { Task, CreateTaskInput } from "../types/task.types";

export const taskApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getTasks: build.query<{ success: boolean; message: string; data: Task[] }, void>({
      query: () => "/tasks",
      providesTags: ["Task"],
    }),
    getTaskById: build.query<{ success: boolean; message: string; data: Task }, string>({
      query: (id) => `/tasks/${id}`,
      providesTags: ["Task"],
    }),
    createTask: build.mutation<{ success: boolean; message: string; data: Task }, CreateTaskInput>({
      query: (body) => ({ url: "/tasks", method: "POST", body }),
      invalidatesTags: ["Task"],
    }),
    updateTask: build.mutation<{ success: boolean; message: string; data: Task }, { id: string; body: Partial<CreateTaskInput> }>({
      query: ({ id, body }) => ({ url: `/tasks/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Task"],
    }),
    updateTaskStatus: build.mutation<{ success: boolean; message: string; data: Task }, { id: string; status: string }>({
      query: ({ id, status }) => ({ url: `/tasks/${id}/status`, method: "PATCH", body: { status } }),
      invalidatesTags: ["Task"],
    }),
    deleteTask: build.mutation<void, string>({
      query: (id) => ({ url: `/tasks/${id}`, method: "DELETE" }),
      invalidatesTags: ["Task"],
    }),
  }),
});

export const {
  useGetTasksQuery,
  useGetTaskByIdQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useUpdateTaskStatusMutation,
  useDeleteTaskMutation,
} = taskApi;
