import Boom from "@hapi/boom";
import { db } from "../models/db.js";
import { ProfileSpec } from "../models/joi-schemas.js";

function profileDetails(user) {
  return {
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
  };
}

export const profileController = {
  index: {
    async handler(request, h) {
      const userId = request.auth.credentials.id;
      const user = await db.userStore.getUserById(userId);

      if (!user) {
        return Boom.notFound("User not found");
      }

      return h.view("profile", {
        title: "My Profile",
        user: profileDetails(user),
      });
    },
  },

  update: {
    async handler(request, h) {
      const userId = request.auth.credentials.id;
      const user = await db.userStore.getUserById(userId);

      if (!user) {
        return Boom.notFound("User not found");
      }

      const validation = ProfileSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return h
          .view("profile", {
            title: "My Profile",
            user: profileDetails(user),
            errors: validation.error.details,
          })
          .code(400);
      }

      await db.userStore.updateUser(userId, validation.value);

      return h.redirect("/profile");
    },
  },
};
