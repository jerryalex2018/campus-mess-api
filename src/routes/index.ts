import { Router } from "express";
import { authRouter } from "./auth.routes";
import { adminRouter } from "./admin";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
