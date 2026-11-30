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
  menuItemHasHistory: () =>
    new AppError(
      409,
      "HAS_HISTORY",
      "This dish has availability history. Set it to Finished instead of removing it.",
    ),

  imageRequired: () =>
    new AppError(422, "IMAGE_REQUIRED", "Choose an image to upload."),
  unsupportedImage: () =>
    new AppError(422, "UNSUPPORTED_IMAGE", "Upload a JPG, PNG or WebP image."),
  imageTooLarge: () =>
    new AppError(422, "IMAGE_TOO_LARGE", "Images must be 5 MB or smaller."),
  imageStorageFailed: () =>
    new AppError(
      502,
      "IMAGE_STORAGE_FAILED",
      "The image could not be stored. Please try again.",
    ),
  invalidCursor: () =>
    new AppError(
      422,
      "INVALID_CURSOR",
      "The page request is no longer valid. Reload the statement.",
    ),
  notApproved: () =>
    new AppError(
      403,
      "NOT_APPROVED",
      "Your account must be approved before you can top up.",
    ),
  idempotencyKeyRequired: () =>
    new AppError(
      400,
      "IDEMPOTENCY_KEY_REQUIRED",
      "This request needs an Idempotency-Key header.",
    ),
  idempotencyConflict: () =>
    new AppError(
      409,
      "IDEMPOTENCY_CONFLICT",
      "That request id was used for a different amount. Start a new top-up.",
    ),
  paymentUnavailable: () =>
    new AppError(
      502,
      "MPESA_UNAVAILABLE",
      "The payment service is unavailable. Try again in a minute.",
    ),
  invalidPhone: () =>
    new AppError(
      422,
      "INVALID_PHONE",
      "The phone number on this account is not valid for M-Pesa.",
    ),
  notificationNotFound: () =>
    new AppError(404, "NOT_FOUND", "That notification could not be found."),
  sessionClosed: (label: string) =>
    new AppError(
      422,
      "SESSION_CLOSED",
      `${label} is not being served right now.`,
    ),
  insufficientBalance: () =>
    new AppError(
      422,
      "INSUFFICIENT_BALANCE",
      "This student does not have enough balance for this meal.",
    ),
  dishNotOnMenu: () =>
    new AppError(
      422,
      "DISH_NOT_ON_MENU",
      "One of the dishes is not on the menu for this session today.",
    ),
  dishSoldOut: (name: string) =>
    new AppError(422, "DISH_SOLD_OUT", `${name} is finished for today.`),
  studentNotApproved: () =>
    new AppError(
      422,
      "STUDENT_NOT_APPROVED",
      "This student account is not active.",
    ),
};
