import { NextRequest } from "next/server";
import { proxyBackendEndpoint, type BackendRouteRule } from "@/lib/api/backend-proxy";

export const runtime = "nodejs";

const ROUTES: BackendRouteRule[] = [
  { pattern: /^questions\/$/, methods: ["GET"] },
  { pattern: /^support\/manage\/$/, methods: ["POST"] },
  { pattern: /^support\/manage\/\d+\/$/, methods: ["PATCH", "DELETE"] },
  { pattern: /^answer\/$/, methods: ["POST"] },
  { pattern: /^generate\/$/, methods: ["POST"], timeoutMs: 60_000 },
];

type Context = { params: Promise<{ path?: string[] }> };
const handle = (request: NextRequest, context: Context) => proxyBackendEndpoint(request, context, "voice", ROUTES);

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const DELETE = handle;
