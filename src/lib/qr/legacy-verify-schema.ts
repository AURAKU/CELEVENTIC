import { z } from "zod";

/** Legacy `/api/qr/verify` body. eventId binds the scan to one event gate. */
export const legacyQrVerifySchema = z.object({
  token: z.string().min(1),
  eventId: z.string().min(1),
  gate: z.string().optional(),
});

export type LegacyQrVerifyInput = z.infer<typeof legacyQrVerifySchema>;