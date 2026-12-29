import { assert } from "chai";
import { ReviewSpec } from "../../src/models/joi-schemas.js";
import { Review } from "../../src/models/mongo/review.js";
import {
  buildRatingOptions,
  calculateRatingSummary,
  summariseRatingsByPlace,
  sortPlacesByRating,
} from "../../src/models/place-ratings.js";

suite("Rating Tests", () => {
  test("accepts every whole rating from one to five", () => {
    for (let rating = 1; rating <= 5; rating += 1) {
      const result = ReviewSpec.validate({
        comment: "Great place",
        rating,
      });

      assert.isUndefined(result.error);
      assert.equal(result.value.rating, rating);
    }
  });

  test("rejects missing and invalid ratings", () => {
    for (const rating of [undefined, null, "", 0, 6, 2.5, "invalid"]) {
      assert.isDefined(
        ReviewSpec.validate({
          comment: "Great place",
          rating,
        }).error,
      );
    }
  });

  test("calculates an average and rating count", () => {
    const result = calculateRatingSummary([
      { rating: 5 },
      { rating: 4 },
      { rating: 2 },
    ]);

    assert.closeTo(result.averageRating, 11 / 3, 0.0001);
    assert.equal(result.ratingLabel, "3.7");
    assert.equal(result.ratingCount, 3);
    assert.isTrue(result.hasRatings);
  });

  test("excludes old reviews without ratings and invalid ratings", () => {
    const result = calculateRatingSummary([
      { rating: 5 },
      {},
      { rating: null },
      { rating: 0 },
      { rating: 3.5 },
    ]);

    assert.equal(result.averageRating, 5);
    assert.equal(result.ratingCount, 1);
  });

  test("represents an unrated place without a zero-star rating", () => {
    assert.deepEqual(calculateRatingSummary([{}]), {
      averageRating: null,
      ratingCount: 0,
      hasRatings: false,
      ratingLabel: null,
    });
  });

  test("keeps ratings separated by place", () => {
    const summaries = summariseRatingsByPlace([
      { place: "a", rating: 5 },
      { place: "a", rating: 3 },
      { place: "b", rating: 2 },
    ]);

    assert.equal(summaries.get("a").averageRating, 4);
    assert.equal(summaries.get("b").averageRating, 2);
    assert.isFalse(summaries.has("c"));
  });

  test("sorts highest rated first, then rating count, with unrated last", () => {
    const places = [
      { name: "Unrated", averageRating: null, ratingCount: 0 },
      { name: "Popular", averageRating: 4, ratingCount: 10 },
      { name: "Excellent", averageRating: 5, ratingCount: 1 },
      { name: "Good", averageRating: 4, ratingCount: 2 },
    ];

    assert.deepEqual(
      sortPlacesByRating(places).map((place) => place.name),
      ["Excellent", "Popular", "Good", "Unrated"],
    );

    assert.equal(places[0].name, "Unrated");
  });

  test("preselects the current rating", () => {
    assert.deepEqual(
      buildRatingOptions("4")
        .filter((option) => option.selected)
        .map((option) => option.value),
      [4],
    );

    assert.isFalse(
      buildRatingOptions(undefined).some((option) => option.selected),
    );
  });

  test("Mongo schema allows legacy reviews but rejects invalid ratings", async () => {
    const legacy = new Review({
      place: "507f1f77bcf86cd799439011",
      author: "507f1f77bcf86cd799439012",
      comment: "Great place",
    });

    await legacy.validate();

    for (const rating of [0, 6, 2.5]) {
      legacy.rating = rating;

      try {
        await legacy.validate();
        assert.fail("Expected validation to reject rating");
      } catch (error) {
        assert.property(error.errors, "rating");
      }
    }
  });
});
