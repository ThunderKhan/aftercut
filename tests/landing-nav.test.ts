import { createElement, type AnchorHTMLAttributes } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

import { Nav } from "@/app/_landing-tempo/Nav";

vi.mock("next/link", () => ({
  default: ({ href, className, children }: AnchorHTMLAttributes<HTMLAnchorElement>) =>
    createElement("a", { href, className }, children),
}));
vi.mock("next/image", () => ({
  default: () => createElement("span"),
}));
vi.mock("@/app/_access/access-navigation", () => ({
  LandingAccessLink: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => createElement("a", props),
}));

test("the public header replaces its primary Studio action with signup without losing login", () => {
  const header = renderToStaticMarkup(createElement(Nav, { publicSignup: true }));
  expect(header).toContain('class="landing-nav-login" href="/login">Log in</a>');
  expect(header).toContain('class="btn" href="/signup">Sign up</a>');
  expect(header).not.toContain("Open Studio");
});

test("the guest header does not advertise signup when public enrollment is closed", () => {
  const header = renderToStaticMarkup(createElement(Nav, { publicSignup: false }));
  expect(header).toMatch(/<a(?=[^>]*href="\/studio")(?=[^>]*class="btn")[^>]*>Open Studio<\/a>/u);
  expect(header).toContain('href="/login">Log in</a>');
  expect(header).not.toContain('href="/signup"');
});
