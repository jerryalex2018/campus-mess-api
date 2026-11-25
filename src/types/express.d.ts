export {};

declare module "express-serve-static-core" {
  interface Request {
    user?: { id: number; role: "student" | "staff" | "admin" };
    validated: { body?: any; params?: any; query?: any };
  }
}
