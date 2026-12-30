import { assert } from "chai";
import { Script } from "node:vm";
import Hapi from "@hapi/hapi";
import Vision from "@hapi/vision";
import Cookie from "@hapi/cookie";
import Inert from "@hapi/inert";
import Handlebars from "handlebars";
import Joi from "joi";
import { db } from "../../src/models/db.js";
import { canSharePlace } from "../../src/models/place-permissions.js";
import { webRoutes } from "../../src/web-routes.js";

suite("Sharing Tests", () => {
  const owner = { id: "owner", role: "user" };
  const admin = { id: "admin", role: "admin" };

  let server;
  let originalStores;
  let places;

  function inject(url, user) {
    return server.inject({
      method: "GET",
      url,
      ...(user ? { auth: { strategy: "session", credentials: user } } : {}),
    });
  }

  suiteSetup(async () => {
    originalStores = {
      placeStore: db.placeStore,
      reviewStore: db.reviewStore,
      favouriteStore: db.favouriteStore,
    };

    server = Hapi.server({ port: 0 });

    await server.register([Vision, Cookie, Inert]);

    server.auth.strategy("session", "cookie", {
      cookie: {
        name: "test-session",
        password: "temporary-test-secret-123456789012345",
        isSecure: false,
      },
      redirectTo: "/",
    });

    server.auth.default("session");
    server.validator(Joi);

    server.views({
      engines: { hbs: Handlebars },
      relativeTo: process.cwd(),
      path: "src/views",
      partialsPath: "src/views/partials",
      layout: false,
    });

    server.route(webRoutes);
    await server.initialize();
  });

  setup(() => {
    places = [
      {
        id: "public",
        name: "Public Park",
        owner: owner.id,
        isPublic: true,
      },
      {
        id: "private",
        name: "Private Garden",
        owner: owner.id,
        isPublic: false,
      },
      {
        id: "legacy",
        name: "Legacy Place",
        owner: owner.id,
      },
    ];

    db.placeStore = {
      getPlaceById: async (id) =>
        places.find((place) => place.id === id) ?? null,
    };

    db.reviewStore = {
      getReviewsForPlace: async () => [],
    };

    db.favouriteStore = {
      isFavourite: async () => false,
    };
  });

  suiteTeardown(async () => {
    try {
      if (server) {
        await server.stop();
      }
    } finally {
      Object.assign(db, originalStores);
    }
  });

  test("only explicitly public POIs can be shared", () => {
    assert.isTrue(canSharePlace(places[0]));
    assert.isFalse(canSharePlace(places[1]));
    assert.isFalse(canSharePlace(places[2]));
    assert.isFalse(canSharePlace({ isPublic: "true" }));
    assert.isFalse(canSharePlace(null));
  });

  test("guests can open a shared public POI", async () => {
    const response = await inject("/share/public");

    assert.equal(response.statusCode, 302);
    assert.equal(response.headers.location, "/places/public");
    assert.equal(response.headers["cache-control"], "no-store");

    const destination = await inject(response.headers.location);

    assert.equal(destination.statusCode, 200);
    assert.include(destination.payload, "Public Park");
  });

  test("public details display a share link for guests and signed-in users", async () => {
    const guest = await inject("/places/public");
    const signedIn = await inject("/places/public", owner);

    assert.equal(guest.statusCode, 200);
    assert.include(guest.payload, "Share this place");
    assert.match(guest.payload, /href="\/share\/public"/);
    assert.include(guest.payload, "Copy Link");
    assert.include(guest.payload, "/assets/share.js");

    assert.equal(signedIn.statusCode, 200);
    assert.match(signedIn.payload, /href="\/share\/public"/);
  });

  test("serves the sharing controls as valid JavaScript", async () => {
    const response = await inject("/assets/share.js");

    assert.equal(response.statusCode, 200);
    assert.match(response.headers["content-type"], /javascript/);
    assert.doesNotThrow(() => new Script(response.payload));
  });

  test("private details do not offer sharing even to owners or admins", async () => {
    const ownersView = await inject("/places/private", owner);
    const adminsView = await inject("/places/private", admin);

    assert.equal(ownersView.statusCode, 200);
    assert.notInclude(ownersView.payload, "Share this place");

    assert.equal(adminsView.statusCode, 200);
    assert.notInclude(adminsView.payload, "Share this place");
  });

  test("private and legacy share links return not found", async () => {
    assert.equal((await inject("/share/private")).statusCode, 404);

    assert.equal((await inject("/share/legacy")).statusCode, 404);

    assert.equal((await inject("/share/private", owner)).statusCode, 404);
  });

  test("a previously shared link stops working when a place becomes private", async () => {
    assert.equal((await inject("/share/public")).statusCode, 302);

    places[0].isPublic = false;

    assert.equal((await inject("/share/public")).statusCode, 404);

    assert.equal((await inject("/places/public")).statusCode, 404);

    assert.equal((await inject("/places/public", owner)).statusCode, 200);

    places[0].isPublic = true;

    assert.equal((await inject("/share/public")).statusCode, 302);
  });

  test("missing or deleted places cannot be shared", async () => {
    assert.equal((await inject("/share/missing")).statusCode, 404);

    places = places.filter((place) => place.id !== "public");

    assert.equal((await inject("/share/public")).statusCode, 404);
  });
});
