/** Whether this build loads the analytics scripts (ANALYTICS=1; see vite.config.ts). */
declare const __ANALYTICS__: boolean;
/** The progress file endpoint in a launcher build. */
declare const __PROGRESS_URL__: string;

/** A YAML file, read as data when the site is built (see vite.config.ts). */
declare module "*.yaml" {
  const data: unknown;
  export default data;
}
