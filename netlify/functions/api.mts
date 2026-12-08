import type { Config, Context } from "@netlify/functions";
import { handleApiRequest } from "../../src/server/router.mjs";

export default async (req: Request, context: Context): Promise<Response> => {
  return handleApiRequest(req, context);
};

export const config: Config = {
  path: "/api/*",
};
