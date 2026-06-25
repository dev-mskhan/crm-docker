import { baseApi } from "./baseApi";
import type { Customer, CreateCustomerInput } from "../types/customer.types";

export const customerApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getCustomers: build.query<{ success: boolean; message: string; data: Customer[] }, void>({
      query: () => "/customers",
      providesTags: ["Customer"],
    }),
    getCustomerById: build.query<{ success: boolean; message: string; data: Customer }, string>({
      query: (id) => `/customers/${id}`,
      providesTags: ["Customer"],
    }),
    createCustomer: build.mutation<{ success: boolean; message: string; data: Customer }, CreateCustomerInput>({
      query: (body) => ({ url: "/customers", method: "POST", body }),
      invalidatesTags: ["Customer"],
    }),
    updateCustomer: build.mutation<{ success: boolean; message: string; data: Customer }, { id: string; body: Partial<CreateCustomerInput> }>({
      query: ({ id, body }) => ({ url: `/customers/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Customer"],
    }),
    deleteCustomer: build.mutation<void, string>({
      query: (id) => ({ url: `/customers/${id}`, method: "DELETE" }),
      invalidatesTags: ["Customer"],
    }),
    addCustomerActivity: build.mutation<{ success: boolean; message: string; data: Customer }, { id: string; action: string }>({
      query: ({ id, action }) => ({ url: `/customers/${id}/activity`, method: "POST", body: { action } }),
      invalidatesTags: ["Customer"],
    }),
  }),
});

export const {
  useGetCustomersQuery,
  useGetCustomerByIdQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useAddCustomerActivityMutation,
} = customerApi;
