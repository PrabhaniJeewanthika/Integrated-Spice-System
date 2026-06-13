import { useEffect, useState } from "react";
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
  Spinner,
} from "@chakra-ui/react";
import {
  FiPackage,
  FiTruck,
  FiTrendingUp,
  FiSend,
} from "react-icons/fi";
import { GiHerbsBundle, GiFactory } from "react-icons/gi";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { rawMaterialsApi } from "../api/rawMaterials";
import { productsApi } from "../api/products";
import { productionApi } from "../api/production";

const QUICK_LINKS = [
  { label: "Add Raw Material", icon: GiHerbsBundle, path: "/raw-materials", note: "Sprint 3" },
  { label: "Start Production Batch", icon: GiFactory, path: "/production", note: "Sprint 3" },
  { label: "Run Demand Prediction", icon: FiTrendingUp, path: "/predictions", note: "Sprint 4" },
  { label: "Notify Supplier (SMS)", icon: FiSend, path: "/suppliers", note: "Sprint 4" },
];

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    materials: "—",
    activeBatches: "—",
    products: "—",
    lowStock: null,
  });
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [mRes, pRes, bRes] = await Promise.all([
          rawMaterialsApi.list(),
          productsApi.list(),
          productionApi.list(),
        ]);
        const active = bRes.data.filter(
          (b) => b.stage !== "COMPLETED" && b.stage !== "CANCELLED"
        ).length;
        const lowStock = mRes.data.filter((m) => m.is_low_stock).length;
        setStats({
          materials: mRes.data.length,
          activeBatches: active,
          products: pRes.data.length,
          lowStock,
        });
      } catch {
        // Leave stats as "—" if fetching fails
      } finally {
        setLoadingStats(false);
      }
    }
    fetchStats();
  }, []);

  const STATS = [
    {
      label: "Raw Materials",
      value: loadingStats ? <Spinner size="sm" /> : stats.materials,
      hint: stats.lowStock > 0 ? `${stats.lowStock} below reorder level` : "All stocked",
      icon: GiHerbsBundle,
      alert: stats.lowStock > 0,
      path: "/raw-materials",
    },
    {
      label: "Active Production",
      value: loadingStats ? <Spinner size="sm" /> : stats.activeBatches,
      hint: "Batches in progress",
      icon: GiFactory,
      path: "/production",
    },
    {
      label: "Finished Products",
      value: loadingStats ? <Spinner size="sm" /> : stats.products,
      hint: "Product lines",
      icon: FiPackage,
      path: "/products",
    },
    {
      label: "Suppliers",
      value: "—",
      hint: "Coming in Sprint 4",
      icon: FiTruck,
      path: "/suppliers",
    },
  ];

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
            borderColor={stat.alert ? "orange.300" : "gray.200"}
            borderRadius="xl"
            boxShadow="sm"
            p={5}
            align="center"
            gap={4}
            cursor={stat.path ? "pointer" : "default"}
            _hover={stat.path ? { boxShadow: "md", borderColor: "spice.300" } : {}}
            onClick={() => stat.path && navigate(stat.path)}
          >
            <Flex
              boxSize={12}
              align="center"
              justify="center"
              borderRadius="lg"
              bg={stat.alert ? "orange.50" : "spice.50"}
              color={stat.alert ? "orange.500" : "spice.600"}
              flexShrink={0}
            >
              <Icon as={stat.icon} boxSize={6} />
            </Flex>
            <Stat>
              <StatNumber fontSize="2xl">{stat.value}</StatNumber>
              <StatLabel color="gray.700">{stat.label}</StatLabel>
              <StatHelpText mb={0} color={stat.alert ? "orange.500" : "gray.400"}>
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
              onClick={() => navigate(link.path)}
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

      {/* Sprint status */}
      <Box
        bg="white"
        borderWidth="1px"
        borderColor="gray.200"
        borderRadius="xl"
        boxShadow="sm"
        p={6}
      >
        <Heading size="sm" mb={2}>
          Sprint 3 — Inventory &amp; Production Modules
        </Heading>
        <Text color="gray.500">
          Raw materials, finished products, recipe (BOM) management, and
          production batch tracking with auto stock deduction are now live.
          Supplier ranking, SMS notifications, and demand prediction arrive in
          Sprint 4.
        </Text>
      </Box>
    </VStack>
  );
}
