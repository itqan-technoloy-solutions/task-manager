import { apiSlice } from "../apiSlice";

const qs = (params = {}) => {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : "";
};

export { qs };

// Builds list / get / create / update / remove endpoints for a REST resource.
// `invalidates` lists extra tags whose data depends on this resource.
export const crudEndpoints = (builder, { url, tag, invalidates = [] }) => ({
  list: builder.query({
    query: (params) => ({ url: url + qs(params), credentials: "include" }),
    providesTags: [tag],
  }),
  get: builder.query({
    query: (id) => ({ url: `${url}/${id}`, credentials: "include" }),
    providesTags: [tag],
  }),
  create: builder.mutation({
    query: (body) => ({ url, method: "POST", body, credentials: "include" }),
    invalidatesTags: [tag, ...invalidates],
  }),
  update: builder.mutation({
    query: ({ _id, ...body }) => ({
      url: `${url}/${_id}`,
      method: "PUT",
      body,
      credentials: "include",
    }),
    invalidatesTags: [tag, ...invalidates],
  }),
  remove: builder.mutation({
    query: (id) => ({ url: `${url}/${id}`, method: "DELETE", credentials: "include" }),
    invalidatesTags: [tag, ...invalidates],
  }),
});

export { apiSlice };
