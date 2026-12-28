export function getUserId(user) {
  const id = user?.id ?? user?._id;
  return id == null ? null : String(id);
}

export function canManagePlace(user, place) {
  const userId = getUserId(user);

  if (!userId || !place) {
    return false;
  }

  return (
    user.role === "admin" ||
    (place.owner != null && String(place.owner) === userId)
  );
}
