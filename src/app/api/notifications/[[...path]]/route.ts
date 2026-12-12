import { NextRequest } from "next/server";
import { proxyBackendEndpoint, type BackendRouteRule } from "@/lib/api/backend-proxy";

export const runtime = "nodejs";

const ROUTES: BackendRouteRule[] = [
  { pattern: /^$/, methods: ["GET"] },
  { pattern: /^\d+\/mark-read\/$/, methods: ["PATCH"] },
  { pattern: /^mark-all-read\/$/, methods: ["PATCH"] },
  { pattern: /^unread-count\/$/, methods: ["GET"] },
];

type Context = { params: Promise<{ path?: string[] }> };
const handle = (request: NextRequest, context: Context) => proxyBackendEndpoint(request, context, "notifications", ROUTES);

export const GET = handle;
export const PATCH = handle;
