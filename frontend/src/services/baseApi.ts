import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { setUser, clearUser } from "../features/auth/authSlice";
import type { RootState } from "../app/store";

const baseQuery = fetchBaseQuery({
  baseUrl: "/api",
  credentials: "include",
  prepareHeaders: (headers) => {
    headers.set("Accept", "application/json");
    return headers;
  },
});

const baseQueryWithReauth = async (args: any, api: any, extraOptions: any) => {
  let result = await baseQuery(args, api, extraOptions);

  if (result.error?.status === 401) {
    const refreshResult = await baseQuery({ url: "/auth/refresh", method: "POST" }, api, extraOptions);

    if (refreshResult.data) {
      api.dispatch(setUser((refreshResult.data as any).data));
      result = await baseQuery(args, api, extraOptions);
    } else {
      api.dispatch(clearUser());
      window.location.assign("/login");
    }
  }

  return result;
};

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["User", "Customer", "Task", "Employee"],
  endpoints: () => ({}),
});
