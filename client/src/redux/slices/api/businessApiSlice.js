import { apiSlice, crudEndpoints, qs } from "./crudApi";

// Clients, projects, finance and reports.
export const businessApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => {
    const c = crudEndpoints(builder, { url: "/client", tag: "Client", invalidates: ["Project", "Finance"] });
    const p = crudEndpoints(builder, { url: "/project", tag: "Project", invalidates: ["Task", "Client", "Finance"] });
    const f = crudEndpoints(builder, { url: "/finance", tag: "Finance", invalidates: ["Project", "Client"] });
    return {
      getClients: c.list,
      createClient: c.create,
      updateClient: c.update,
      deleteClient: c.remove,

      getProjects: p.list,
      getProject: p.get,
      createProject: p.create,
      updateProject: p.update,
      deleteProject: p.remove,

      getFinances: f.list,
      createFinance: f.create,
      updateFinance: f.update,
      deleteFinance: f.remove,

      getReport: builder.query({
        query: (params) => ({ url: "/report/summary" + qs(params), credentials: "include" }),
        providesTags: ["Task", "Finance", "Project"],
      }),
    };
  },
});

export const {
  useGetClientsQuery,
  useCreateClientMutation,
  useUpdateClientMutation,
  useDeleteClientMutation,
  useGetProjectsQuery,
  useGetProjectQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useDeleteProjectMutation,
  useGetFinancesQuery,
  useCreateFinanceMutation,
  useUpdateFinanceMutation,
  useDeleteFinanceMutation,
  useGetReportQuery,
} = businessApiSlice;
