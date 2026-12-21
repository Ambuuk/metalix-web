import { z } from 'zod';

/** Mirrors `publicUserSchema` in ../metalix-be/src/schemas/user.ts. Keep the two in step. */
export const publicUserSchema = z.object({
  id: z.string(),
  email: z.string().nullable(),
  emailVerified: z.boolean(),
  displayName: z.string().nullable(),
  photoUrl: z.string().nullable(),
  role: z.enum(['customer', 'admin']),
  createdAt: z.iso.datetime(),
});
export type PublicUser = z.infer<typeof publicUserSchema>;

export const userResponseSchema = z.object({ user: publicUserSchema });
