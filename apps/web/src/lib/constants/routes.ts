export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  dashboard: "/dashboard",
  brands: "/dashboard/brands",
  briefs: "/dashboard/briefs",
  projects: "/dashboard/projects",
  assets: "/dashboard/assets",
  providers: "/dashboard/providers",
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];
