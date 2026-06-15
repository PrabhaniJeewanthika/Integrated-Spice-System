import { extendTheme } from "@chakra-ui/react";

/**
 * Paradise Spices & Herbs — Enterprise Design System
 * ---------------------------------------------------
 * Primary brand: Paradise Royal Blue  #002B6B
 * Primary action: Paradise Green      #4CAF1A  (maps to "spice" colorScheme)
 * Accent: Paradise Gold               #D4A53A
 */

// ── Color scales ────────────────────────────────────────────────────────────

// Paradise Green (replaces old cinnamon "spice" — every colorScheme="spice"
// button in the app automatically becomes the brand green).
const paradiseGreen = {
  50: "#f0fae6",
  100: "#d5f1b4",
  200: "#b8e880",
  300: "#99dc4c",
  400: "#7eca36",
  500: "#4CAF1A", // primary action
  600: "#3d8d14",
  700: "#0E7A2F", // dark green
  800: "#085a20",
  900: "#043b13",
};

// Paradise Royal Blue
const paradiseBlue = {
  50: "#e6edf8",
  100: "#c0d0ec",
  200: "#97b0de",
  300: "#6d8fcf",
  400: "#4571bf",
  500: "#1c57ae",
  600: "#0f419e",
  700: "#002B6B", // main brand blue
  800: "#001d4a",
  900: "#000e2b",
};

// Paradise Gold
const paradiseGold = {
  50: "#fdf6e3",
  100: "#f9e8b8",
  200: "#f4d67c",
  300: "#eec042",
  400: "#D4A53A", // main gold
  500: "#b88a24",
  600: "#9a6f14",
  700: "#7c560e",
  800: "#5d3d08",
  900: "#3e2604",
};

// ── Theme ────────────────────────────────────────────────────────────────────

const theme = extendTheme({
  config: {
    initialColorMode: "light",
    useSystemColorMode: false,
  },

  colors: {
    // "spice" → Paradise Green (preserves all existing colorScheme="spice" usage)
    spice: paradiseGreen,
    // Additional brand palettes
    paradise: paradiseBlue,
    gold: paradiseGold,

    // Semantic aliases used directly as hex values in components
    brand: {
      royalBlue: "#002B6B",
      hoverBlue: "#003B8E",
      green: "#4CAF1A",
      darkGreen: "#0E7A2F",
      gold: "#D4A53A",
      lightGray: "#F5F7FA",
    },

    // KPI module colors (used on Dashboard stat cards)
    kpi: {
      products: "#4CAF1A",
      rawMaterials: "#00A86B",
      production: "#3F51B5",
      revenue: "#00897B",
      orders: "#FB8C00",
      suppliers: "#8E44AD",
      inventory: "#0288D1",
      analytics: "#6A1B9A",
    },

    // Spice accent palette (decorative / badge use)
    turmeric: { 300: "#F4B400", 400: "#D4A017" },
    chili: { 300: "#D84315" },
    cinnamon: { 300: "#8D5A2B" },
    cardamom: { 300: "#7CB342" },

    // Alert / status
    status: {
      success: "#28A745",
      warning: "#F39C12",
      danger: "#E74C3C",
      critical: "#C62828",
      info: "#3498DB",
      pending: "#8E44AD",
      scheduled: "#5C6BC0",
      processing: "#FF9800",
    },

    // Typography
    typography: {
      heading: "#1E293B",
      subHeading: "#475569",
      body: "#64748B",
      link: "#2563EB",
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
        bg: "#EEF2F7",
        color: "#1E293B",
        _dark: {
          bg: "#070D1B",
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
      "::selection": { background: "rgba(76,175,26,0.22)" },
      "*": { scrollbarWidth: "thin", scrollbarColor: "rgba(0,0,0,0.14) transparent" },
    },
  },

  components: {
    Button: {
      defaultProps: { colorScheme: "spice" },
      variants: {
        // Primary gradient button: #0E7A2F → #4CAF1A
        gradient: {
          bgGradient: "linear(90deg, #0E7A2F, #4CAF1A)",
          color: "white",
          _hover: {
            bgGradient: "linear(90deg, #085a20, #3d8d14)",
            _disabled: { bgGradient: "linear(90deg, #0E7A2F, #4CAF1A)" },
          },
          _active: { bgGradient: "linear(90deg, #064018, #2d6b0e)" },
        },
        // Royal blue solid
        brand: {
          bg: "#002B6B",
          color: "white",
          _hover: { bg: "#003B8E" },
          _active: { bg: "#001d4a" },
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
            color: "#1E293B",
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
              borderColor: "#4CAF1A",
              boxShadow: "0 0 0 1px #4CAF1A",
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
              borderColor: "#4CAF1A",
              boxShadow: "0 0 0 1px #4CAF1A",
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
            borderColor: "#4CAF1A",
            boxShadow: "0 0 0 1px #4CAF1A",
          },
        },
      },
    },

    Heading: {
      baseStyle: {
        color: "#1E293B",
        _dark: { color: "#F1F5F9" },
      },
    },
  },
});

export default theme;
