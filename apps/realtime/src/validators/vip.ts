import { z } from "zod";

export const VipRedeemRequestSchema = z.strictObject({
  code: z.string().min(16).max(128),
});

export type VipRedeemRequest = z.infer<typeof VipRedeemRequestSchema>;
