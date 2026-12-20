import { TEAMS_URL } from "../../../utils/contants";
import { apiSlice } from "../apiSlice";

export const teamApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getTeams: builder.query({
      query: () => ({ url: TEAMS_URL, method: "GET", credentials: "include" }),
      providesTags: ["Team"],
    }),
    createTeam: builder.mutation({
      query: (data) => ({
        url: TEAMS_URL,
        method: "POST",
        body: data,
        credentials: "include",
      }),
      invalidatesTags: ["Team", "User"],
    }),
    updateTeam: builder.mutation({
      query: ({ _id, ...data }) => ({
        url: `${TEAMS_URL}/${_id}`,
        method: "PUT",
        body: data,
        credentials: "include",
      }),
      invalidatesTags: ["Team", "User"],
    }),
    deleteTeam: builder.mutation({
      query: (id) => ({
        url: `${TEAMS_URL}/${id}`,
        method: "DELETE",
        credentials: "include",
      }),
      invalidatesTags: ["Team", "User"],
    }),
  }),
});

export const {
  useGetTeamsQuery,
  useCreateTeamMutation,
  useUpdateTeamMutation,
  useDeleteTeamMutation,
} = teamApiSlice;
