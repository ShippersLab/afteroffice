import { z } from "zod";
import { RoomIdSchema } from "../rooms/rooms";

export const FloorSummarySchema = z.strictObject({
  roomId: RoomIdSchema,
  online: z.number().int().nonnegative(),
  capacity: z.number().int().positive(),
});

export type FloorSummary = z.infer<typeof FloorSummarySchema>;

export const FloorsResponseSchema = z.strictObject({
  online: z.number().int().nonnegative(),
  floors: z.array(FloorSummarySchema).min(1),
});

export type FloorsResponse = z.infer<typeof FloorsResponseSchema>;
