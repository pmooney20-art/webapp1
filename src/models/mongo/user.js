import Mongoose from "mongoose";

const { Schema } = Mongoose;

const userSchema = new Schema({
  firstName: String,
  lastName: String,

  email: {
    type: String,
    unique: true,
  },

  password: {
    type: String,
    select: false,
  },

  passwordHash: {
    type: String,
    select: false,
  },

  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },
});

export const User = Mongoose.model("User", userSchema);
