import { Box, Flex, Text, useColorModeValue } from "@chakra-ui/react";

/**
 * SectionCard — consistent white card with title bar + action slot.
 * Used on every page as the main content container.
 *
 * Props:
 *   title       string  — section heading
 *   subtitle    string  — optional muted line below title
 *   action      node    — optional right-side element (button, badge, etc.)
 *   noPadding   bool    — omit inner padding (for tables that need edge-to-edge)
 *   children    node
 */
export default function SectionCard({
  title,
  subtitle,
  action,
  noPadding = false,
  children,
  ...rest
}) {
  const bg         = useColorModeValue("white", "#0D1A2D");
  const border     = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const titleColor = useColorModeValue("#0F172A", "#EEF4FF");
  const subColor   = useColorModeValue("#64748B", "#3D4F6B");
  const divider    = useColorModeValue("rgba(0,0,0,0.05)", "rgba(255,255,255,0.04)");

  const hasHeader = title || action;

  return (
    <Box
      bg={bg}
      borderRadius="14px"
      border="1px solid"
      borderColor={border}
      boxShadow={useColorModeValue(
        "0 4px 20px rgba(0,0,0,0.03)",
        "0 4px 20px rgba(0,0,0,0.2)"
      )}
      transition="transform 0.2s ease, box-shadow 0.2s ease"
      _hover={{
        transform: "translateY(-2px)",
        boxShadow: useColorModeValue(
          "0 8px 30px rgba(0,0,0,0.06)",
          "0 8px 30px rgba(0,0,0,0.3)"
        )
      }}
      overflow="hidden"
      {...rest}
    >
      {hasHeader && (
        <Flex
          align="center"
          justify="space-between"
          px={5}
          py={3.5}
          borderBottom="1px solid"
          borderColor={divider}
          flexShrink={0}
        >
          <Box minW={0}>
            {title && (
              <Text
                fontWeight="700"
                fontSize="14px"
                color={titleColor}
                letterSpacing="-0.2px"
                noOfLines={1}
              >
                {title}
              </Text>
            )}
            {subtitle && (
              <Text fontSize="11px" color={subColor} mt="1px" noOfLines={1}>
                {subtitle}
              </Text>
            )}
          </Box>
          {action && <Box flexShrink={0} ml={3}>{action}</Box>}
        </Flex>
      )}
      <Box p={noPadding ? 0 : 5}>{children}</Box>
    </Box>
  );
}
