import { Router } from "express";
import { validate } from "../middleware/validate";
import { requireAuth } from "../middleware/requireAuth";
import { signupSchema, loginSchema } from "../validators/auth.schema";
import * as auth from "../controllers/auth.controller";

export const authRouter = Router();

authRouter.post(
  "/signup",
  validate({ body: signupSchema }),
  auth.signupHandler,
);
authRouter.post("/login", validate({ body: loginSchema }), auth.loginHandler);
authRouter.post("/logout", auth.logoutHandler);
authRouter.get("/me", requireAuth, auth.meHandler);
