import { expect, test } from "@playwright/test";
import { seedBrowserDraft } from "./local-release";

test("release readiness puts blockers first, jumps to a chosen field, and approves the corrected revision", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await page.goto("/studio/projects");
  await seedBrowserDraft(page, { title: "Readiness boundaries", format: "film" });

  const review = page.getByRole("button", { name: "Review & export", exact: true });
  const title = page.getByRole("textbox", { name: "Title", exact: true });
  const tags = page.getByRole("textbox", { name: "YouTube tags", exact: true });
  const hashtags = page.getByRole("textbox", { name: "Hashtags", exact: true });
  const checklist = page.getByRole("region", { name: "Before approval", exact: true });
  const boundary = "a".repeat(100);
  const uncertain = "कि".repeat(60);
  await title.fill(boundary + "a");
  await page.getByRole("textbox", { name: "Description", exact: true }).fill("A quiet film about a long evening.");
  await hashtags.fill("#Film #Film");
  await tags.fill(uncertain);
  await expect(tags).toBeFocused();
  await review.click();

  const findings = checklist.getByRole("list", { name: "Readiness findings", exact: true }).getByRole("button");
  await expect(findings).toHaveText([
    /Fix: Title · Title exceeds the 100 character limit/,
    /Review: Hashtags · Item 2\. This exact hashtag repeats/,
    /Not verified: YouTube tags · Item 1\. This tag may exceed 100 characters/,
  ]);
  await expect(checklist.getByRole("button", { name: "Approve for export", exact: true })).toHaveCount(0);

  await findings.nth(1).press("Enter");
  await expect(hashtags).toBeFocused();
  await expect(hashtags).toHaveValue("#Film #Film");
  await review.click();
  await findings.nth(2).click();
  await expect(tags).toBeFocused();
  await expect(tags).toHaveValue(uncertain);
  await review.click();
  await findings.first().click();
  await expect(title).toBeFocused();
  await expect(title).toHaveValue(boundary + "a");
  await expect(title).toHaveAttribute("aria-invalid", "true");

  await title.fill(boundary);
  await expect(title).toBeFocused();
  await expect(title).not.toHaveAttribute("aria-invalid", "true");
  await review.click();
  await expect(findings).toHaveText([/^Review:/, /^Not verified:/]);
  await checklist.getByRole("button", { name: "Approve for export", exact: true }).click();
  const passport = page.getByRole("region", { name: "Release Passport", exact: true });
  await expect(passport.getByText("Approved on this browser", { exact: true })).toBeVisible();
  await expect(passport.getByText(boundary, { exact: true })).toBeVisible();
  await expect(passport.getByText("#Film", { exact: true })).toHaveCount(2);
  await expect(passport.getByText(uncertain, { exact: true })).toBeVisible();
});
