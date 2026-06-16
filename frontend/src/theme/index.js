import { extendTheme } from "@chakra-ui/react";

/**
 * Paradise Spices & Herbs — Enterprise Design System
 * ---------------------------------------------------
 * Primary:    Emerald Green  #2E7D32  (maps to "spice" colorScheme)
 * Secondary:  Spice Orange   #FF8F00
 * Accent:     Teal           #00897B
 * Background: Light Gray     #F5F7FA
 * Sidebar:    Dark Slate     #1E293B
 * Cards:      White          #FFFFFF
 */

// ── Color scales ────────────────────────────────────────────────────────────

// Emerald Green — primary brand/action color. Every colorScheme="spice"
// component in the app automatically becomes this green.
const emeraldGreen = {
  50: "#E8F5E9",
  100: "#C8E6C9",
  200: "#A5D6A7",
  300: "#81C784",
  400: "#66BB6A",
  500: "#2E7D32", // primary
  600: "#27692A",
  700: "#1B5E20", // dark variant (gradients)
  800: "#143F17",
  900: "#0D2A0F",
};

// Spice Orange — secondary brand color.
const spiceOrange = {
  50: "#FFF3E0",
  100: "#FFE0B2",
  200: "#FFCC80",
  300: "#FFB74D",
  400: "#FFA726",
  500: "#FF8F00", // secondary
  600: "#E67E00",
  700: "#CC6F00",
  800: "#A85900",
  900: "#7A4000",
};

// Teal — accent color.
const tealAccent = {
  50: "#E0F2F1",
  100: "#B2DFDB",
  200: "#80CBC4",
  300: "#4DB6AC",
  400: "#26A69A",
  500: "#00897B", // accent
  600: "#00796B",
  700: "#00695C",
  800: "#004D40",
  900: "#00332B",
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
    // "spice" → Emerald Green (preserves all existing colorScheme="spice" usage)
    spice: emeraldGreen,
    // Additional brand palettes
    ember: spiceOrange,
    tealAccent: tealAccent,
    slate: darkSlate,

    // Semantic aliases
    brand: {
      primary: "#2E7D32",
      secondary: "#FF8F00",
      accent: "#00897B",
      background: "#F5F7FA",
      sidebar: "#1E293B",
      cards: "#FFFFFF",
    },

    // KPI module colors (used on Dashboard stat cards)
    kpi: {
      products: "#2E7D32",
      rawMaterials: "#00A86B",
      production: "#5E35B1",
      revenue: "#00897B",
      orders: "#FF8F00",
      suppliers: "#8E44AD",
      inventory: "#26A69A",
      analytics: "#6A1B9A",
    },

    // Spice accent palette (decorative / badge use)
    turmeric: { 300: "#FFB74D", 400: "#FF8F00" },
    chili: { 300: "#D84315" },
    cinnamon: { 300: "#8D5A2B" },
    cardamom: { 300: "#7CB342" },

    // Alert / status
    status: {
      success: "#22C55E",
      warning: "#F59E0B",
      danger: "#EF4444",
      critical: "#B91C1C",
      info: "#00897B",
      pending: "#8E44AD",
      scheduled: "#5C6BC0",
      processing: "#FF8F00",
    },

    // Typography
    typography: {
      heading: "#1E293B",
      subHeading: "#475569",
      body: "#64748B",
      link: "#00897B",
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
        bg: "#F5F7FA",
        color: "#1E293B",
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
        // Spice Orange solid (secondary actions)
        brand: {
          bg: "#FF8F00",
          color: "white",
          _hover: { bg: "#E67E00" },
          _active: { bg: "#CC6F00" },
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
        color: "#1E293B",
        _dark: { color: "#F1F5F9" },
      },
    },
  },
});

export default theme;
