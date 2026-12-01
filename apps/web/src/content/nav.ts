import { ROUTES } from "./routes.ts";

export const SITE_LINKS = ROUTES.map((route) => ({ label: route.label, href: route.path }));

const UNLISTED_PATHS = new Set(["/", "/vip"]);

export const NAV_LINKS = SITE_LINKS.filter((link) => !UNLISTED_PATHS.has(link.href));

export const NAVBAR_LINKS = SITE_LINKS.filter((link) => !UNLISTED_PATHS.has(link.href));
