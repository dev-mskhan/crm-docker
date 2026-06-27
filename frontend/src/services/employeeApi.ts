import { baseApi } from "./baseApi";
import type { AuthUser, Role } from "../types/auth.types";

export const employeeApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getEmployees: build.query<
      { success: boolean; message: string; data: AuthUser[] },
      void
    >({
      query: () => "/employees",
      providesTags: ["Employee"],
    }),

    inviteEmployee: build.mutation<
      { success: boolean; message: string; data: AuthUser },
      { name: string; email: string; role: Role }
    >({
      query: (body) => ({ url: "/employees/invite", method: "POST", body }),
      invalidatesTags: ["Employee"],
    }),

    changeEmployeeRole: build.mutation<
      { success: boolean; message: string; data: AuthUser },
      { id: string; role: Role }
    >({
      query: ({ id, role }) => ({
        url: `/employees/${id}/role`,
        method: "PATCH",
        body: { role },
      }),
      invalidatesTags: ["Employee"],
    }),
  }),
});

export const {
  useGetEmployeesQuery,
  useInviteEmployeeMutation,
  useChangeEmployeeRoleMutation,
} = employeeApi;
