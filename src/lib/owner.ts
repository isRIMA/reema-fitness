/** Fixed single-owner id. Must match the UUID in supabase/migrations/20261229000000_single_user.sql */
export const DEFAULT_OWNER_ID = "7e3a9c10-5b2d-4f81-9a6e-0c4d8b17e2f0";

export function ownerId(): string {
  const fromEnv = process.env.NEXT_PUBLIC_OWNER_ID?.trim();
  return fromEnv || DEFAULT_OWNER_ID;
}
