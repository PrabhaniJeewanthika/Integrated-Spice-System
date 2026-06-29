import { Box, Heading, Text, Badge, VStack, Icon } from "@chakra-ui/react";
import { FiTool } from "react-icons/fi";

/**
 * Placeholder page
 * ----------------
 * A reusable "coming soon" page for modules that are scheduled for later
 * sprints. Keeps navigation working in Sprint 1 without empty/broken screens.
 *
 * Props:
 *   - title: the module name (e.g. "Raw Materials")
 *   - sprint: when it will be built (e.g. "Sprint 3")
 */
export default function Placeholder({ title, sprint }) {
  return (
    <VStack
      align="center"
      justify="center"
      textAlign="center"
      spacing={4}
      bg="white"
      borderWidth="1px"
      borderColor="gray.200"
      borderRadius="xl"
      boxShadow="sm"
      py={16}
      px={6}
    >
      <Icon as={FiTool} boxSize={12} color="spice.500" />
      <Box>
        <Heading size="lg">{title}</Heading>
        <Text color="gray.500" mt={2}>
          This module is part of the project plan and will be implemented soon.
        </Text>
      </Box>
      {sprint && (
        <Badge colorScheme="orange" fontSize="0.9em" px={3} py={1} borderRadius="md">
          Planned for {sprint}
        </Badge>
      )}
    </VStack>
  );
}
