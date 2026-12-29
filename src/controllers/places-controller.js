import Boom from "@hapi/boom";
import { db } from "../models/db.js";
import { PlaceSpec } from "../models/joi-schemas.js";
import { categories } from "../models/categories.js";
import {
  calculateRatingSummary,
  sortPlacesByRating,
} from "../models/place-ratings.js";
import { renderPlaceDetails } from "./review-controller.js";
import {
  canManagePlace,
  canViewPlace,
  getUserId,
  ownsPlace,
} from "../models/place-permissions.js";

function categoryOptions(selected) {
  return categories.map((value) => ({
    value,
    selected: value === selected,
  }));
}

async function placesView(
  request,
  h,
  myPlaces,
  extraContext = {},
  status = 200,
) {
  const user = request.auth.isAuthenticated ? request.auth.credentials : null;
  const selectedCategory = request.query.category || "";
  const sortByRating = request.query.sort === "rating";
  const allPlaces = await db.placeStore.getAllPlaces();

  const filteredPlaces = allPlaces
    .filter((place) =>
      myPlaces ? ownsPlace(user, place) : place.isPublic === true,
    )
    .filter(
      (place) => !selectedCategory || place.category === selectedCategory,
    );

  const summaries = await db.reviewStore.getRatingSummaries(
    filteredPlaces.map((place) => place.id),
  );

  let places = filteredPlaces.map((place) => ({
    ...place,
    canManage: canManagePlace(user, place),
    ...(summaries.get(place.id) ?? calculateRatingSummary([])),
  }));

  if (sortByRating) {
    places = sortPlacesByRating(places);
  }

  return h
    .view("places", {
      title: myPlaces ? "My Places" : "Explore Places",
      listPath: myPlaces ? "/my-places" : "/places",
      myPlaces,
      places,
      sortByRating,
      categoryOptions: categoryOptions(selectedCategory),
      addCategoryOptions: categoryOptions(extraContext.values?.category),
      ...extraContext,
    })
    .code(status);
}

export const placesController = {
  index: {
    auth: { strategy: "session", mode: "try" },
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
    auth: { strategy: "session", mode: "try" },
    async handler(request, h) {
      return placesView(request, h, false);
    },
  },

  myPlaces: {
    async handler(request, h) {
      return placesView(request, h, true);
    },
  },

  addPlace: {
    async handler(request, h) {
      const validation = PlaceSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return placesView(
          request,
          h,
          true,
          {
            errors: validation.error.details,
            values: request.payload,
          },
          400,
        );
      }

      const owner = getUserId(request.auth.credentials);

      if (!owner) {
        return Boom.unauthorized("Login required");
      }

      await db.placeStore.addPlace({
        ...validation.value,
        isPublic: validation.value.isPublic ?? false,
        owner,
      });

      return h.redirect("/my-places");
    },
  },

  editPlace: {
    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(request.auth.credentials, place)) {
        return Boom.notFound("Place not found");
      }

      if (!canManagePlace(request.auth.credentials, place)) {
        return Boom.forbidden("You cannot modify this place");
      }

      return h.view("edit-place", {
        title: "Edit Place",
        place,
        categoryOptions: categoryOptions(place.category),
      });
    },
  },

  updatePlace: {
    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(request.auth.credentials, place)) {
        return Boom.notFound("Place not found");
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
              ...place,
              ...request.payload,
              id: place.id,
              isPublic:
                request.payload.isPublic === undefined
                  ? place.isPublic === true
                  : request.payload.isPublic === true ||
                    request.payload.isPublic === "true",
            },
            categoryOptions: categoryOptions(request.payload.category),
            errors: validation.error.details,
          })
          .code(400);
      }

      await db.placeStore.updatePlace(place.id, {
        ...place,
        ...validation.value,
      });

      return h.redirect(`/places/${place.id}`);
    },
  },

  deletePlace: {
    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(request.auth.credentials, place)) {
        return Boom.notFound("Place not found");
      }

      if (!canManagePlace(request.auth.credentials, place)) {
        return Boom.forbidden("You cannot modify this place");
      }

      await db.placeStore.deletePlaceById(place.id);

      return h.redirect("/my-places");
    },
  },

  showPlace: {
    auth: { strategy: "session", mode: "try" },

    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);
      return renderPlaceDetails(request, h, place);
    },
  },
};
