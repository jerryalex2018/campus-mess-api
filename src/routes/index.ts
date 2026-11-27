import { Router } from "express";
import { authRouter } from "./auth.routes";
import { adminRouter } from "./admin";
import { menuRouter } from "./menu.routes";
import { walletRouter } from "./wallet.routes";
import { statementsRouter } from "./statements.routes";
import { estimatesRouter } from "./estimates.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/menu", menuRouter);
apiRouter.use("/wallet", walletRouter);
apiRouter.use("/statements", statementsRouter);
apiRouter.use("/estimates", estimatesRouter);
