import { E } from "../lib/errors";
import { cache } from "../lib/cache";
import { cloudinaryStorage } from "../integrations/storage/cloudinary";
import { dishesRepo } from "../repositories/dishes.repo";

export async function uploadDishImage(
  dishId: number,
  file: Express.Multer.File,
) {
  const dish = await dishesRepo.findWithImage(dishId);
  if (!dish) throw E.notFound("Dish");

  const stored = await cloudinaryStorage.uploadDishImage(file.buffer);

  try {
    await dishesRepo.setImage(dishId, {
      url: stored.url,
      key: stored.publicId,
    });
  } catch (err) {
    // The database did not record the new image, so remove it from storage.
    await cloudinaryStorage.destroy(stored.publicId).catch(() => undefined);
    throw err;
  }

  // The new image is recorded, so the old one can go. A failure here is logged, not returned,
  // because the admin's upload has already succeeded.
  if (dish.image_key) {
    await cloudinaryStorage
      .destroy(dish.image_key)
      .catch((err) =>
        console.error(
          "Old dish image could not be deleted",
          dish.image_key,
          err,
        ),
      );
  }

  // Menus embed the image URL, so every cached menu is now out of date.
  cache.clear();

  return { imageUrl: stored.url };
}
