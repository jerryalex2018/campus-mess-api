import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { E } from "../lib/errors";

type Role = "student" | "staff" | "admin";

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.session;
  if (!token) return next(E.unauthenticated());

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload & {
      role: Role;
    };
    req.user = { id: Number(payload.sub), role: payload.role };
    next();
  } catch {
    next(E.unauthenticated());
  }
}
