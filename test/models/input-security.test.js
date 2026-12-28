import { assert } from "chai";
import Handlebars from "handlebars";
import {
  PlaceSpec,
  ProfileSpec,
  UserSpec,
  UserCredentialsSpec,
} from "../../src/models/joi-schemas.js";

import { serializeForHtmlScript } from "../../src/services/view-security.js";
import { croaghPatrick } from "../fixtures.js";

const testUser = {
  firstName: "  Seán  ",
  lastName: " O'Connor ",
  email: " test@example.com ",
  password: " testpass123 ",
};

suite("Input and Output Security Tests", () => {
  test("trim place names and locations", () => {
    const { error, value } = PlaceSpec.validate({
      ...croaghPatrick,
      name: "  Croagh Patrick  ",
      location: "  County Mayo  ",
    });

    assert.isUndefined(error);
    assert.equal(value.name, "Croagh Patrick");
    assert.equal(value.location, "County Mayo");
  });

  test("normalise multiline descriptions", () => {
    const { error, value } = PlaceSpec.validate({
      ...croaghPatrick,
      description: "  Line one\r\nLine two  ",
    });

    assert.isUndefined(error);
    assert.equal(value.description, "Line one\nLine two");
  });

  test("reject HTML in names and descriptions", () => {
    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        name: "<b>Test</b>",
      }).error,
    );

    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        description: "<script>alert(1)</script>",
      }).error,
    );
  });

  test("reject control characters", () => {
    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        description: "Test\u0000Description",
      }).error,
    );
  });

  test("reject excessive description length", () => {
    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        description: "a".repeat(2001),
      }).error,
    );
  });

  test("reject invalid coordinates", () => {
    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        latitude: 100,
      }).error,
    );

    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        longitude: 200,
      }).error,
    );
  });

  test("accept blank coordinates and convert form visibility", () => {
    const { error, value } = PlaceSpec.validate({
      ...croaghPatrick,
      latitude: "",
      longitude: "",
      isPublic: "false",
    });

    assert.isUndefined(error);
    assert.isUndefined(value.latitude);
    assert.isUndefined(value.longitude);
    assert.isFalse(value.isPublic);
  });

  test("reject submitted owner IDs and invalid categories", () => {
    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        owner: "another-user",
      }).error,
    );

    assert.isDefined(
      PlaceSpec.validate({
        ...croaghPatrick,
        category: "Invalid Category",
      }).error,
    );
  });

  test("sanitise account details without changing passwords", () => {
    const { error, value } = UserSpec.validate(testUser);

    assert.isUndefined(error);
    assert.equal(value.firstName, "Seán");
    assert.equal(value.lastName, "O'Connor");
    assert.equal(value.email, "test@example.com");
    assert.equal(value.password, testUser.password);
  });

  test("validate new password length without breaking short legacy logins", () => {
    assert.isDefined(
      UserSpec.validate({
        ...testUser,
        password: "short",
      }).error,
    );

    assert.isDefined(
      UserSpec.validate({
        ...testUser,
        password: "é".repeat(37),
      }).error,
    );

    assert.isUndefined(
      UserCredentialsSpec.validate({
        email: "test@example.com",
        password: "short",
      }).error,
    );
  });

  test("reject submitted administrator roles", () => {
    assert.isDefined(
      UserSpec.validate({
        ...testUser,
        role: "admin",
      }).error,
    );
  });

  test("reject non-string credentials", () => {
    assert.isDefined(
      UserCredentialsSpec.validate({
        email: { $ne: null },
        password: "testpass123",
      }).error,
    );
  });

  test("normalise profile data and reject invalid fields", () => {
    const { error, value } = ProfileSpec.validate({
      firstName: "  Paul  ",
      lastName: "  Mooney  ",
    });

    assert.isUndefined(error);
    assert.equal(value.firstName, "Paul");
    assert.equal(value.lastName, "Mooney");

    assert.isDefined(
      ProfileSpec.validate({
        ...value,
        role: "admin",
      }).error,
    );
  });

  test("escape user-submitted text in Handlebars", () => {
    const template = Handlebars.compile("<p>{{description}}</p>");

    const output = template({
      description: "<script>alert(1)</script>",
    });

    assert.notInclude(output, "<script>");
    assert.include(output, "&lt;script&gt;");
  });

  test("safely encode embedded map JSON without losing data", () => {
    const places = [
      {
        name: "</script><script>alert(1)</script> &",
      },
    ];

    const encoded = serializeForHtmlScript(places);

    assert.notInclude(encoded, "<");
    assert.notInclude(encoded, ">");
    assert.notInclude(encoded, "&");

    assert.deepEqual(JSON.parse(encoded), places);
  });
});
