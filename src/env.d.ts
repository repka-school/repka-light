/** Whether this build loads the analytics scripts (ANALYTICS=1; see vite.config.ts). */
declare const __ANALYTICS__: boolean;
/** The progress file endpoint in a launcher build. */
declare const __PROGRESS_URL__: string;
/** Starting level for an isolated local preview profile, or zero in ordinary runs. */
declare const __PREVIEW_LEVEL__: number;

/** A YAML file, read as data when the site is built (see vite.config.ts). */
declare module "*.yaml" {
  const data: unknown;
  export default data;
}

declare const __LEADERBOARD_API__: string;
declare const __LEADERBOARD_ORIGIN__: string;
