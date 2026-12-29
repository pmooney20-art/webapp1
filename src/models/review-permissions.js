import { getUserId, ownsPlace } from "./place-permissions.js";

export function canAddReview(user, place) {
  return Boolean(
    getUserId(user) && place?.isPublic === true && !ownsPlace(user, place),
  );
}

export function ownsReview(user, review) {
  const userId = getUserId(user);

  return Boolean(
    userId && review?.authorId != null && userId === String(review.authorId),
  );
}

export function canManageReview(user, review) {
  return Boolean(
    getUserId(user) &&
    review &&
    (user.role === "admin" || ownsReview(user, review)),
  );
}
