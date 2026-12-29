import Mongoose from "mongoose";

const { Schema } = Mongoose;

const favouriteSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    place: {
      type: Schema.Types.ObjectId,
      ref: "Place",
      required: true,
    },
  },
  { timestamps: true },
);

favouriteSchema.index({ user: 1, place: 1 }, { unique: true });
favouriteSchema.index({ place: 1 });

export const Favourite = Mongoose.model("Favourite", favouriteSchema);
