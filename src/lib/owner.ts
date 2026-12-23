/**
 * The single admin identity. firestore.rules repeats it (rules cannot import),
 * and scripts/firestore-rules.test.ts fails if the two drift apart.
 */
export const OWNER_EMAIL = "mounir.webdev@gmail.com";

export function isOwnerUser(user: { email: string | null; emailVerified: boolean } | null | undefined): boolean {
  return !!user && user.emailVerified === true && user.email?.toLowerCase() === OWNER_EMAIL;
}
