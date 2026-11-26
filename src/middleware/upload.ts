import multer from "multer";
import type { NextFunction, Request, Response } from "express";
import { E } from "../lib/errors";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const UNSUPPORTED = "UNSUPPORTED_IMAGE_TYPE";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(new Error(UNSUPPORTED));
  },
});

/** Accepts one file in the field named "image" and maps upload errors to AppError. */
export function singleImage(req: Request, res: Response, next: NextFunction) {
  upload.single("image")(req, res, (err: unknown) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") return next(E.imageTooLarge());
      return next(E.imageRequired());
    }

    if (err instanceof Error && err.message === UNSUPPORTED) {
      return next(E.unsupportedImage());
    }

    next(err);
  });
}
