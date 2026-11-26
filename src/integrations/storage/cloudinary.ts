import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { env } from "../../config/env";
import { AppError } from "../../lib/errors";

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

const FOLDER = "campus-mess/dishes";

export const cloudinaryStorage = {
  /**
   * Stores a dish photo as an 800x600 WebP, cropped around the subject.
   * Returns the public URL to show, and the publicId needed to delete it later.
   */
  uploadDishImage(buffer: Buffer): Promise<{ url: string; publicId: string }> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: FOLDER,
          resource_type: "image",
          format: "webp",
          transformation: [
            { width: 800, height: 600, crop: "fill", gravity: "auto" },
          ],
        },
        (err, result?: UploadApiResponse) => {
          if (err || !result) {
            console.error("Cloudinary upload failed", err);
            return reject(
              new AppError(
                502,
                "IMAGE_STORAGE_FAILED",
                "The image could not be stored. Please try again.",
              ),
            );
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );
      stream.end(buffer);
    });
  },

  async destroy(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  },
};
