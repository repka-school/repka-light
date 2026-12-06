/** A page of the site besides the index: its address without the leading slash, its name, its description and, for a course or a lesson, the picture of its shared link. */
export type RoutePage = { route: string; name?: string; description: string; noindex?: boolean; picture?: { file: string; alt: string } };
/** The pages of a built site besides the index. */
export function pagesOf(contentDir: string, leaderboard?: boolean): RoutePage[];
/** The addresses of a built site, without the leading slash. */
export function routesOf(contentDir: string): string[];
/** The built page with the head of one address in place of the head it had. */
export function withHead(page: string, head: RoutePage, site?: string): string;
/**
 * Writes the page of every address of the site in `outDir`, each with its own head, and 404.html.
 * With `site`, the address the site is published at, also sitemap.xml and, at the root of a host, robots.txt.
 * Returns the addresses besides the index.
 */
export function writeRoutePages(outDir: string, options?: { site?: string; leaderboard?: boolean }): string[];
