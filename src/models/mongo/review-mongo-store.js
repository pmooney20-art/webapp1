import Mongoose from "mongoose";
import { Review } from "./review.js";
import { isValidRating, summariseRatingsByPlace } from "../place-ratings.js";

function normaliseReview(review) {
  if (!review) {
    return null;
  }

  const author = review.author;
  const authorId = author?._id ?? author;
  const authorName = author
    ? [author.firstName, author.lastName].filter(Boolean).join(" ")
    : "";

  return {
    id: String(review._id),
    placeId: String(review.place),
    authorId: authorId == null ? null : String(authorId),
    authorName: authorName || "Former user",
    rating: isValidRating(review.rating) ? review.rating : null,
    comment: review.comment,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

export const reviewMongoStore = {
  async init() {
    await Review.createIndexes();
  },

  async getReviewsForPlace(placeId) {
    if (!Mongoose.isValidObjectId(placeId)) {
      return [];
    }

    const reviews = await Review.find({ place: placeId })
      .sort({ createdAt: -1 })
      .populate("author", "firstName lastName")
      .lean();

    return reviews.map(normaliseReview);
  },

  async getRatingSummaries(placeIds) {
    const ids = placeIds.filter((id) => Mongoose.isValidObjectId(id));

    if (!ids.length) {
      return new Map();
    }

    const reviews = await Review.find({
      place: { $in: ids },
      rating: { $in: [1, 2, 3, 4, 5] },
    })
      .select("place rating -_id")
      .lean();

    return summariseRatingsByPlace(reviews);
  },

  async getReviewForPlace(placeId, reviewId) {
    if (
      !Mongoose.isValidObjectId(placeId) ||
      !Mongoose.isValidObjectId(reviewId)
    ) {
      return null;
    }

    const review = await Review.findOne({
      _id: reviewId,
      place: placeId,
    }).lean();

    return normaliseReview(review);
  },

  async addReview(review) {
    const saved = await Review.create({
      place: review.place,
      author: review.author,
      rating: review.rating,
      comment: review.comment,
    });

    return normaliseReview(saved);
  },

  async updateReview(placeId, reviewId, comment, rating) {
    if (
      !Mongoose.isValidObjectId(placeId) ||
      !Mongoose.isValidObjectId(reviewId)
    ) {
      return null;
    }

    const updated = await Review.findOneAndUpdate(
      { _id: reviewId, place: placeId },
      { $set: { comment, rating } },
      { new: true, runValidators: true },
    ).lean();

    return normaliseReview(updated);
  },

  async deleteReview(placeId, reviewId) {
    if (
      !Mongoose.isValidObjectId(placeId) ||
      !Mongoose.isValidObjectId(reviewId)
    ) {
      return false;
    }

    const result = await Review.deleteOne({
      _id: reviewId,
      place: placeId,
    });

    return result.deletedCount === 1;
  },
};
