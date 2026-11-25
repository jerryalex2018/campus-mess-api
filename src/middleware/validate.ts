import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

type Schemas = { body?: ZodType; params?: ZodType; query?: ZodType };

export const validate =
  (schema: Schemas) => (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.validated = {
        body: schema.body ? schema.body.parse(req.body) : undefined,
        params: schema.params ? schema.params.parse(req.params) : undefined,
        query: schema.query ? schema.query.parse(req.query) : undefined,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
