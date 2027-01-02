import Mongoose from "mongoose";
import { User } from "./user.js";
import { Review } from "./review.js";
import { Favourite } from "./favourite.js";
import { Notice } from "./notice.js";
import {
  hashPassword,
  verifyStoredPassword,
} from "../../services/password-service.js";

function normaliseUser(user) {
  if (!user) {
    return null;
  }

  return {
    _id: user._id,
    id: user._id.toString(),
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role ?? "user",
  };
}

export const userMongoStore = {
  async getAllUsers() {
    const users = await User.find().lean();

    return users.map(normaliseUser);
  },

  async getUserById(id) {
    if (!Mongoose.isValidObjectId(id)) {
      return null;
    }

    return normaliseUser(await User.findById(id).lean());
  },

  async getUserByEmail(email) {
    return normaliseUser(await User.findOne({ email }).lean());
  },

  async addUser(user) {
    const passwordHash = await hashPassword(user.password);

    const newUser = new User({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role ?? "user",
      passwordHash,
    });

    const savedUser = await newUser.save();

    return normaliseUser(savedUser);
  },

  async authenticate(email, password) {
    const user = await User.findOne({ email })
      .select("+password +passwordHash")
      .lean();

    if (!(await verifyStoredPassword(user, password))) {
      return null;
    }

    return normaliseUser(user);
  },

  async changePassword(id, currentPassword, newPassword) {
    if (!Mongoose.isValidObjectId(id)) {
      return false;
    }

    const user = await User.findById(id)
      .select("+password +passwordHash")
      .lean();

    if (!(await verifyStoredPassword(user, currentPassword))) {
      return false;
    }

    const passwordHash = await hashPassword(newPassword);

    const filter =
      user.passwordHash != null
        ? { _id: user._id, passwordHash: user.passwordHash }
        : { _id: user._id, passwordHash: null, password: user.password };

    const result = await User.updateOne(
      filter,
      {
        $set: { passwordHash },
        $unset: { password: 1 },
      },
      { runValidators: true },
    );

    return result.modifiedCount === 1;
  },

  async deleteUserById(id) {
    if (Mongoose.isValidObjectId(id)) {
      await User.deleteOne({ _id: id });
      await Review.deleteMany({ author: id });
      await Favourite.deleteMany({ user: id });
      await Notice.deleteMany({ author: id });
    }
  },

  async updateUser(id, updatedUser) {
    const user = await User.findByIdAndUpdate(
      id,
      {
        $set: {
          firstName: updatedUser.firstName,
          lastName: updatedUser.lastName,
        },
      },
      { new: true, runValidators: true },
    ).lean();

    return normaliseUser(user);
  },
};
