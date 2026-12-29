import Mongoose from "mongoose";

const { Schema } = Mongoose;

const placeSchema = new Schema({
  owner: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },

  isPublic: {
    type: Boolean,
    default: false,
  },

  name: String,
  category: String,
  location: String,
  description: String,
  latitude: Number,
  longitude: Number,
  imageUrl: String,
  imagePublicId: String,
});

export const Place = Mongoose.model("Place", placeSchema);
