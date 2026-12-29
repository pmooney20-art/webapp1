import Mongoose from "mongoose";

const { Schema } = Mongoose;

const reviewSchema = new Schema(
  {
    place: {
      type: Schema.Types.ObjectId,
      ref: "Place",
      required: true,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: "Rating must be a whole number",
      },
    },
    comment: {
      type: String,
      trim: true,
      required: true,
      minlength: 3,
      maxlength: 1000,
    },
  },
  { timestamps: true },
);

reviewSchema.index({ place: 1, author: 1 }, { unique: true });
reviewSchema.index({ author: 1 });

export const Review = Mongoose.model("Review", reviewSchema);
