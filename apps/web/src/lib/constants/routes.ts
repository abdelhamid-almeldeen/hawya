export const ROUTES = {
  home: "/",
  login: "/login",
  dashboard: "/dashboard",
  brands: "/dashboard/brands",
  briefs: "/dashboard/briefs",
  projects: "/dashboard/projects",
  assets: "/dashboard/assets",
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];
