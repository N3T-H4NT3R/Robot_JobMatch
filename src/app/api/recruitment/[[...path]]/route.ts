import { NextRequest } from "next/server";
import { proxyBackendEndpoint, type BackendRouteRule } from "@/lib/api/backend-proxy";

export const runtime = "nodejs";

const ROUTES: BackendRouteRule[] = [
  { pattern: /^applications\/create\/$/, methods: ["POST"] },
  { pattern: /^applications\/organization\/$/, methods: ["GET"] },
  { pattern: /^applications\/professional\/$/, methods: ["GET"] },
  { pattern: /^recruitment-funnel\/$/, methods: ["GET"] },
  { pattern: /^applications\/\d+\/respond\/$/, methods: ["POST"] },
  { pattern: /^applications\/\d+\/(complete-interview|mark-hired)\/$/, methods: ["POST"] },
  { pattern: /^applications\/\d+\/mark-unhired\/$/, methods: ["POST"] },
  { pattern: /^interviews\/\d+\/reschedule\/$/, methods: ["POST"] },
  { pattern: /^interviews\/\d+\/reschedule\/review\/$/, methods: ["POST"] },
  { pattern: /^professionals\/history\/\d+\/end-employment\/$/, methods: ["PATCH"] },
  { pattern: /^professional-history\/$/, methods: ["GET"] },
  { pattern: /^admin\/history\/$/, methods: ["GET"] },
  { pattern: /^applications\/\d+\/cancel\/$/, methods: ["DELETE"] },
  { pattern: /^rejections\/history\/$/, methods: ["GET"] },
  { pattern: /^usage\/$/, methods: ["GET"] },
  { pattern: /^usage\/history\/$/, methods: ["GET"] },
  { pattern: /^admin\/professionals\/\d+\/reset-rejections\/$/, methods: ["POST"] },
];

type Context = { params: Promise<{ path?: string[] }> };
const handle = (request: NextRequest, context: Context) => proxyBackendEndpoint(request, context, "recruitment", ROUTES);

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
