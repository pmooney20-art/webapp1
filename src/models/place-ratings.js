export function isValidRating(rating) {
  return Number.isInteger(rating) && rating >= 1 && rating <= 5;
}

export function buildRatingOptions(selected) {
  return [1, 2, 3, 4, 5].map((value) => ({
    value,
    selected: value === selected || String(value) === selected,
  }));
}

export function calculateRatingSummary(reviews) {
  const ratings = reviews.map((review) => review.rating).filter(isValidRating);

  const ratingCount = ratings.length;

  const averageRating = ratingCount
    ? ratings.reduce((sum, rating) => sum + rating, 0) / ratingCount
    : null;

  return {
    averageRating,
    ratingCount,
    hasRatings: ratingCount > 0,
    ratingLabel: averageRating === null ? null : averageRating.toFixed(1),
  };
}

export function summariseRatingsByPlace(reviews) {
  const grouped = new Map();

  reviews.forEach((review) => {
    const id = String(review.place);

    if (!grouped.has(id)) {
      grouped.set(id, []);
    }

    grouped.get(id).push(review);
  });

  return new Map(
    Array.from(grouped, ([id, entries]) => [
      id,
      calculateRatingSummary(entries),
    ]),
  );
}

export function sortPlacesByRating(places) {
  return [...places].sort(
    (a, b) =>
      (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
      b.ratingCount - a.ratingCount ||
      a.name.localeCompare(b.name),
  );
}
