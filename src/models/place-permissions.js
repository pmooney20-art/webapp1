export function getUserId(user) {
  const id = user?.id ?? user?._id;
  return id == null ? null : String(id);
}

export function ownsPlace(user, place) {
  const userId = getUserId(user);

  return Boolean(
    userId && place?.owner != null && String(place.owner) === userId,
  );
}

export function canManagePlace(user, place) {
  return Boolean(
    getUserId(user) &&
    place &&
    (user.role === "admin" || ownsPlace(user, place)),
  );
}

export function canViewPlace(user, place) {
  return Boolean(
    place && (place.isPublic === true || canManagePlace(user, place)),
  );
}

export function canSharePlace(place) {
  return place?.isPublic === true;
}
