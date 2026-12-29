import Mongoose from "mongoose";
import { Favourite } from "./favourite.js";

function validIds(userId, placeId) {
  return Mongoose.isValidObjectId(userId) && Mongoose.isValidObjectId(placeId);
}

export const favouriteMongoStore = {
  async init() {
    await Favourite.createIndexes();
  },

  async isFavourite(userId, placeId) {
    if (!validIds(userId, placeId)) {
      return false;
    }

    return Boolean(
      await Favourite.exists({
        user: userId,
        place: placeId,
      }),
    );
  },

  async getPlacesForUser(userId) {
    if (!Mongoose.isValidObjectId(userId)) {
      return [];
    }

    const favourites = await Favourite.find({ user: userId })
      .sort({ createdAt: -1 })
      .populate("place")
      .lean();

    return favourites
      .map((favourite) => favourite.place)
      .filter(Boolean)
      .map((place) => ({
        ...place,
        id: String(place._id),
      }));
  },

  async addFavourite(userId, placeId) {
    if (!validIds(userId, placeId)) {
      return false;
    }

    try {
      await Favourite.create({
        user: userId,
        place: placeId,
      });
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
    }

    return true;
  },

  async removeFavourite(userId, placeId) {
    if (!validIds(userId, placeId)) {
      return false;
    }

    const result = await Favourite.deleteOne({
      user: userId,
      place: placeId,
    });

    return result.deletedCount === 1;
  },
};
