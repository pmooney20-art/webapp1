import Boom from "@hapi/boom";
import { db } from "../models/db.js";
import { NoticeSpec } from "../models/joi-schemas.js";
import { getUserId } from "../models/place-permissions.js";
import { canManageNotice } from "../models/notice-permissions.js";

function currentUser(request) {
  return request.auth.isAuthenticated ? request.auth.credentials : null;
}

function formValues(payload) {
  return {
    title: typeof payload?.title === "string" ? payload.title : "",
    message: typeof payload?.message === "string" ? payload.message : "",
  };
}

async function renderNoticeboard(request, h, context = {}, status = 200) {
  const user = currentUser(request);
  const notices = await db.noticeStore.getAllNotices();

  return h
    .view("noticeboard", {
      title: "Community Noticeboard",
      canPost: Boolean(getUserId(user)),
      notices: notices.map((notice) => ({
        ...notice,
        canManage: canManageNotice(user, notice),
        dateLabel: new Date(notice.createdAt).toLocaleDateString("en-IE", {
          timeZone: "UTC",
        }),
      })),
      ...context,
    })
    .code(status);
}

function renderEdit(h, notice, values, errors = [], status = 200) {
  return h
    .view("edit-notice", {
      title: "Edit Notice",
      notice,
      values,
      errors,
    })
    .code(status);
}

export const noticeController = {
  index: {
    auth: { strategy: "session", mode: "try" },

    async handler(request, h) {
      return renderNoticeboard(request, h);
    },
  },

  create: {
    async handler(request, h) {
      const userId = getUserId(currentUser(request));

      if (!userId) {
        return Boom.unauthorized("Login required");
      }

      const validation = NoticeSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return renderNoticeboard(
          request,
          h,
          {
            errors: validation.error.details,
            values: formValues(request.payload),
          },
          400,
        );
      }

      await db.noticeStore.addNotice({
        author: userId,
        ...validation.value,
      });

      return h.redirect("/noticeboard");
    },
  },

  edit: {
    async handler(request, h) {
      const notice = await db.noticeStore.getNoticeById(request.params.id);

      if (!notice) {
        return Boom.notFound("Notice not found");
      }

      if (!canManageNotice(currentUser(request), notice)) {
        return Boom.forbidden("You cannot edit this notice");
      }

      return renderEdit(h, notice, notice);
    },
  },

  update: {
    async handler(request, h) {
      const notice = await db.noticeStore.getNoticeById(request.params.id);

      if (!notice) {
        return Boom.notFound("Notice not found");
      }

      if (!canManageNotice(currentUser(request), notice)) {
        return Boom.forbidden("You cannot edit this notice");
      }

      const validation = NoticeSpec.validate(request.payload, {
        abortEarly: false,
      });

      if (validation.error) {
        return renderEdit(
          h,
          notice,
          formValues(request.payload),
          validation.error.details,
          400,
        );
      }

      const updated = await db.noticeStore.updateNotice(
        notice.id,
        validation.value,
      );

      if (!updated) {
        return Boom.notFound("Notice not found");
      }

      return h.redirect("/noticeboard");
    },
  },

  remove: {
    async handler(request, h) {
      const notice = await db.noticeStore.getNoticeById(request.params.id);

      if (!notice) {
        return Boom.notFound("Notice not found");
      }

      if (!canManageNotice(currentUser(request), notice)) {
        return Boom.forbidden("You cannot delete this notice");
      }

      const deleted = await db.noticeStore.deleteNotice(notice.id);

      if (!deleted) {
        return Boom.notFound("Notice not found");
      }

      return h.redirect("/noticeboard");
    },
  },
};
