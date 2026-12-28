import Boom from "@hapi/boom";
import Joi from "joi";
import { db } from "../models/db.js";
import { PlaceSpec } from "../models/joi-schemas.js";
import {
  canManagePlace,
  canViewPlace,
  getUserId,
} from "../models/place-permissions.js";

export const placeApi = {
  find: {
    auth: "jwt",

    async handler(request, h) {
      try {
        const places = await db.placeStore.getAllPlaces();

        return places.filter((place) =>
          canViewPlace(request.auth.credentials, place),
        );
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },

    tags: ["api"],
    description: "Get visible places",
    notes: "Returns places that the authenticated user can view",
  },

  findOne: {
    auth: "jwt",

    validate: {
      params: {
        id: Joi.string().required(),
      },
    },

    async handler(request, h) {
      try {
        const place = await db.placeStore.getPlaceById(request.params.id);

        if (!canViewPlace(request.auth.credentials, place)) {
          return Boom.notFound("No place with this ID");
        }

        return place;
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },

    tags: ["api"],
    description: "Find a place",
    notes: "Returns a place when the user has permission to view it",
  },

  create: {
    auth: "jwt",

    validate: {
      payload: PlaceSpec,
    },

    async handler(request, h) {
      try {
        const owner = getUserId(request.auth.credentials);

        if (!owner) {
          return Boom.unauthorized("Login required");
        }

        const place = {
          ...request.payload,
          isPublic: request.payload.isPublic ?? false,
          owner,
        };

        const newPlace = await db.placeStore.addPlace(place);

        if (newPlace) {
          return h.response(newPlace).code(201);
        }

        return Boom.badImplementation("Error creating place");
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },

    tags: ["api"],
    description: "Create a place",
    notes: "Returns the newly created place",
  },

  deleteOne: {
    auth: "jwt",

    validate: {
      params: {
        id: Joi.string().required(),
      },
    },

    async handler(request, h) {
      try {
        const place = await db.placeStore.getPlaceById(request.params.id);

        if (!canViewPlace(request.auth.credentials, place)) {
          return Boom.notFound("No place with this ID");
        }

        if (!canManagePlace(request.auth.credentials, place)) {
          return Boom.forbidden("You cannot modify this place");
        }

        await db.placeStore.deletePlaceById(request.params.id);

        return h.response().code(204);
      } catch (err) {
        return Boom.serverUnavailable("Database Error");
      }
    },

    tags: ["api"],
    description: "Delete a place",
  },
};
