import api from "../../src/index.js";

export async function onRequest(context) {
  const { request, env } = context;
  // Keep the API under the same DARK EMPEROR Pages origin.
  // Required bindings are configured on the existing Cloudflare Pages project.
  return api.fetch(request, env);
}
