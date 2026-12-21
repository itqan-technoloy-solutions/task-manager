import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

// Same origin by default: in development Vite proxies /api to the server,
// in production the server serves this app and the API together.
// Set VITE_APP_BASE_URL only if the API lives on another host.
const API_URL = (import.meta.env.VITE_APP_BASE_URL || "") + "/api";

const baseQuery = fetchBaseQuery({ baseUrl: API_URL });

export const apiSlice = createApi({
  baseQuery,
  // Always show fresh data: refetch when a page opens, when the browser tab
  // regains focus and after the network comes back (other users change data).
  refetchOnMountOrArgChange: true,
  refetchOnFocus: true,
  refetchOnReconnect: true,
  tagTypes: ["Task", "User", "Team", "Client", "Project", "Finance", "Message", "Payroll"],
  endpoints: (builder) => ({}),
});
