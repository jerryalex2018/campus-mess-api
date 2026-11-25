import type { Request, Response } from "express";
import * as auth from "../services/auth.service";

const COOKIE = "session";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: MAX_AGE_MS,
  };
}

export async function signupHandler(req: Request, res: Response) {
  const result = await auth.signup(req.validated.body);
  res.status(202).json(result);
}

export async function loginHandler(req: Request, res: Response) {
  const { token, user } = await auth.login(req.validated.body);
  res.cookie(COOKIE, token, cookieOptions());
  res.json({ user });
}

export function logoutHandler(_req: Request, res: Response) {
  res.clearCookie(COOKIE, { path: "/" });
  res.status(204).end();
}

export async function meHandler(req: Request, res: Response) {
  const user = await auth.me(req.user!.id);
  res.json({ user });
}
