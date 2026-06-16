import { extendTheme } from "@chakra-ui/react";

/**
 * Integrated Spice Operations System (ISOS) — Design System
 * ------------------------------------------------------------
 * Primary:    Spice Green     #2E7D32  (maps to "spice" colorScheme)
 * Secondary:  Turmeric Gold   #F4A300
 * Accent:     Cinnamon Brown  #8B4513
 * Background: #F8FAF5 (main) / #FFF8E7 (secondary)
 * Sidebar:    Dark Slate      #1E293B
 * Cards:      White           #FFFFFF
 */

// ── Color scales ────────────────────────────────────────────────────────────

// Spice Green — primary brand/action color. Every colorScheme="spice"
// component in the app automatically becomes this green.
const spiceGreen = {
  50: "#E8F5E9",
  100: "#C8E6C9",
  200: "#A5D6A7", // primary light
  300: "#81C784",
  400: "#66BB6A",
  500: "#2E7D32", // primary
  600: "#27692A",
  700: "#1B5E20", // primary hover
  800: "#143F17",
  900: "#0D2A0F",
};

// Turmeric Gold — secondary brand color.
const turmericGold = {
  50: "#FFF8E1",
  100: "#FFECB3",
  200: "#FFE082",
  300: "#FFD54F", // secondary light
  400: "#FFCA28",
  500: "#F4A300", // secondary
  600: "#D68910", // secondary hover
  700: "#B8730A",
  800: "#8F5A08",
  900: "#664006",
};

// Cinnamon Brown — accent color.
const cinnamonBrown = {
  50: "#F5EBE3",
  100: "#E8D2C0",
  200: "#D7B899", // accent light
  300: "#C49A6E",
  400: "#A66F3D",
  500: "#8B4513", // accent
  600: "#6E3710",
  700: "#5D4037", // accent hover
  800: "#4A2F18",
  900: "#341F10",
};

// Dark Slate — sidebar / dark-surface scale (matches Tailwind's slate ramp,
// anchored so 800 = the exact #1E293B sidebar color).
const darkSlate = {
  50: "#F8FAFC",
  100: "#F1F5F9",
  200: "#E2E8F0",
  300: "#CBD5E1",
  400: "#94A3B8",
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
    turmeric: turmericGold,
    cinnamon: cinnamonBrown,
    slate: darkSlate,

    // Semantic aliases
    brand: {
      primary: "#2E7D32",
      primaryHover: "#1B5E20",
      primaryLight: "#A5D6A7",
      secondary: "#F4A300",
      secondaryHover: "#D68910",
      secondaryLight: "#FFD54F",
      accent: "#8B4513",
      accentHover: "#5D4037",
      accentLight: "#D7B899",
      background: "#F8FAF5",
      backgroundSecondary: "#FFF8E7",
      cards: "#FFFFFF",
      sidebar: "#1E293B",
    },

    // Text colors
    text: {
      primary: "#263238",
      secondary: "#607D8B",
      muted: "#94A3B8",
      white: "#FFFFFF",
    },

    // KPI module colors (used on Dashboard stat cards)
    kpi: {
      products: "#2E7D32",
      rawMaterials: "#00A86B",
      production: "#5E35B1",
      revenue: "#8B4513",
      orders: "#F4A300",
      suppliers: "#8E44AD",
      inventory: "#2563EB",
      analytics: "#6A1B9A",
    },

    // Spice accent palette (decorative / badge use)
    chili: { 300: "#D84315" },
    cardamom: { 300: "#7CB342" },

    // Dashboard status
    status: {
      success: "#22C55E",
      warning: "#F59E0B",
      danger: "#EF4444",
      info: "#3B82F6",
      critical: "#B91C1C",
      pending: "#8E44AD",
      scheduled: "#5C6BC0",
      processing: "#F4A300",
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
      smsSent: "#3B82F6",
    },

    // Production module
    productionStatus: {
      planned: "#6366F1",
      inProgress: "#F59E0B",
      completed: "#22C55E",
      delayed: "#EF4444",
    },

    // Prediction analytics chart colors
    prediction: {
      demand: "#2E7D32",
      supply: "#F4A300",
      actualSales: "#3B82F6",
      forecastLine: "#8B4513",
    },

    // Typography (kept for any legacy references)
    typography: {
      heading: "#263238",
      subHeading: "#607D8B",
      body: "#607D8B",
      link: "#8B4513",
      muted: "#94A3B8",
    },
  },

  fonts: {
    heading: `"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,
    body: `"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,
  },

  styles: {
    global: {
      "html, body, #root": { height: "100%" },
      body: {
        bg: "#F8FAF5",
        color: "#263238",
        _dark: {
          bg: "#0F172A",
          color: "#D4E0F0",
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
      "::selection": { background: "rgba(46,125,50,0.22)" },
      "*": { scrollbarWidth: "thin", scrollbarColor: "rgba(0,0,0,0.14) transparent" },
    },
  },

  components: {
    Button: {
      defaultProps: { colorScheme: "spice" },
      variants: {
        // Primary gradient button: #1B5E20 → #2E7D32
        gradient: {
          bgGradient: "linear(90deg, #1B5E20, #2E7D32)",
          color: "white",
          _hover: {
            bgGradient: "linear(90deg, #143F17, #27692A)",
            _disabled: { bgGradient: "linear(90deg, #1B5E20, #2E7D32)" },
          },
          _active: { bgGradient: "linear(90deg, #0D2A0F, #1B5E20)" },
        },
        // Turmeric Gold solid (secondary actions)
        brand: {
          bg: "#F4A300",
          color: "white",
          _hover: { bg: "#D68910" },
          _active: { bg: "#B8730A" },
        },
        // Cinnamon Brown solid (accent actions)
        accent: {
          bg: "#8B4513",
          color: "white",
          _hover: { bg: "#5D4037" },
          _active: { bg: "#4A2F18" },
        },
        // Dark Slate solid (neutral/secondary actions)
        dark: {
          bg: "#1E293B",
          color: "white",
          _hover: { bg: "#334155" },
          _active: { bg: "#0F172A" },
        },
      },
    },

    Table: {
      variants: {
        simple: {
          th: {
            bg: "#F1F5F9",
            color: "#4A5568",
            borderColor: "#E8EEF5",
            fontSize: "xs",
            textTransform: "uppercase",
            letterSpacing: "wider",
            fontWeight: "700",
            _dark: {
              bg: "rgba(255,255,255,0.04)",
              color: "#4A6080",
              borderColor: "rgba(255,255,255,0.06)",
            },
          },
          td: {
            borderColor: "#EEF2F7",
            color: "#263238",
            _dark: {
              borderColor: "rgba(255,255,255,0.05)",
              color: "#C0D0E0",
            },
          },
          tr: {
            _hover: {
              bg: "rgba(0,0,0,0.02)",
              _dark: { bg: "rgba(255,255,255,0.03)" },
            },
          },
        },
      },
    },

    Input: {
      variants: {
        outline: {
          field: {
            borderColor: "#CBD5E1",
            _focus: {
              borderColor: "#2E7D32",
              boxShadow: "0 0 0 1px #2E7D32",
            },
          },
        },
      },
    },

    Select: {
      variants: {
        outline: {
          field: {
            borderColor: "#CBD5E1",
            _focus: {
              borderColor: "#2E7D32",
              boxShadow: "0 0 0 1px #2E7D32",
            },
          },
        },
      },
    },

    Textarea: {
      variants: {
        outline: {
          borderColor: "#CBD5E1",
          _focus: {
            borderColor: "#2E7D32",
            boxShadow: "0 0 0 1px #2E7D32",
          },
        },
      },
    },

    Heading: {
      baseStyle: {
        color: "#263238",
        _dark: { color: "#F1F5F9" },
      },
    },
  },
});

export default theme;
