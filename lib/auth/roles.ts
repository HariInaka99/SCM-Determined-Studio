import "server-only";

export {
  getHomeForRoles,
  getNavItemsForRoles,
  hasAllowedRole,
  isSafeInternalRedirect,
  parseAppRole,
  ROLE_HOME,
  ROLE_LABELS,
  ROLE_NAV_ITEMS,
  type AppRole,
  type NavItem,
} from "@/lib/auth/role-config";

export {
  ForbiddenError,
  getSessionUser,
  requirePageRole,
  requireRole,
  type SessionUser,
} from "@/lib/auth/session";
