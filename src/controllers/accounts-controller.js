import { db } from "../models/db.js";
import { UserSpec, UserCredentialsSpec } from "../models/joi-schemas.js";

export const accountsController = {
  showSignup: {
    auth: {
      strategy: "session",
      mode: "try",
    },

    handler(request, h) {
      return h.view("signup-view", {
        title: "Sign up for Places of Interest",
      });
    },
  },

  signup: {
    auth: {
      strategy: "session",
      mode: "try",
    },

    async handler(request, h) {
      const validation = UserSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return h
          .view("signup-view", {
            title: "Sign up",
            errors: validation.error.details,
          })
          .code(400);
      }

      try {
        await db.userStore.addUser(validation.value);
      } catch (error) {
        if (error.code === 11000) {
          return h
            .view("signup-view", {
              title: "Sign up",
              errors: [
                {
                  message: "Unable to register using these details.",
                },
              ],
            })
            .code(409);
        }

        throw error;
      }

      return h.redirect("/login");
    },
  },

  showLogin: {
    auth: {
      strategy: "session",
      mode: "try",
    },

    handler(request, h) {
      return h.view("login-view", {
        title: "Login to Places of Interest",
      });
    },
  },

  login: {
    auth: {
      strategy: "session",
      mode: "try",
    },

    async handler(request, h) {
      const validation = UserCredentialsSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return h
          .view("login-view", {
            title: "Log in",
            errors: validation.error.details,
          })
          .code(400);
      }

      const { email, password } = validation.value;
      const user = await db.userStore.getUserByEmail(email);

      if (!user || user.password !== password) {
        return h
          .view("login-view", {
            title: "Log in",
            errors: [
              {
                message: "Invalid email or password.",
              },
            ],
          })
          .code(401);
      }

      request.cookieAuth.set({
        id: user.id || String(user._id),
      });

      return h.redirect("/dashboard");
    },
  },

  logout: {
    handler(request, h) {
      request.cookieAuth.clear();

      return h.redirect("/");
    },
  },

  async validate(request, session) {
    const user = await db.userStore.getUserById(session.id);

    if (!user) {
      return {
        isValid: false,
      };
    }

    return {
      isValid: true,
      credentials: user,
    };
  },
};
