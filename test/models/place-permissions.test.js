import { assert } from "chai";
import { canManagePlace } from "../../src/models/place-permissions.js";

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

const place = {
  id: "place-1",
  owner: "user-1",
};

suite("Place Permissions Tests", () => {
  test("owner can manage their place", () => {
    assert.isTrue(canManagePlace(owner, place));
  });

  test("another user cannot manage the place", () => {
    assert.isFalse(canManagePlace(otherUser, place));
  });

  test("administrator can manage another user's place", () => {
    assert.isTrue(canManagePlace(admin, place));
  });

  test("guest cannot manage a place", () => {
    assert.isFalse(canManagePlace(null, place));
  });

  test("ordinary user cannot manage an unowned place", () => {
    assert.isFalse(canManagePlace(owner, { owner: null }));
  });

  test("administrator can manage an unowned place", () => {
    assert.isTrue(canManagePlace(admin, { owner: null }));
  });
});