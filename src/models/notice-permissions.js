import { getUserId } from "./place-permissions.js";

export function canManageNotice(user, notice) {
  const userId = getUserId(user);

  return Boolean(
    userId &&
    notice &&
    (user.role === "admin" ||
      (notice.authorId != null && userId === String(notice.authorId))),
  );
}
