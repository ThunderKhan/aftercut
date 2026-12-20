import type { NextConfig } from "next";

export default {
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/studio/new", destination: "/studio", permanent: false }];
  },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    // Isolate the design preview from the normal Studio layout and its stores.
    return {
      beforeFiles: [{
        source: "/studio",
        has: [{ type: "query" as const, key: "experiment", value: "1" }],
        destination: "/studio-experiment",
      }],
      afterFiles: [],
      fallback: [],
    };
  },
  // The dev logger otherwise prints the raw URL. Keep auth and private API request paths out.
  logging: {
    incomingRequests: {
      ignore: [/^(?:https?:\/\/[^/?#]+)?\/(?:(?:auth\/(?:callback|confirm|mfa|signup(?:\/callback)?|studio-password|studio-credentials(?:\/confirm)?)|login\/mfa)|api\/(?:generate(?:\/models)?|import|profile|studio\/provider-(?:keys|ready|generate)|(?:credentials|projects)(?:\/[^?#]*)?))\/?(?:\?|$)/],
    },
  },
} satisfies NextConfig;
