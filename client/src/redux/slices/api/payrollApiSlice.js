import { apiSlice } from "../apiSlice";

const P = "/payroll";
const mutation = (builder, query) =>
  builder.mutation({ query, invalidatesTags: ["Payroll"] });

export const payrollApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getPayProfiles: builder.query({
      query: () => ({ url: `${P}/profiles`, credentials: "include" }),
      providesTags: ["Payroll"],
    }),
    savePayProfile: mutation(builder, ({ userId, ...body }) => ({
      url: `${P}/profiles/${userId}`, method: "PUT", body, credentials: "include",
    })),
    getPayrollRuns: builder.query({
      query: () => ({ url: `${P}/runs`, credentials: "include" }),
      providesTags: ["Payroll"],
    }),
    getPayrollRun: builder.query({
      query: (id) => ({ url: `${P}/runs/${id}`, credentials: "include" }),
      providesTags: ["Payroll"],
    }),
    createPayrollRun: mutation(builder, (period) => ({
      url: `${P}/runs`, method: "POST", body: { period }, credentials: "include",
    })),
    refreshPayrollRun: mutation(builder, (id) => ({
      url: `${P}/runs/${id}/refresh`, method: "POST", credentials: "include",
    })),
    updatePayrollItem: mutation(builder, ({ runId, itemId, ...body }) => ({
      url: `${P}/runs/${runId}/items/${itemId}`, method: "PUT", body, credentials: "include",
    })),
    removePayrollItem: mutation(builder, ({ runId, itemId }) => ({
      url: `${P}/runs/${runId}/items/${itemId}`, method: "DELETE", credentials: "include",
    })),
    submitPayrollRun: mutation(builder, (id) => ({
      url: `${P}/runs/${id}/submit`, method: "PUT", credentials: "include",
    })),
    reviewPayrollRun: mutation(builder, ({ id, decision, note }) => ({
      url: `${P}/runs/${id}/review`, method: "PUT", body: { decision, note }, credentials: "include",
    })),
    payPayrollRun: builder.mutation({
      query: ({ id, date }) => ({ url: `${P}/runs/${id}/pay`, method: "PUT", body: { date }, credentials: "include" }),
      invalidatesTags: ["Payroll", "Finance"],
    }),
    deletePayrollRun: mutation(builder, (id) => ({
      url: `${P}/runs/${id}`, method: "DELETE", credentials: "include",
    })),
    getMyPayslips: builder.query({
      query: () => ({ url: `${P}/my-payslips`, credentials: "include" }),
      providesTags: ["Payroll"],
    }),
  }),
});

export const {
  useGetPayProfilesQuery,
  useSavePayProfileMutation,
  useGetPayrollRunsQuery,
  useGetPayrollRunQuery,
  useCreatePayrollRunMutation,
  useRefreshPayrollRunMutation,
  useUpdatePayrollItemMutation,
  useRemovePayrollItemMutation,
  useSubmitPayrollRunMutation,
  useReviewPayrollRunMutation,
  usePayPayrollRunMutation,
  useDeletePayrollRunMutation,
  useGetMyPayslipsQuery,
} = payrollApiSlice;
