import type { NextConfig } from "next";

export default {
  devIndicators: false,
  poweredByHeader: false,
  // The dev logger otherwise prints the raw URL, including one-time auth values.
  logging: {
    incomingRequests: {
      ignore: [/^(?:https?:\/\/[^/?#]+)?\/auth\/(?:callback|confirm)\/?(?:\?|$)/],
    },
  },
} satisfies NextConfig;
