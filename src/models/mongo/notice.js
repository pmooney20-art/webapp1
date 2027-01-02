import Mongoose from "mongoose";

const { Schema } = Mongoose;

const noticeSchema = new Schema(
  {
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      trim: true,
      required: true,
      minlength: 3,
      maxlength: 100,
    },
    message: {
      type: String,
      trim: true,
      required: true,
      minlength: 3,
      maxlength: 1000,
    },
  },
  { timestamps: true },
);

noticeSchema.index({ createdAt: -1 });
noticeSchema.index({ author: 1 });

export const Notice = Mongoose.model("Notice", noticeSchema);
