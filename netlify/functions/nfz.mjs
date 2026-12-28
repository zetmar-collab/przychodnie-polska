import { nfz } from "../../server/nfz.mjs";
export default (request) => nfz(request);
export const config = { path: "/api/nfz" };
