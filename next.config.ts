import type { NextConfig } from "next";

export default {
  devIndicators: false,
  poweredByHeader: false,
  // The dev logger otherwise prints the raw URL. Keep auth and private API request paths out.
  logging: {
    incomingRequests: {
      ignore: [/^(?:https?:\/\/[^/?#]+)?\/(?:(?:auth\/(?:callback|confirm|mfa)|login\/mfa)|api\/(?:generate|import|(?:credentials|projects)(?:\/[^?#]*)?))\/?(?:\?|$)/],
    },
  },
} satisfies NextConfig;
