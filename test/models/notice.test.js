import { assert } from "chai";
import Hapi from "@hapi/hapi";
import Vision from "@hapi/vision";
import Cookie from "@hapi/cookie";
import Handlebars from "handlebars";
import Joi from "joi";
import { db } from "../../src/models/db.js";
import { NoticeSpec } from "../../src/models/joi-schemas.js";
import { Notice } from "../../src/models/mongo/notice.js";
import { webRoutes } from "../../src/web-routes.js";

suite("Noticeboard Tests", () => {
  const author = { id: "author", role: "user" };
  const visitor = { id: "visitor", role: "user" };
  const admin = { id: "admin", role: "admin" };

  let server;
  let originalStore;
  let notices;

  function inject(method, url, user, payload) {
    return server.inject({
      method,
      url,
      ...(user ? { auth: { strategy: "session", credentials: user } } : {}),
      ...(payload ? { payload } : {}),
    });
  }

  suiteSetup(async () => {
    originalStore = db.noticeStore;

    server = Hapi.server({ port: 0 });

    await server.register([Vision, Cookie]);

    server.auth.strategy("session", "cookie", {
      cookie: {
        name: "test-session",
        password: "temporary-test-secret-123456789012345",
        isSecure: false,
      },
      redirectTo: "/",
    });

    server.auth.default("session");
    server.validator(Joi);

    server.views({
      engines: { hbs: Handlebars },
      relativeTo: process.cwd(),
      path: "src/views",
      partialsPath: "src/views/partials",
      layout: false,
    });

    server.route(webRoutes);
    await server.initialize();
  });

  setup(() => {
    notices = [
      {
        id: "notice-1",
        authorId: author.id,
        authorName: "Test Author",
        title: "Trail Update",
        message: "The trail is open.",
        createdAt: new Date("2026-01-01T12:00:00Z"),
      },
    ];

    db.noticeStore = {
      getAllNotices: async () => [...notices],

      getNoticeById: async (id) =>
        notices.find((notice) => notice.id === id) ?? null,

      addNotice: async (notice) => {
        const saved = {
          id: "notice-2",
          authorId: notice.author,
          authorName: "Test Member",
          title: notice.title,
          message: notice.message,
          createdAt: new Date(),
        };

        notices.unshift(saved);

        return saved;
      },

      updateNotice: async (id, details) => {
        const notice = notices.find((item) => item.id === id);

        if (!notice) {
          return null;
        }

        Object.assign(notice, details);

        return notice;
      },

      deleteNotice: async (id) => {
        const before = notices.length;

        notices = notices.filter((notice) => notice.id !== id);

        return notices.length < before;
      },
    };
  });

  suiteTeardown(async () => {
    try {
      if (server) {
        await server.stop();
      }
    } finally {
      db.noticeStore = originalStore;
    }
  });

  test("normalises notice title and message", () => {
    const { error, value } = NoticeSpec.validate({
      title: "  Trail Update  ",
      message: "  Open today.\r\nBring water.  ",
    });

    assert.isUndefined(error);
    assert.equal(value.title, "Trail Update");
    assert.equal(value.message, "Open today.\nBring water.");
  });

  test("rejects HTML, excessive lengths and forged author fields", () => {
    assert.isDefined(
      NoticeSpec.validate({
        title: "Hi",
        message: "Test",
      }).error,
    );

    assert.isDefined(
      NoticeSpec.validate({
        title: "Valid title",
        message: "<script>Test</script>",
      }).error,
    );

    assert.isDefined(
      NoticeSpec.validate({
        title: "Valid title",
        message: "a".repeat(1001),
      }).error,
    );

    assert.isDefined(
      NoticeSpec.validate({
        title: "Valid title",
        message: "Valid message",
        author: "fake",
      }).error,
    );
  });

  test("Mongo schema requires an author and valid notice details", async () => {
    const notice = new Notice({
      author: "507f1f77bcf86cd799439011",
      title: "Trail Update",
      message: "The trail is open.",
    });

    await notice.validate();

    const invalid = new Notice({
      title: "Hi",
      message: "",
    });

    await invalid.validate().then(
      () => assert.fail("Expected validation to reject invalid notice"),
      (error) => {
        assert.property(error.errors, "author");
        assert.property(error.errors, "title");
        assert.property(error.errors, "message");
      },
    );
  });

  test("guests can read but cannot post, edit or delete", async () => {
    const board = await inject("GET", "/noticeboard");

    assert.equal(board.statusCode, 200);
    assert.include(board.payload, "Trail Update");
    assert.notInclude(board.payload, "Post Notice");

    assert.equal((await inject("POST", "/noticeboard")).statusCode, 302);

    assert.equal(
      (await inject("GET", "/noticeboard/notice-1/edit")).statusCode,
      302,
    );

    assert.equal(
      (await inject("POST", "/noticeboard/notice-1/delete")).statusCode,
      302,
    );
  });

  test("signed-in users can create notices under their own identity", async () => {
    const response = await inject("POST", "/noticeboard", visitor, {
      title: " New event ",
      message: " Meet at the park. ",
    });

    assert.equal(response.statusCode, 302);
    assert.equal(response.headers.location, "/noticeboard");
    assert.equal(notices.length, 2);
    assert.equal(notices[0].authorId, visitor.id);
    assert.equal(notices[0].title, "New event");

    const board = await inject("GET", "/noticeboard");

    assert.include(board.payload, "New event");
  });

  test("invalid and forged notices are rejected and escaped", async () => {
    const response = await inject("POST", "/noticeboard", visitor, {
      title: "New event",
      message: "<script>alert(1)</script>",
      author: author.id,
    });

    assert.equal(response.statusCode, 400);
    assert.equal(notices.length, 1);
    assert.notInclude(response.payload, "<script>alert(1)</script>");
    assert.include(response.payload, "&lt;script&gt;");
  });

  test("only the author or admin receives notice management controls", async () => {
    const authorBoard = await inject("GET", "/noticeboard", author);
    const visitorBoard = await inject("GET", "/noticeboard", visitor);
    const adminBoard = await inject("GET", "/noticeboard", admin);

    assert.include(authorBoard.payload, "Edit Notice");
    assert.include(authorBoard.payload, "Delete Notice");
    assert.notInclude(visitorBoard.payload, "Edit Notice");
    assert.notInclude(visitorBoard.payload, "Delete Notice");
    assert.include(adminBoard.payload, "Edit Notice");
  });

  test("edit form is protected", async () => {
    assert.equal(
      (await inject("GET", "/noticeboard/notice-1/edit", author)).statusCode,
      200,
    );

    assert.equal(
      (await inject("GET", "/noticeboard/notice-1/edit", admin)).statusCode,
      200,
    );

    assert.equal(
      (await inject("GET", "/noticeboard/notice-1/edit", visitor)).statusCode,
      403,
    );
  });

  test("author and admin can update notice content without changing ownership", async () => {
    const payload = {
      title: "Updated trail information",
      message: "The trail is now closed.",
    };

    const updated = await inject(
      "POST",
      "/noticeboard/notice-1/edit",
      author,
      payload,
    );

    assert.equal(updated.statusCode, 302);

    const moderated = await inject(
      "POST",
      "/noticeboard/notice-1/edit",
      admin,
      {
        ...payload,
        message: "Please check local information.",
      },
    );

    assert.equal(moderated.statusCode, 302);
    assert.equal(notices[0].authorId, author.id);
    assert.equal(notices[0].message, "Please check local information.");
  });

  test("invalid notice edits do not change the stored notice", async () => {
    const response = await inject(
      "POST",
      "/noticeboard/notice-1/edit",
      author,
      {
        title: "",
        message: "New message",
      },
    );

    assert.equal(response.statusCode, 400);
    assert.equal(notices[0].title, "Trail Update");
  });

  test("another user cannot modify or delete a notice", async () => {
    const response = await inject(
      "POST",
      "/noticeboard/notice-1/edit",
      visitor,
      {
        title: "Unauthorised edit",
        message: "New message",
      },
    );

    assert.equal(response.statusCode, 403);

    assert.equal(
      (await inject("POST", "/noticeboard/notice-1/delete", visitor))
        .statusCode,
      403,
    );

    assert.equal(notices.length, 1);
    assert.equal(notices[0].title, "Trail Update");
  });

  test("authors and admins can delete notices", async () => {
    assert.equal(
      (await inject("POST", "/noticeboard/notice-1/delete", author)).statusCode,
      302,
    );

    assert.equal(notices.length, 0);

    await inject("POST", "/noticeboard", visitor, {
      title: "New notice",
      message: "A new notice.",
    });

    assert.equal(
      (await inject("POST", "/noticeboard/notice-2/delete", admin)).statusCode,
      302,
    );

    assert.equal(notices.length, 0);
  });

  test("missing notice edit and delete requests return not found", async () => {
    assert.equal(
      (await inject("GET", "/noticeboard/missing/edit", author)).statusCode,
      404,
    );

    assert.equal(
      (await inject("POST", "/noticeboard/missing/delete", author)).statusCode,
      404,
    );
  });
});
