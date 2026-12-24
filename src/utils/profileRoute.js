// Keep the public route match identical to the existing /u/username behavior.
export function getPublicProfileUsername(pathname) {
  if (!pathname.startsWith('/u/')) return null;
  return pathname.split('/u/')[1]?.trim() || null;
}
