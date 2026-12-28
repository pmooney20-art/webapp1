import { db } from "../models/db.js";
import { canViewPlace } from "../models/place-permissions.js";
import { serializeForHtmlScript } from "../services/view-security.js";

export const mapController = {
  index: {
    auth: {
      strategy: "session",
      mode: "try",
    },

    async handler(request, h) {
      const places = await db.placeStore.getAllPlaces();

      const user = request.auth.isAuthenticated
        ? request.auth.credentials
        : null;

      const mapPlaces = places
        .filter((place) => canViewPlace(user, place))
        .filter(
          (place) =>
            Number.isFinite(Number(place.latitude)) &&
            Number.isFinite(Number(place.longitude)) &&
            place.latitude !== "" &&
            place.longitude !== "" &&
            place.latitude != null &&
            place.longitude != null,
        )
        .map((place) => ({
          id: place.id,
          name: place.name,
          latitude: Number(place.latitude),
          longitude: Number(place.longitude),
        }));

      return h.view("map", {
        title: "Places Map",
        placesJson: serializeForHtmlScript(mapPlaces),
      });
    },
  },
};
