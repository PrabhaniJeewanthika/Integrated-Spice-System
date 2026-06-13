import { extendTheme } from "@chakra-ui/react";

/**
 * Chakra UI custom theme — Spice Paradise
 * ---------------------------------------
 * Defines the brand color palette (warm spice tones), fonts, and a few
 * component style defaults so the whole app shares a consistent look.
 */
const theme = extendTheme({
  colors: {
    // "spice" = cinnamon brown primary brand color
    spice: {
      50: "#fbf1ea",
      100: "#f3d8c6",
      200: "#e8b89c",
      300: "#db9670",
      400: "#cf7748",
      500: "#b5571f", // primary-light
      600: "#8a3d12", // primary
      700: "#6b2e0c", // primary-dark
      800: "#4d2008",
      900: "#2f1304",
    },
    // "turmeric" = golden accent
    turmeric: {
      50: "#fdf6e8",
      100: "#f8e3b8",
      200: "#f4c878",
      300: "#e0a13c",
      400: "#c9871f",
      500: "#a96f16",
    },
  },

  fonts: {
    heading: `"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,
    body: `"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,
  },

  styles: {
    global: {
      "html, body, #root": {
        height: "100%",
      },
      body: {
        bg: "#f7f4ef",
        color: "gray.800",
      },
    },
  },

  components: {
    Button: {
      defaultProps: {
        colorScheme: "spice",
      },
    },
  },
});

export default theme;
