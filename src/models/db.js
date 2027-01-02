import { placeMemStore } from "./mem/place-mem-store.js";
import { userMemStore } from "./mem/user-mem-store.js";

import { placeJsonStore } from "./json/place-json-store.js";
import { userJsonStore } from "./json/user-json-store.js";

import { connectMongo } from "./mongo/connect.js";
import { placeMongoStore } from "./mongo/place-mongo-store.js";
import { userMongoStore } from "./mongo/user-mongo-store.js";
import { reviewMongoStore } from "./mongo/review-mongo-store.js";
import { favouriteMongoStore } from "./mongo/favourite-mongo-store.js";
import { noticeMongoStore } from "./mongo/notice-mongo-store.js";

export const db = {
  placeStore: null,
  userStore: null,
  reviewStore: null,
  favouriteStore: null,
  noticeStore: null,

  async init(storeType) {
    this.reviewStore = null;
    this.favouriteStore = null;
    this.noticeStore = null;

    switch (storeType) {
      case "json":
        this.placeStore = placeJsonStore;
        this.userStore = userJsonStore;
        break;

      case "mongo":
        this.placeStore = placeMongoStore;
        this.userStore = userMongoStore;
        this.reviewStore = reviewMongoStore;
        this.favouriteStore = favouriteMongoStore;
        this.noticeStore = noticeMongoStore;

        await connectMongo();
        await this.reviewStore.init();
        await this.favouriteStore.init();
        await this.noticeStore.init();
        break;

      default:
        this.placeStore = placeMemStore;
        this.userStore = userMemStore;
    }
  },
};
