import { Router } from "express";
import * as mpesa from "../controllers/mpesa.controller";

export const mpesaRouter = Router();

mpesaRouter.post("/callback", mpesa.stkCallbackHandler);
