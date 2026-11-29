/** The name shown for the administrator account, which has no profile. */
export const ADMIN_NAME = "Administración";

/** The actor shown for automatic actions (Audit_log rows without actor_user_id). */
export const SYSTEM_NAME = "Sistema";

/**
 * Scalar subquery with the display name of a user (T-59): the shelter's name, the adopter's full
 * name or ADMIN_NAME. A deleted account already carries its anonymised name (RN-210).
 * `userIdExpr` is a column of the outer query, never user input.
 */
export function userNameSql(userIdExpr: string): string {
  return `(SELECT COALESCE(nm_s.name, btrim(nm_a.first_name || ' ' || nm_a.last_name), '${ADMIN_NAME}')
             FROM "App_user" nm_u
             LEFT JOIN "Shelter" nm_s ON nm_s.user_id = nm_u.id
             LEFT JOIN "Adopter" nm_a ON nm_a.user_id = nm_u.id
            WHERE nm_u.id = ${userIdExpr})`;
}
