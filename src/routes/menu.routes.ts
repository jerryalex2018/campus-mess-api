import { Router } from "express";
import { validate } from "../middleware/validate";
import { menuQuery } from "../validators/menu.schema";
import * as menu from "../controllers/menu.controller";

export const menuRouter = Router();

menuRouter.get("/", validate({ query: menuQuery }), menu.getMenuHandler);
