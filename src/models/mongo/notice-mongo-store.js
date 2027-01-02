import Mongoose from "mongoose";
import { Notice } from "./notice.js";

function normaliseNotice(notice) {
  if (!notice) {
    return null;
  }

  const { author } = notice;
  const authorId = author?._id ?? author;

  const authorName = author
    ? [author.firstName, author.lastName].filter(Boolean).join(" ")
    : "";

  return {
    id: String(notice._id),
    authorId: authorId == null ? null : String(authorId),
    authorName: authorName || "Former user",
    title: notice.title,
    message: notice.message,
    createdAt: notice.createdAt,
    updatedAt: notice.updatedAt,
  };
}

export const noticeMongoStore = {
  async init() {
    await Notice.createIndexes();
  },

  async getAllNotices() {
    const notices = await Notice.find()
      .sort({ createdAt: -1, _id: -1 })
      .populate("author", "firstName lastName")
      .lean();

    return notices.map(normaliseNotice);
  },

  async getNoticeById(id) {
    if (!Mongoose.isValidObjectId(id)) {
      return null;
    }

    const notice = await Notice.findById(id)
      .populate("author", "firstName lastName")
      .lean();

    return normaliseNotice(notice);
  },

  async addNotice(notice) {
    const saved = await Notice.create({
      author: notice.author,
      title: notice.title,
      message: notice.message,
    });

    return normaliseNotice(saved);
  },

  async updateNotice(id, details) {
    if (!Mongoose.isValidObjectId(id)) {
      return null;
    }

    const updated = await Notice.findByIdAndUpdate(
      id,
      {
        $set: {
          title: details.title,
          message: details.message,
        },
      },
      { new: true, runValidators: true },
    ).lean();

    return normaliseNotice(updated);
  },

  async deleteNotice(id) {
    if (!Mongoose.isValidObjectId(id)) {
      return false;
    }

    const result = await Notice.deleteOne({ _id: id });

    return result.deletedCount === 1;
  },
};
