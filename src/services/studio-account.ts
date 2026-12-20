import { z } from "zod";

import { accountProfileNames } from "./account-profile";

export const studioAvatarUrl = z.string().max(512)
  .regex(/^https:\/\/lh3\.googleusercontent\.com\/(?:a|a-)\/[A-Za-z0-9_-]{1,300}(?:=[A-Za-z0-9-]{1,32})?$/u)
  .refine(value => value === value.trim());

export const studioAccountHint = z.strictObject({
  name: z.string().min(1).max(321).refine(name => [...name].length <= 161 &&
    !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(name)).nullable(),
  avatarUrl: studioAvatarUrl.nullable(),
});

const accountRevision = z.string().regex(/^[a-f0-9]{64}$/u);

export const studioAccount = studioAccountHint.extend({
  firstName: z.string().max(160),
  lastName: z.string().max(160),
  emailPreview: z.string().min(1).max(40),
  email: z.string().min(1).max(508).optional(),
  revision: accountRevision,
});

export const studioAccountUpdate = accountProfileNames.extend({ revision: accountRevision });
export type StudioAccount = z.infer<typeof studioAccount>;
