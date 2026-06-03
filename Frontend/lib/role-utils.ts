export type UserRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "RECEPTIONIST"
  | "STAFF"
  | "BRANCH_MANAGER"
  | "WAREHOUSE_MANAGER"
  | "PURCHASE_MANAGER";

const KNOWN_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "RECEPTIONIST",
  "STAFF",
  "BRANCH_MANAGER",
  "WAREHOUSE_MANAGER",
  "PURCHASE_MANAGER",
];

export const normalizeUserRole = (role?: string | null): UserRole | null => {
  if (!role) {
    return null;
  }

  return KNOWN_ROLES.includes(role as UserRole) ? (role as UserRole) : null;
};

export const getDefaultDashboardTab = (role?: string | null): string => {
  const normalizedRole = normalizeUserRole(role);

  if (normalizedRole === "STAFF") {
    return "my-schedule";
  }

  return "dashboard";
};

export const isSalonAdmin = (role?: string | null): boolean => {
  const r = normalizeUserRole(role);
  return (
    r === "SUPER_ADMIN" ||
    r === "ADMIN" ||
    r === "RECEPTIONIST" ||
    r === "BRANCH_MANAGER"
  );
};
