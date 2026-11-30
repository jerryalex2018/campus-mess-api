import { Router } from "express";
import { authRouter } from "./auth.routes";
import { adminRouter } from "./admin";
import { staffRouter } from "./staff";
import { menuRouter } from "./menu.routes";
import { walletRouter } from "./wallet.routes";
import { statementsRouter } from "./statements.routes";
import { estimatesRouter } from "./estimates.routes";
import { mpesaRouter } from "./mpesa.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/staff", staffRouter);
apiRouter.use("/menu", menuRouter);
apiRouter.use("/wallet", walletRouter);
apiRouter.use("/statements", statementsRouter);
apiRouter.use("/estimates", estimatesRouter);
apiRouter.use("/mpesa", mpesaRouter);
