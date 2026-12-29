import Mongoose from "mongoose";
import { Place } from "./place.js";
import { Review } from "./review.js";
import { Favourite } from "./favourite.js";

function normalisePlace(place) {
  if (!place) {
    return null;
  }

  return {
    ...place,
    id: place._id.toString(),
  };
}

export const placeMongoStore = {
  async getAllPlaces() {
    const places = await Place.find().lean();

    return places.map(normalisePlace);
  },

  async getPlaceById(id) {
    if (Mongoose.isValidObjectId(id)) {
      const place = await Place.findById(id).lean();

      return normalisePlace(place);
    }

    return null;
  },

  async addPlace(place) {
    const newPlace = new Place(place);
    const placeObj = await newPlace.save();

    return this.getPlaceById(placeObj._id);
  },

  async deletePlaceById(id) {
    if (Mongoose.isValidObjectId(id)) {
      await Place.deleteOne({ _id: id });
      await Review.deleteMany({ place: id });
      await Favourite.deleteMany({ place: id });
    }
  },

  async deleteAllPlaces() {
    await Place.deleteMany({});
    await Review.deleteMany({});
    await Favourite.deleteMany({});
  },

  async updatePlace(id, updatedPlace) {
    if (!Mongoose.isValidObjectId(id)) {
      return null;
    }

    const place = await Place.findById(id);

    if (!place) {
      return null;
    }

    place.name = updatedPlace.name;
    place.category = updatedPlace.category;
    place.location = updatedPlace.location;
    place.description = updatedPlace.description;
    place.latitude = updatedPlace.latitude;
    place.longitude = updatedPlace.longitude;

    if (updatedPlace.isPublic !== undefined) {
      place.isPublic = updatedPlace.isPublic;
    }

    await place.save();

    return this.getPlaceById(id);
  },

  async updatePlaceImage(id, imageDetails) {
    const place = await Place.findById(id);

    if (!place) {
      return null;
    }

    place.imageUrl = imageDetails.imageUrl;
    place.imagePublicId = imageDetails.imagePublicId;

    await place.save();

    return this.getPlaceById(id);
  },
};
