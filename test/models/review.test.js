import { assert } from "chai";
import { ReviewSpec } from "../../src/models/joi-schemas.js";

import {
  canAddReview,
  canManageReview,
  ownsReview,
} from "../../src/models/review-permissions.js";

const owner = {
  id: "owner",
  role: "user",
};

const author = {
  id: "author",
  role: "user",
};

const otherUser = {
  id: "other",
  role: "user",
};

const admin = {
  id: "admin",
  role: "admin",
};

const place = {
  id: "place",
  owner: owner.id,
  isPublic: true,
};

const review = {
  id: "review",
  placeId: place.id,
  authorId: author.id,
  comment: "Great place!",
};

suite("Review Tests", () => {
  test("accepts and normalises review text", () => {
    const { error, value } = ReviewSpec.validate({
      comment: "  Great place!  ",
    });

    assert.isUndefined(error);
    assert.equal(value.comment, "Great place!");
  });

  test("rejects empty or overly long reviews", () => {
    assert.isDefined(
      ReviewSpec.validate({
        comment: "",
      }).error,
    );

    assert.isDefined(
      ReviewSpec.validate({
        comment: "x".repeat(1001),
      }).error,
    );
  });

  test("rejects HTML and unexpected fields", () => {
    assert.isDefined(
      ReviewSpec.validate({
        comment: "<b>Test</b>",
      }).error,
    );

    assert.isDefined(
      ReviewSpec.validate({
        comment: "Great place!",
        author: "fake",
      }).error,
    );
  });

  test("logged-in user can review another user's public place", () => {
    assert.isTrue(canAddReview(author, place));
  });

  test("guest cannot add a review", () => {
    assert.isFalse(canAddReview(null, place));
  });

  test("owner cannot review their own place", () => {
    assert.isFalse(canAddReview(owner, place));
  });

  test("private places do not accept new reviews", () => {
    assert.isFalse(
      canAddReview(author, {
        ...place,
        isPublic: false,
      }),
    );

    assert.isFalse(
      canAddReview(admin, {
        ...place,
        isPublic: false,
      }),
    );
  });

  test("review author can manage their review", () => {
    assert.isTrue(ownsReview(author, review));
    assert.isTrue(canManageReview(author, review));
  });

  test("other users and place owner cannot modify a review", () => {
    assert.isFalse(canManageReview(otherUser, review));
    assert.isFalse(canManageReview(owner, review));
    assert.isFalse(canManageReview(null, review));
  });

  test("administrator can manage a review", () => {
    assert.isTrue(canManageReview(admin, review));
  });
});
