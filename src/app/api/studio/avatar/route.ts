import type { NextRequest } from "next/server";
import { authUnavailable } from "@/server/auth/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Leave the native decoder unloaded while storage is unprovisioned. Bind the
// private handler to its qualified verifier and durable store before enabling.
const closed: (request: NextRequest) => Response = () => authUnavailable();
export { closed as GET, closed as PUT, closed as DELETE };
