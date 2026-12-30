import Boom from "@hapi/boom";
import { db } from "../models/db.js";
import { ReviewSpec } from "../models/joi-schemas.js";
import {
  isValidRating,
  buildRatingOptions,
  calculateRatingSummary,
} from "../models/place-ratings.js";
import {
  canManagePlace,
  canSharePlace,
  canViewPlace,
  getUserId,
} from "../models/place-permissions.js";
import {
  canAddReview,
  canManageReview,
  ownsReview,
} from "../models/review-permissions.js";

function currentUser(request) {
  return request.auth.isAuthenticated ? request.auth.credentials : null;
}

export async function renderPlaceDetails(
  request,
  h,
  place,
  extraContext = {},
  status = 200,
) {
  const user = currentUser(request);

  if (!canViewPlace(user, place)) {
    return Boom.notFound("Place not found");
  }

  const reviews = await db.reviewStore.getReviewsForPlace(place.id);
  const alreadyReviewed = reviews.some((review) => ownsReview(user, review));

  const userId = getUserId(user);

  const isFavourite = userId
    ? await db.favouriteStore.isFavourite(userId, place.id)
    : false;

  return h
    .view("place-details", {
      title: place.name,
      place,
      canManage: canManagePlace(user, place),
      sharePath: canSharePlace(place)
        ? `/share/${encodeURIComponent(place.id)}`
        : null,
      canFavourite: Boolean(userId),
      isFavourite,
      ...calculateRatingSummary(reviews),
      ratingOptions: buildRatingOptions(extraContext.reviewRating),
      reviews: reviews.map((review) => ({
        ...review,
        hasRating: isValidRating(review.rating),
        ratingOptions: buildRatingOptions(review.rating),
        dateLabel: new Date(review.createdAt).toLocaleDateString("en-IE", {
          timeZone: "UTC",
        }),
        canManageReview: canManageReview(user, review),
      })),
      reviewCount: reviews.length,
      canWriteReview: canAddReview(user, place) && !alreadyReviewed,
      alreadyReviewed,
      showReviewLogin: place.isPublic === true && !user,
      ...extraContext,
    })
    .code(status);
}

export const reviewController = {
  create: {
    async handler(request, h) {
      const user = currentUser(request);
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(user, place)) {
        return Boom.notFound("Place not found");
      }

      if (!canAddReview(user, place)) {
        return Boom.forbidden("You cannot review this place");
      }

      const validation = ReviewSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return renderPlaceDetails(
          request,
          h,
          place,
          {
            reviewErrors: validation.error.details,
            reviewRating: request.payload?.rating,
            reviewText:
              typeof request.payload?.comment === "string"
                ? request.payload.comment
                : "",
          },
          400,
        );
      }

      try {
        await db.reviewStore.addReview({
          place: place.id,
          author: getUserId(user),
          comment: validation.value.comment,
          rating: validation.value.rating,
        });
      } catch (error) {
        if (error.code === 11000) {
          return renderPlaceDetails(
            request,
            h,
            place,
            {
              reviewErrors: [
                { message: "You have already reviewed this place." },
              ],
            },
            409,
          );
        }

        throw error;
      }

      return h.redirect(`/places/${place.id}#reviews`);
    },
  },

  update: {
    async handler(request, h) {
      const user = currentUser(request);
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(user, place)) {
        return Boom.notFound("Place not found");
      }

      const review = await db.reviewStore.getReviewForPlace(
        place.id,
        request.params.reviewId,
      );

      if (!review) {
        return Boom.notFound("Review not found");
      }

      if (!canManageReview(user, review)) {
        return Boom.forbidden("You cannot modify this review");
      }

      const validation = ReviewSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return renderPlaceDetails(
          request,
          h,
          place,
          {
            reviewErrors: validation.error.details,
          },
          400,
        );
      }

      const updated = await db.reviewStore.updateReview(
        place.id,
        review.id,
        validation.value.comment,
        validation.value.rating,
      );

      if (!updated) {
        return Boom.notFound("Review not found");
      }

      return h.redirect(`/places/${place.id}#reviews`);
    },
  },

  remove: {
    async handler(request, h) {
      const user = currentUser(request);
      const place = await db.placeStore.getPlaceById(request.params.id);

      if (!canViewPlace(user, place)) {
        return Boom.notFound("Place not found");
      }

      const review = await db.reviewStore.getReviewForPlace(
        place.id,
        request.params.reviewId,
      );

      if (!review) {
        return Boom.notFound("Review not found");
      }

      if (!canManageReview(user, review)) {
        return Boom.forbidden("You cannot delete this review");
      }

      const deleted = await db.reviewStore.deleteReview(place.id, review.id);

      if (!deleted) {
        return Boom.notFound("Review not found");
      }

      return h.redirect(`/places/${place.id}#reviews`);
    },
  },
};
