import { assert } from "chai";
import { canViewPlace, ownsPlace } from "../../src/models/place-permissions.js";

const owner = {
  id: "user-1",
  role: "user",
};

const otherUser = {
  id: "user-2",
  role: "user",
};

const admin = {
  id: "admin-1",
  role: "admin",
};

const privatePlace = {
  id: "place-1",
  owner: "user-1",
  isPublic: false,
};

const publicPlace = {
  id: "place-2",
  owner: "user-1",
  isPublic: true,
};

suite("Place Visibility Tests", () => {
  test("owner can view their private place", () => {
    assert.isTrue(canViewPlace(owner, privatePlace));
  });

  test("another user cannot view a private place", () => {
    assert.isFalse(canViewPlace(otherUser, privatePlace));
  });

  test("guest cannot view a private place", () => {
    assert.isFalse(canViewPlace(null, privatePlace));
  });

  test("another user can view a public place", () => {
    assert.isTrue(canViewPlace(otherUser, publicPlace));
  });

  test("guest can view a public place", () => {
    assert.isTrue(canViewPlace(null, publicPlace));
  });

  test("administrator can view a private place", () => {
    assert.isTrue(canViewPlace(admin, privatePlace));
  });

  test("legacy places are treated as private", () => {
    assert.isFalse(canViewPlace(otherUser, { id: "legacy" }));
  });

  test("administrator does not own another user's place", () => {
    assert.isFalse(ownsPlace(admin, privatePlace));
  });
});
