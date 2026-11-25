export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const E = {
  notFound: (what: string) =>
    new AppError(404, "NOT_FOUND", `${what} not found.`),
  unauthenticated: () => new AppError(401, "UNAUTHENTICATED", "Please log in."),
  forbidden: () =>
    new AppError(403, "FORBIDDEN", "You do not have access to this."),
  invalidCredentials: () =>
    new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Registration number or password is incorrect.",
    ),
  accountPending: () =>
    new AppError(
      403,
      "ACCOUNT_PENDING",
      "Your account is waiting for admin approval.",
    ),
  accountRejected: () =>
    new AppError(
      403,
      "ACCOUNT_REJECTED",
      "This account was not approved. Contact the mess office.",
    ),
  duplicate: (field: string) =>
    new AppError(409, "DUPLICATE", `${field} is already registered.`),
  invalidState: () =>
    new AppError(409, "INVALID_STATE", "This signup is no longer pending."),
  notFoundMenuItem: () =>
    new AppError(404, "NOT_FOUND", "That menu item does not exist."),
  dishInactive: () =>
    new AppError(
      422,
      "DISH_INACTIVE",
      "This dish is not active and cannot be added to a menu.",
    ),
  duplicateMenuItem: () =>
    new AppError(
      409,
      "DUPLICATE",
      "This dish is already on the menu for that session.",
    ),
  unknownSession: () =>
    new AppError(422, "UNKNOWN_SESSION", "That meal session does not exist."),
};
