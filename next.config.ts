import type { NextConfig } from "next";

export default {
  devIndicators: false,
  poweredByHeader: false,
  async redirects() {
    return [{ source: "/studio/new", destination: "/studio", permanent: false }];
  },
  // The dev logger otherwise prints the raw URL. Keep auth and private API request paths out.
  logging: {
    incomingRequests: {
      ignore: [/^(?:https?:\/\/[^/?#]+)?\/(?:(?:auth\/(?:callback|confirm|mfa|signup(?:\/callback)?|studio-credentials(?:\/confirm)?)|login\/mfa)|api\/(?:generate(?:\/models)?|import|profile|studio\/provider-(?:keys|ready|generate)|(?:credentials|projects)(?:\/[^?#]*)?))\/?(?:\?|$)/],
    },
  },
} satisfies NextConfig;
