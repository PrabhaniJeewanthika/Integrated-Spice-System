import {
  Box,
  Heading,
  Text,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Flex,
  Icon,
  Button,
  VStack,
  Badge,
} from "@chakra-ui/react";
import {
  FiPackage,
  FiTruck,
  FiPlus,
  FiTrendingUp,
  FiSend,
} from "react-icons/fi";
import { GiHerbsBundle, GiFactory } from "react-icons/gi";
import { useAuth } from "../context/AuthContext";

/**
 * Dashboard page (Chakra UI)
 * --------------------------
 * Landing page after sign-in. Shows a welcome header, a responsive grid of
 * summary stat cards, and quick actions.
 *
 * Sprint 1: numbers are placeholders ("—"). Later sprints fetch live data from
 * the Django REST API.
 */

const STATS = [
  { label: "Raw Materials", value: "—", hint: "Tracked items", icon: GiHerbsBundle },
  { label: "Active Production", value: "—", hint: "Batches in progress", icon: GiFactory },
  { label: "Finished Products", value: "—", hint: "In stock", icon: FiPackage },
  { label: "Suppliers", value: "—", hint: "Registered", icon: FiTruck },
];

const QUICK_LINKS = [
  { label: "Add Raw Material", icon: FiPlus, note: "Sprint 3" },
  { label: "Start Production Batch", icon: GiFactory, note: "Sprint 3" },
  { label: "Run Demand Prediction", icon: FiTrendingUp, note: "Sprint 4" },
  { label: "Notify Supplier (SMS)", icon: FiSend, note: "Sprint 4" },
];

export default function Dashboard() {
  const { user } = useAuth();

  return (
    <VStack align="stretch" spacing={8}>
      {/* Header */}
      <Box>
        <Heading size="lg">Welcome, {user.name} 👋</Heading>
        <Text color="gray.500">
          Here is an overview of Spice Paradise operations.
        </Text>
      </Box>

      {/* Stat cards */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={5}>
        {STATS.map((stat) => (
          <Flex
            key={stat.label}
            bg="white"
            borderWidth="1px"
            borderColor="gray.200"
            borderRadius="xl"
            boxShadow="sm"
            p={5}
            align="center"
            gap={4}
          >
            <Flex
              boxSize={12}
              align="center"
              justify="center"
              borderRadius="lg"
              bg="spice.50"
              color="spice.600"
              flexShrink={0}
            >
              <Icon as={stat.icon} boxSize={6} />
            </Flex>
            <Stat>
              <StatNumber fontSize="2xl">{stat.value}</StatNumber>
              <StatLabel color="gray.700">{stat.label}</StatLabel>
              <StatHelpText mb={0} color="gray.400">
                {stat.hint}
              </StatHelpText>
            </Stat>
          </Flex>
        ))}
      </SimpleGrid>

      {/* Quick actions */}
      <Box>
        <Heading size="md" mb={4}>
          Quick Actions
        </Heading>
        <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={5}>
          {QUICK_LINKS.map((link) => (
            <Button
              key={link.label}
              variant="outline"
              colorScheme="spice"
              h="auto"
              py={5}
              flexDirection="column"
              gap={2}
              whiteSpace="normal"
            >
              <Icon as={link.icon} boxSize={6} />
              <Text>{link.label}</Text>
              <Badge colorScheme="orange" variant="subtle">
                {link.note}
              </Badge>
            </Button>
          ))}
        </SimpleGrid>
      </Box>

      {/* Sprint note */}
      <Box
        bg="white"
        borderWidth="1px"
        borderColor="gray.200"
        borderRadius="xl"
        boxShadow="sm"
        p={6}
      >
        <Heading size="sm" mb={2}>
          🚧 Sprint 1 — UI/UX &amp; Frontend Setup
        </Heading>
        <Text color="gray.500">
          This dashboard shell, responsive sign-in, navigation, and role-based
          layout are complete. Live data and real features (inventory,
          production, predictions, suppliers, SMS, barcode, reports) arrive in
          Sprints 2–5 once the Django backend and PostgreSQL database are
          connected.
        </Text>
      </Box>
    </VStack>
  );
}
