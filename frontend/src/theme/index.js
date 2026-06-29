import { extendTheme } from "@chakra-ui/react";

/**
 * Integrated Spice Operations System (ISOS) — Design System
 * ------------------------------------------------------------
 * Primary:    Spice Green     #75B841  (maps to "spice" colorScheme)
 * Secondary:  Turmeric Gold   #355FB0
 * Accent:     Cinnamon Brown  #6A9F38
 * Background: #F5F7FA (main) / #FFF8E7 (secondary)
 * Sidebar:    Dark Slate      #204491
 * Cards:      White           #FFFFFF
 */

// ── Color scales ────────────────────────────────────────────────────────────

// Spice Green — primary brand/action color. Every colorScheme="spice"
// component in the app automatically becomes this green.
// Spice Green — primary brand/action color (Matches Logo Turban)
const spiceGreen = {
  50: "#EDF5EA",
  100: "#CDE3C5",
  200: "#A9CF9F", // primary light
  300: "#83BA77",
  400: "#75B841",
  500: "#75B841", // primary
  600: "#579B52", // primary hover
  700: "#579B52",
  800: "#1C3615",
  900: "#091206",
};

// Badge Blue — secondary brand color (Matches Logo Badge Background)
const badgeBlue = {
  50: "#E8ECF5",
  100: "#BEC9E2",
  200: "#90A3CD",
  300: "#607CB6", // secondary light
  400: "#355FB0",
  500: "#1E293B", // secondary
  600: "#334155", // secondary hover
  700: "#112250",
  800: "#09132E",
  900: "#030610",
};

// Accent Blue — accent color
const accentBlue = {
  50: "#E3F2FD",
  100: "#BBDEFB",
  200: "#90CAF9", // accent light
  300: "#64B5F6",
  400: "#42A5F5",
  500: "#355FB0", // accent
  600: "#1E88E5",
  700: "#1976D2", // accent hover
  800: "#1565C0",
  900: "#0D47A1",
};

// Dark Slate — sidebar / dark-surface scale (matches Tailwind's slate ramp,
// anchored so 800 = the exact #204491 sidebar color).
const darkSlate = {
  50: "#F8FAFC",
  100: "#F8FAFC",
  200: "#D1D5DB",
  300: "#D1D5DB",
  400: "#6B7280",
  500: "#64748B",
  600: "#475569",
  700: "#334155",
  800: "#1E293B", // sidebar
  900: "#0F172A",
};

// ── Theme ────────────────────────────────────────────────────────────────────

const theme = extendTheme({
  config: {
    initialColorMode: "light",
    useSystemColorMode: false,
  },

  colors: {
    // "spice" → Spice Green (preserves all existing colorScheme="spice" usage)
    spice: spiceGreen,
    turmeric: badgeBlue,
    cinnamon: accentBlue,
    slate: darkSlate,

    // Semantic aliases
    brand: {
      primary: "#75B841",
      primaryHover: "#579B52",
      primaryLight: "#A9CF9F",
      secondary: "#1E293B",
      secondaryHover: "#334155",
      secondaryLight: "#607CB6",
      accent: "#355FB0",
      accentHover: "#1976D2",
      accentLight: "#90CAF9",
      background: "#F5F7FA",
      backgroundSecondary: "#F0F4F8",
      cards: "#FFFFFF",
      sidebar: "#1E293B",
    },

    // Text colors
    text: {
      primary: "#374151",
      secondary: "#6B7280",
      muted: "#6B7280",
      white: "#FFFFFF",
    },

    // KPI module colors (used on Dashboard stat cards)
    kpi: {
      products: "#75B841",
      rawMaterials: "#579B52",
      production: "#1E293B",
      revenue: "#355FB0",
      orders: "#334155",
      suppliers: "#355FB0",
      inventory: "#83BA77",
      analytics: "#112250",
    },

    // Spice accent palette (decorative / badge use)
    chili: { 300: "#D84315" },
    cardamom: { 300: "#7CB342" },

    // Dashboard status
    status: {
      success: "#22C55E",
      warning: "#F59E0B",
      danger: "#DC2626",
      info: "#06B6D4",
      critical: "#B91C1C",
      pending: "#8E44AD",
      scheduled: "#5C6BC0",
      processing: "#355FB0",
    },

    // Inventory module
    inventory: {
      inStock: "#16A34A",
      lowStock: "#F59E0B",
      outOfStock: "#DC2626",
      newMaterial: "#2563EB",
    },

    // Supplier module
    supplier: {
      best: "#16A34A",
      medium: "#F59E0B",
      poor: "#DC2626",
      smsSent: "#06B6D4",
    },

    // Production module
    productionStatus: {
      planned: "#6366F1",
      inProgress: "#F59E0B",
      completed: "#22C55E",
      delayed: "#DC2626",
    },

    // Prediction analytics chart colors
    prediction: {
      demand: "#75B841",
      supply: "#1E293B",
      actualSales: "#06B6D4",
      forecastLine: "#579B52",
    },

    // Typography (kept for any legacy references)
    typography: {
      heading: "#374151",
      subHeading: "#6B7280",
      body: "#6B7280",
      link: "#6A9F38",
      muted: "#6B7280",
    },
  },

  fonts: {
    heading: `"Outfit", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,
    body: `"Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,
  },

  styles: {
    global: {
      "html, body, #root": { height: "100%", scrollBehavior: "smooth" },
      body: {
        bg: "#F5F7FA",
        color: "#1E293B",
        transition: "background-color 0.3s ease",
        _dark: {
          bg: "#0F172A",
          color: "#D1D5DB",
        },
      },
      // Refined scrollbar — thin track, brand-tinted thumb
      "::-webkit-scrollbar": { width: "5px", height: "5px" },
      "::-webkit-scrollbar-track": { background: "transparent" },
      "::-webkit-scrollbar-thumb": {
        background: "rgba(0,0,0,0.14)",
        borderRadius: "100px",
      },
      "::-webkit-scrollbar-thumb:hover": { background: "rgba(0,0,0,0.26)" },
      ".chakra-ui-dark ::-webkit-scrollbar-thumb": {
        background: "rgba(255,255,255,0.1)",
      },
      ".chakra-ui-dark ::-webkit-scrollbar-thumb:hover": {
        background: "rgba(255,255,255,0.2)",
      },
      // Text selection — brand green tint
      "::selection": { background: "rgba(117,184,65,0.22)" },
      "*": { scrollbarWidth: "thin", scrollbarColor: "rgba(0,0,0,0.14) transparent" },
    },
  },

  components: {
    Button: {
      defaultProps: { colorScheme: "spice" },
      baseStyle: {
        fontWeight: "600",
        borderRadius: "8px",
        transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
      },
      variants: {
        gradient: {
          bgGradient: "linear(135deg, #75B841 0%, #579B52 100%)",
          color: "white",
          boxShadow: "0 4px 12px rgba(117, 184, 65, 0.2)",
          _hover: {
            bgGradient: "linear(135deg, #75B841 0%, #579B52 100%)",
            boxShadow: "0 6px 16px rgba(117, 184, 65, 0.3)",
            transform: "translateY(-1px)",
            _disabled: { bgGradient: "linear(135deg, #75B841 0%, #579B52 100%)", transform: "none", boxShadow: "none" },
          },
          _active: { transform: "translateY(0)", boxShadow: "0 2px 8px rgba(117, 184, 65, 0.2)" },
        },
        brand: {
          bg: "#1E293B",
          color: "white",
          boxShadow: "0 4px 12px rgba(32, 68, 145, 0.2)",
          _hover: { bg: "#355FB0", transform: "translateY(-1px)", boxShadow: "0 6px 16px rgba(32, 68, 145, 0.3)" },
          _active: { bg: "#334155", transform: "translateY(0)" },
        },
        accent: {
          bg: "#355FB0",
          color: "white",
          _hover: { bg: "#42A5F5", transform: "translateY(-1px)" },
          _active: { bg: "#1976D2", transform: "translateY(0)" },
        },
        dark: {
          bg: "#1E293B",
          color: "white",
          _hover: { bg: "#334155", transform: "translateY(-1px)" },
          _active: { bg: "#0F172A", transform: "translateY(0)" },
        },
      },
    },

    Table: {
      variants: {
        simple: {
          th: {
            bg: "#F8FAFC",
            color: "#475569",
            borderColor: "#D1D5DB",
            fontSize: "12px",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            fontWeight: "700",
            paddingY: "14px",
            _dark: {
              bg: "rgba(255,255,255,0.03)",
              color: "#6B7280",
              borderColor: "rgba(255,255,255,0.05)",
            },
          },
          td: {
            borderColor: "#F8FAFC",
            color: "#1E293B",
            paddingY: "16px",
            fontSize: "14px",
            _dark: {
              borderColor: "rgba(255,255,255,0.03)",
              color: "#D1D5DB",
            },
          },
          tr: {
            transition: "background-color 0.2s ease",
            _hover: {
              bg: "#F8FAFC",
              _dark: { bg: "rgba(255,255,255,0.02)" },
            },
          },
        },
      },
    },

    Input: {
      variants: {
        outline: {
          field: {
            borderColor: "#D1D5DB",
            bg: "white",
            _hover: { borderColor: "#D1D5DB" },
            _dark: { bg: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.1)" },
            _focus: {
              borderColor: "#75B841",
              boxShadow: "0 0 0 1px #75B841",
            },
            transition: "all 0.2s",
          },
        },
      },
    },

    Select: {
      variants: {
        outline: {
          field: {
            borderColor: "#D1D5DB",
            _focus: {
              borderColor: "#75B841",
              boxShadow: "0 0 0 1px #75B841",
            },
          },
        },
      },
    },

    Textarea: {
      variants: {
        outline: {
          borderColor: "#D1D5DB",
          _focus: {
            borderColor: "#75B841",
            boxShadow: "0 0 0 1px #75B841",
          },
        },
      },
    },

    Heading: {
      baseStyle: {
        color: "#0F172A",
        fontWeight: "700",
        letterSpacing: "-0.02em",
        _dark: { color: "#F8FAFC" },
      },
    },
  },
});

export default theme;
