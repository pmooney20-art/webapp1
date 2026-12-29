import Boom from "@hapi/boom";
import { db } from "../models/db.js";
import { canViewPlace, getUserId } from "../models/place-permissions.js";
import { calculateRatingSummary } from "../models/place-ratings.js";

export const favouriteController = {
  list: {
    async handler(request, h) {
      const user = request.auth.credentials;
      const userId = getUserId(user);

      if (!userId) {
        return Boom.unauthorized("Login required");
      }

      const savedPlaces = await db.favouriteStore.getPlacesForUser(userId);

      const visiblePlaces = savedPlaces.filter((place) =>
        canViewPlace(user, place),
      );

      const summaries = await db.reviewStore.getRatingSummaries(
        visiblePlaces.map((place) => place.id),
      );

      const places = visiblePlaces.map((place) => ({
        ...place,
        ...(summaries.get(place.id) ?? calculateRatingSummary([])),
      }));

      return h.view("favourites", {
        title: "My Favourites",
        places,
      });
    },
  },

  add: {
    async handler(request, h) {
      const user = request.auth.credentials;
      const userId = getUserId(user);

      if (!userId) {
        return Boom.unauthorized("Login required");
      }

      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(user, place)) {
        return Boom.notFound("Place not found");
      }

      await db.favouriteStore.addFavourite(userId, place.id);

      return h.redirect(`/places/${place.id}`);
    },
  },

  remove: {
    async handler(request, h) {
      const user = request.auth.credentials;
      const userId = getUserId(user);

      if (!userId) {
        return Boom.unauthorized("Login required");
      }

      await db.favouriteStore.removeFavourite(userId, request.params.id);

      if (request.payload?.from === "favourites") {
        return h.redirect("/favourites");
      }

      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(user, place)) {
        return h.redirect("/favourites");
      }

      return h.redirect(`/places/${place.id}`);
    },
  },
};
