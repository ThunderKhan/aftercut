import type { NextConfig } from "next";

export default {
  devIndicators: false,
  poweredByHeader: false,
  // The dev logger otherwise prints the raw URL. Keep auth and BYOK request paths out.
  logging: {
    incomingRequests: {
      ignore: [/^(?:https?:\/\/[^/?#]+)?\/(?:auth\/(?:callback|confirm)|api\/generate)\/?(?:\?|$)/],
    },
  },
} satisfies NextConfig;
