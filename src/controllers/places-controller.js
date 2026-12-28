import Boom from "@hapi/boom";
import { db } from "../models/db.js";
import { PlaceSpec } from "../models/joi-schemas.js";
import { categories } from "../models/categories.js";
import { canManagePlace, getUserId } from "../models/place-permissions.js";

function addPermissions(places, user) {
  return places.map((place) => ({
    ...place,
    canManage: canManagePlace(user, place),
  }));
}

export const placesController = {
  index: {
    auth: {
      strategy: "session",
      mode: "try",
    },

    handler(request, h) {
      return h.view("home", {
        title: "Places of Interest",
      });
    },
  },

  dashboard: {
    handler(request, h) {
      return h.view("dashboard", {
        title: "Dashboard",
      });
    },
  },

  list: {
    async handler(request, h) {
      const selectedCategory = request.query.category || "";
      const allPlaces = await db.placeStore.getAllPlaces();

      const places = selectedCategory
        ? allPlaces.filter((place) => place.category === selectedCategory)
        : allPlaces;

      return h.view("places", {
        title: "Explore Places",
        places: addPermissions(places, request.auth.credentials),
        categories,
        selectedCategory,
      });
    },
  },

  addPlace: {
    async handler(request, h) {
      const validation = PlaceSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        const places = await db.placeStore.getAllPlaces();

        return h
          .view("places", {
            title: "Explore Places",
            places: addPermissions(places, request.auth.credentials),
            categories,
            errors: validation.error.details,
            values: request.payload,
          })
          .code(400);
      }

      const owner = getUserId(request.auth.credentials);

      if (!owner) {
        return Boom.unauthorized("Login required");
      }

      await db.placeStore.addPlace({
        ...validation.value,
        owner,
      });

      return h.redirect("/places");
    },
  },

  editPlace: {
    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!place) {
        return h.response("Place not found").code(404);
      }

      if (!canManagePlace(request.auth.credentials, place)) {
        return Boom.forbidden("You cannot modify this place");
      }

      return h.view("edit-place", {
        title: "Edit Place",
        place,
        categories,
      });
    },
  },

  updatePlace: {
    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!place) {
        return h.response("Place not found").code(404);
      }

      if (!canManagePlace(request.auth.credentials, place)) {
        return Boom.forbidden("You cannot modify this place");
      }

      const validation = PlaceSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return h
          .view("edit-place", {
            title: "Edit Place",
            place: {
              id: place.id,
              ...request.payload,
            },
            categories,
            errors: validation.error.details,
          })
          .code(400);
      }

      await db.placeStore.updatePlace(place.id, {
        ...place,
        ...validation.value,
      });

      return h.redirect("/places");
    },
  },

  deletePlace: {
    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!place) {
        return h.response("Place not found").code(404);
      }

      if (!canManagePlace(request.auth.credentials, place)) {
        return Boom.forbidden("You cannot modify this place");
      }

      await db.placeStore.deletePlaceById(place.id);

      return h.redirect("/places");
    },
  },

  showPlace: {
    auth: {
      strategy: "session",
      mode: "try",
    },

    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!place) {
        return h.response("Place not found").code(404);
      }

      const user = request.auth.isAuthenticated
        ? request.auth.credentials
        : null;

      return h.view("place-details", {
        title: place.name,
        place,
        canManage: canManagePlace(user, place),
      });
    },
  },
};
