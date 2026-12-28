import { nfz } from "../server/nfz.mjs";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/nfz") {
      const response = await nfz(request);
      response.headers.set(
        "Access-Control-Allow-Origin",
        "https://zetmar-collab.github.io",
      );
      return response;
    }
    if (url.pathname === "/api/health")
      return Response.json({ ok: true, hosting: "cloudflare" });
    if (url.pathname.startsWith("/api/"))
      return Response.json({ error: "Not found" }, { status: 404 });
    return env.ASSETS.fetch(request);
  },
};
