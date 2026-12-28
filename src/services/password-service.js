import bcrypt from "bcryptjs";
import { timingSafeEqual } from "node:crypto";

const saltRounds = 12;

export function isHashablePassword(password) {
  return (
    typeof password === "string" &&
    password.length > 0 &&
    Buffer.byteLength(password, "utf8") <= 72
  );
}

export async function hashPassword(password) {
  if (!isHashablePassword(password)) {
    throw new Error("Password must contain 1 to 72 UTF-8 bytes");
  }

  return bcrypt.hash(password, saltRounds);
}

export async function verifyPassword(password, hash) {
  if (!isHashablePassword(password) || typeof hash !== "string") {
    return false;
  }

  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

export async function verifyStoredPassword(user, password) {
  if (!user || typeof password !== "string") {
    return false;
  }

  if (user.passwordHash != null) {
    return verifyPassword(password, user.passwordHash);
  }

  // Temporary compatibility for accounts not yet migrated.
  if (typeof user.password !== "string") {
    return false;
  }

  const supplied = Buffer.from(password, "utf8");
  const stored = Buffer.from(user.password, "utf8");

  return supplied.length === stored.length && timingSafeEqual(supplied, stored);
}
