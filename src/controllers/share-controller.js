import Boom from "@hapi/boom";
import { fileURLToPath } from "node:url";
import { db } from "../models/db.js";
import { canSharePlace } from "../models/place-permissions.js";

const shareScriptPath = fileURLToPath(
  new URL("../public/share.js", import.meta.url),
);

export const shareController = {
  script: {
    auth: false,

    handler(request, h) {
      return h.file(shareScriptPath);
    },
  },

  open: {
    auth: false,

    async handler(request, h) {
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canSharePlace(place)) {
        return Boom.notFound("Place not found");
      }

      return h
        .redirect(`/places/${encodeURIComponent(place.id)}`)
        .header("Cache-Control", "no-store");
    },
  },
};
