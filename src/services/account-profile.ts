import { z } from "zod";

// Display-only fields, never identity, authorization, or provider credentials.
export const accountProfileName = z.string().max(160).transform(value => value.trim().normalize("NFC"))
  .refine(value => [...value].length >= 1 && [...value].length <= 80 &&
    !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(value));

export const accountProfileNames = z.strictObject({
  firstName: accountProfileName,
  lastName: accountProfileName,
});

export const accountProfileUpdate = accountProfileNames.extend({
  expectedRevision: z.uuid(),
});
export type AccountProfileNames = z.infer<typeof accountProfileNames>;
