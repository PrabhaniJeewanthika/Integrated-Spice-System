import { Flex, HStack, Text, useColorModeValue } from "@chakra-ui/react";
import { motion } from "framer-motion";

/**
 * PageHeader — slim inline title row at the top of each feature page.
 * No card/box — just a title, optional description, and action slot.
 * The topbar already shows the module name; this shows the sub-context + actions.
 */
export default function PageHeader({ title, description, children }) {
  const titleColor = useColorModeValue("#0F172A", "#EEF4FF");
  const descColor  = useColorModeValue("#64748B", "#3D4F6B");

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      <Flex align="center" justify="space-between" mb={5} gap={3}>
      <Flex direction="column" minW={0}>
        <Text
          fontWeight="800"
          fontSize={{ base: "lg", md: "20px" }}
          color={titleColor}
          letterSpacing="-0.5px"
          lineHeight="1.2"
        >
          {title}
        </Text>
        {description && (
          <Text fontSize="13px" color={descColor} mt="2px" noOfLines={1}>
            {description}
          </Text>
        )}
      </Flex>
      {children && (
        <HStack spacing={2} flexShrink={0}>
          {children}
        </HStack>
      )}
      </Flex>
    </motion.div>
  );
}
