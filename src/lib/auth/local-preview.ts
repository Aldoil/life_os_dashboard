/**
 * Local preview deliberately bypasses the login gate only for `next dev`.
 *
 * It cannot be enabled in production or test builds, even if the environment
 * variable is accidentally copied to a deployment. No live integrations may
 * run while this mode is active.
 */
export function isLocalPreviewMode(
  env: {
    NODE_ENV?: string;
    LIFE_OS_LOCAL_PREVIEW?: string;
  } = process.env,
): boolean {
  return env.NODE_ENV === "development" && env.LIFE_OS_LOCAL_PREVIEW === "true";
}
