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
    /** Set only by Playwright webServer — never on Vercel/production deploy. */
    LIFE_OS_E2E_PREVIEW?: string;
  } = process.env,
): boolean {
  if (env.LIFE_OS_LOCAL_PREVIEW !== "true") {
    return false;
  }
  if (env.NODE_ENV === "development") {
    return true;
  }
  return env.NODE_ENV === "production" && env.LIFE_OS_E2E_PREVIEW === "true";
}
