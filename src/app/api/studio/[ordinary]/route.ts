import type { NextRequest } from "next/server";

import { ordinaryByokEndpoint } from "@/server/credentials/studio-byok-runtime";
import { ordinaryByokReviewPath } from "@/server/credentials/studio-byok-review";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const paths = new Set<string>(Object.values(ordinaryByokReviewPath));
const handle = (request: NextRequest) => paths.has(request.nextUrl.pathname) ? ordinaryByokEndpoint()(request)
  : new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
export { handle as GET, handle as POST, handle as DELETE };
