import { apiSlice } from "../apiSlice";

export const messageApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getMessages: builder.query({
      query: (box = "inbox") => ({ url: `/message?box=${box}`, credentials: "include" }),
      providesTags: ["Message"],
    }),
    getUnreadMessages: builder.query({
      query: () => ({ url: "/message/unread-count", credentials: "include" }),
      providesTags: ["Message"],
    }),
    getContacts: builder.query({
      query: () => ({ url: "/message/contacts", credentials: "include" }),
    }),
    sendMessage: builder.mutation({
      query: (body) => ({ url: "/message", method: "POST", body, credentials: "include" }),
      invalidatesTags: ["Message"],
    }),
    broadcastMessage: builder.mutation({
      query: (body) => ({ url: "/message/broadcast", method: "POST", body, credentials: "include" }),
      invalidatesTags: ["Message"],
    }),
    markMessageRead: builder.mutation({
      query: (id) => ({ url: `/message/${id}/read`, method: "PUT", credentials: "include" }),
      invalidatesTags: ["Message"],
    }),
    deleteMessage: builder.mutation({
      query: (id) => ({ url: `/message/${id}`, method: "DELETE", credentials: "include" }),
      invalidatesTags: ["Message"],
    }),
  }),
});

export const {
  useGetMessagesQuery,
  useGetUnreadMessagesQuery,
  useGetContactsQuery,
  useSendMessageMutation,
  useBroadcastMessageMutation,
  useMarkMessageReadMutation,
  useDeleteMessageMutation,
} = messageApiSlice;
