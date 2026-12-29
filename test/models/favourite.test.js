import { assert } from "chai";
import Hapi from "@hapi/hapi";
import Vision from "@hapi/vision";
import Cookie from "@hapi/cookie";
import Handlebars from "handlebars";
import Joi from "joi";
import { db } from "../../src/models/db.js";
import { Favourite } from "../../src/models/mongo/favourite.js";
import { calculateRatingSummary } from "../../src/models/place-ratings.js";
import { webRoutes } from "../../src/web-routes.js";

suite("Favourite Tests", () => {
  const owner = { id: "owner", role: "user" };
  const alice = { id: "alice", role: "user" };
  const bob = { id: "bob", role: "user" };

  let server;
  let originalStores;
  let places;
  let favourites;
  let requestedRatingIds;

  function inject(method, url, user, payload) {
    return server.inject({
      method,
      url,
      ...(user ? { auth: { strategy: "session", credentials: user } } : {}),
      ...(payload ? { payload } : {}),
    });
  }

  suiteSetup(async () => {
    originalStores = {
      placeStore: db.placeStore,
      reviewStore: db.reviewStore,
      favouriteStore: db.favouriteStore,
    };

    server = Hapi.server({ port: 0 });

    await server.register([Vision, Cookie]);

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
    ];

    favourites = new Set();
    requestedRatingIds = [];

    db.placeStore = {
      getPlaceById: async (id) =>
        places.find((place) => place.id === id) ?? null,
    };

    db.reviewStore = {
      getReviewsForPlace: async () => [],

      getRatingSummaries: async (ids) => {
        requestedRatingIds = ids;

        return new Map(
          ids.map((id) => [id, calculateRatingSummary([{ rating: 4 }])]),
        );
      },
    };

    db.favouriteStore = {
      isFavourite: async (userId, placeId) =>
        favourites.has(`${userId}:${placeId}`),

      getPlacesForUser: async (userId) =>
        places.filter((place) => favourites.has(`${userId}:${place.id}`)),

      addFavourite: async (userId, placeId) =>
        favourites.add(`${userId}:${placeId}`),

      removeFavourite: async (userId, placeId) =>
        favourites.delete(`${userId}:${placeId}`),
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

  test("requires login to list, add or remove favourites", async () => {
    assert.equal((await inject("GET", "/favourites")).statusCode, 302);

    assert.equal(
      (await inject("POST", "/places/public/favourite")).statusCode,
      302,
    );

    assert.equal(
      (await inject("POST", "/places/public/favourite/remove")).statusCode,
      302,
    );

    assert.equal(favourites.size, 0);
  });

  test("adds a favourite for the authenticated user only", async () => {
    const response = await inject("POST", "/places/public/favourite", alice, {
      user: bob.id,
    });

    assert.equal(response.statusCode, 302);
    assert.equal(response.headers.location, "/places/public");
    assert.isTrue(favourites.has("alice:public"));
    assert.isFalse(favourites.has("bob:public"));
  });

  test("adding the same place twice leaves one favourite", async () => {
    await inject("POST", "/places/public/favourite", alice);
    await inject("POST", "/places/public/favourite", alice);

    assert.equal(favourites.size, 1);
  });

  test("only displays the current user's favourites and ratings", async () => {
    await inject("POST", "/places/public/favourite", alice);

    const alicesList = await inject("GET", "/favourites", alice);
    const bobsList = await inject("GET", "/favourites", bob);

    assert.equal(alicesList.statusCode, 200);
    assert.include(alicesList.payload, "Public Park");
    assert.match(alicesList.payload, /4\.0\s*\/ 5/);

    assert.equal(bobsList.statusCode, 200);
    assert.notInclude(bobsList.payload, "Public Park");
  });

  test("blocks inaccessible private places but permits an owner's own place", async () => {
    assert.equal(
      (await inject("POST", "/places/private/favourite", alice)).statusCode,
      404,
    );

    assert.equal(
      (await inject("POST", "/places/missing/favourite", alice)).statusCode,
      404,
    );

    assert.equal(
      (await inject("POST", "/places/private/favourite", owner)).statusCode,
      302,
    );

    assert.isTrue(favourites.has("owner:private"));
    assert.isFalse(favourites.has("alice:private"));
  });

  test("hides favourites that are no longer visible", async () => {
    await inject("POST", "/places/public/favourite", alice);

    places[0].isPublic = false;

    const response = await inject("GET", "/favourites", alice);

    assert.equal(response.statusCode, 200);
    assert.notInclude(response.payload, "Public Park");
    assert.deepEqual(requestedRatingIds, []);

    places[0].isPublic = true;

    const visibleAgain = await inject("GET", "/favourites", alice);

    assert.include(visibleAgain.payload, "Public Park");
  });

  test("displays the correct favourite button for each user", async () => {
    const guest = await inject("GET", "/places/public");

    assert.notInclude(guest.payload, "Add to Favourites");

    const before = await inject("GET", "/places/public", alice);

    assert.include(before.payload, "Add to Favourites");

    await inject("POST", "/places/public/favourite", alice);

    const after = await inject("GET", "/places/public", alice);

    assert.include(after.payload, "Remove Favourite");

    const others = await inject("GET", "/places/public", bob);

    assert.include(others.payload, "Add to Favourites");
  });

  test("removes only the current user's favourite", async () => {
    await inject("POST", "/places/public/favourite", alice);
    await inject("POST", "/places/public/favourite", bob);

    const response = await inject(
      "POST",
      "/places/public/favourite/remove",
      bob,
      {
        user: alice.id,
        from: "favourites",
      },
    );

    assert.equal(response.statusCode, 302);
    assert.equal(response.headers.location, "/favourites");
    assert.isTrue(favourites.has("alice:public"));
    assert.isFalse(favourites.has("bob:public"));
  });

  test("defines a unique user and place index in MongoDB", () => {
    const index = Favourite.schema
      .indexes()
      .find(([fields]) => fields.user === 1 && fields.place === 1);

    assert.isDefined(index);
    assert.isTrue(index[1].unique);
  });
});
