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
    comment: {
      type: String,
      trim: true,
      required: true,
      minlength: 3,
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  },
);

reviewSchema.index({ place: 1, author: 1 }, { unique: true });

reviewSchema.index({ author: 1 });

export const Review = Mongoose.model("Review", reviewSchema);
