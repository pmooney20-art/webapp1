import { assert } from "chai";

import {
  hashPassword,
  verifyPassword,
  verifyStoredPassword,
} from "../../src/services/password-service.js";

import { ChangePasswordSpec } from "../../src/models/joi-schemas.js";

suite("Password Security Tests", () => {
  const password = "test-password123";

  let hash;
  let secondHash;

  suiteSetup(async () => {
    hash = await hashPassword(password);
    secondHash = await hashPassword(password);
  });

  test("stores a hash rather than a plaintext password", () => {
    assert.notEqual(hash, password);
    assert.lengthOf(hash, 60);
  });

  test("uses a different random salt for each hash", () => {
    assert.notEqual(hash, secondHash);
  });

  test("accepts the correct password", async () => {
    assert.isTrue(await verifyPassword(password, hash));
    assert.isTrue(await verifyPassword(password, secondHash));
  });

  test("rejects an incorrect password", async () => {
    assert.isFalse(await verifyPassword("wrong-password", hash));
  });

  test("rejects a password over bcrypt's byte limit", async () => {
    assert.isFalse(await verifyPassword("é".repeat(37), hash));

    try {
      await hashPassword("é".repeat(37));

      assert.fail("Long password should have been rejected");
    } catch (error) {
      assert.include(error.message, "72");
    }
  });

  test("permits an existing plaintext account during migration", async () => {
    assert.isTrue(await verifyStoredPassword({ password }, password));

    assert.isFalse(await verifyStoredPassword({ password }, "wrong-password"));
  });

  test("never falls back to plaintext if a hash exists", async () => {
    assert.isFalse(
      await verifyStoredPassword(
        {
          password: "old-password",
          passwordHash: hash,
        },
        "old-password",
      ),
    );
  });

  test("rejects mismatched password confirmations", () => {
    const { error } = ChangePasswordSpec.validate({
      currentPassword: password,
      newPassword: "new-password123",
      confirmPassword: "wrong-confirmation",
    });

    assert.isDefined(error);
  });

  test("rejects reusing the current password", () => {
    const { error } = ChangePasswordSpec.validate({
      currentPassword: password,
      newPassword: password,
      confirmPassword: password,
    });

    assert.isDefined(error);
  });

  test("accepts a valid password change", () => {
    const { error } = ChangePasswordSpec.validate({
      currentPassword: password,
      newPassword: "new-password123",
      confirmPassword: "new-password123",
    });

    assert.isUndefined(error);
  });
});
