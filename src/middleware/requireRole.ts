import type { NextFunction, Request, Response } from "express";
import { E } from "../lib/errors";

type Role = "student" | "staff" | "admin";

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(E.unauthenticated());
    if (!roles.includes(req.user.role)) return next(E.forbidden());
    next();
  };
