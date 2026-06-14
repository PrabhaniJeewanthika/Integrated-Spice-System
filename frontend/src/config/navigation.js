import {
  FiHome,
  FiPackage,
  FiTruck,
  FiTrendingUp,
  FiFileText,
  FiBarChart2,
  FiBell,
  FiSettings,
  FiShoppingCart,
  FiTarget,
  FiZap,
  FiMessageSquare,
  FiInbox,
} from "react-icons/fi";
import { GiHerbsBundle, GiFactory } from "react-icons/gi";

/**
 * Each nav item belongs to a group which renders a section header in the sidebar.
 * group: null  → no header (top-level / standalone item)
 */
export const NAV_ITEMS = [
  // ── Core ──────────────────────────────────────────────────────────────────
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: FiHome,
    group: null,
    roles: ["Admin", "Production Staff", "Order Manager"],
  },

  // ── Operations ────────────────────────────────────────────────────────────
  {
    label: "Raw Materials",
    path: "/raw-materials",
    icon: GiHerbsBundle,
    group: "Operations",
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Production",
    path: "/production",
    icon: GiFactory,
    group: "Operations",
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Products",
    path: "/products",
    icon: FiPackage,
    group: "Operations",
    roles: ["Admin", "Production Staff", "Order Manager"],
  },

  {
    label: "Barcodes",
    path: "/barcodes",
    icon: FiZap,
    group: "Operations",
    roles: ["Admin", "Production Staff"],
  },

  // ── Commerce ──────────────────────────────────────────────────────────────
  {
    label: "Suppliers",
    path: "/suppliers",
    icon: FiTruck,
    group: "Commerce",
    roles: ["Admin"],
  },
  {
    label: "Orders",
    path: "/orders",
    icon: FiFileText,
    group: "Commerce",
    roles: ["Admin", "Order Manager"],
  },
  {
    label: "Purchases",
    path: "/purchases",
    icon: FiShoppingCart,
    group: "Commerce",
    roles: ["Admin"],
  },

  // ── Intelligence ──────────────────────────────────────────────────────────
  {
    label: "Predictions",
    path: "/predictions",
    icon: FiTrendingUp,
    group: "Intelligence",
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Supply Plan",
    path: "/supply",
    icon: FiTarget,
    group: "Intelligence",
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Reports",
    path: "/reports",
    icon: FiBarChart2,
    group: "Intelligence",
    roles: ["Admin"],
  },

  // ── System ────────────────────────────────────────────────────────────────
  {
    label: "Notification Center",
    path: "/notification-center",
    icon: FiInbox,
    group: "System",
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Notifications",
    path: "/notifications",
    icon: FiBell,
    group: "System",
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "SMS",
    path: "/sms",
    icon: FiMessageSquare,
    group: "System",
    roles: ["Admin", "Production Staff"],
  },
  {
    label: "Settings",
    path: "/settings",
    icon: FiSettings,
    group: "System",
    roles: ["Admin", "Production Staff", "Order Manager"],
  },
];

/** Return only the menu items visible to a given role. */
export function getNavForRole(role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
