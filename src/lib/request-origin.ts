import type { NextRequest } from "next/server";
import { allowCloudRequest } from "./workspace-access";
import { allowLocalRequest } from "./collector/request";
export function requestOriginAllowed(request: NextRequest, mutation = false) {
  if (process.env.RAILWAY_PROJECT_ID) return allowCloudRequest(request.headers.get("host"), request.headers.get("origin"), mutation);
  return allowLocalRequest(request.nextUrl.href, request.headers.get("host"), request.headers.get("origin"), mutation);
}
