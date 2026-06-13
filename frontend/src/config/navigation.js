import {
  FiHome,
  FiPackage,
  FiTruck,
  FiTrendingUp,
  FiFileText,
  FiBarChart2,
  FiBell,
} from "react-icons/fi";
import { GiHerbsBundle, GiFactory } from "react-icons/gi";

/**
 * Navigation configuration
 * -------------------------
 * Central list of sidebar menu items. Each item declares which roles can see
 * it, so the sidebar renders the correct menu per user automatically.
 *
 * Roles: "Admin", "Production Staff", "Order Manager"
 *
 * NOTE: Most of these pages are placeholders in Sprint 1. They will be built
 * out across Sprints 3–5 (inventory, production, suppliers, predictions, etc.).
 */
export const NAV_ITEMS = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: FiHome,
    roles: ["Admin", "Production Staff", "Order Manager"],
  },
  {
    label: "Raw Materials",
    path: "/raw-materials",
    icon: GiHerbsBundle,
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Production",
    path: "/production",
    icon: GiFactory,
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Products",
    path: "/products",
    icon: FiPackage,
    roles: ["Admin", "Production Staff", "Order Manager"],
  },
  {
    label: "Suppliers",
    path: "/suppliers",
    icon: FiTruck,
    roles: ["Admin"],
  },
  {
    label: "Predictions",
    path: "/predictions",
    icon: FiTrendingUp,
    roles: ["Admin"],
  },
  {
    label: "Orders",
    path: "/orders",
    icon: FiFileText,
    roles: ["Admin", "Order Manager"],
  },
  {
    label: "Reports",
    path: "/reports",
    icon: FiBarChart2,
    roles: ["Admin"],
  },
  {
    label: "Notifications",
    path: "/notifications",
    icon: FiBell,
    roles: ["Admin", "Production Staff"],
  },
];

/** Return only the menu items visible to a given role. */
export function getNavForRole(role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
