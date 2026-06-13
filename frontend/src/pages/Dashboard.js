import { useEffect, useState } from "react";
import {
  Box, Heading, Text, SimpleGrid, Stat, StatLabel, StatNumber,
  StatHelpText, Flex, Icon, Button, VStack, Badge, Spinner,
} from "@chakra-ui/react";
import { FiPackage, FiTruck, FiTrendingUp, FiFileText } from "react-icons/fi";
import { GiHerbsBundle, GiFactory } from "react-icons/gi";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { rawMaterialsApi } from "../api/rawMaterials";
import { productsApi } from "../api/products";
import { productionApi } from "../api/production";
import { suppliersApi } from "../api/suppliers";
import { ordersApi } from "../api/orders";

const QUICK_LINKS = [
  { label: "Run Demand Prediction", icon: FiTrendingUp, path: "/predictions", note: "Sprint 4 ✓" },
  { label: "Add Supplier", icon: FiTruck, path: "/suppliers", note: "Sprint 4 ✓" },
  { label: "New Order", icon: FiFileText, path: "/orders", note: "Sprint 4 ✓" },
  { label: "Start Production Batch", icon: GiFactory, path: "/production", note: "Sprint 3 ✓" },
];

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState({
    materials: "—", activeBatches: "—", products: "—",
    suppliers: "—", pendingOrders: "—", lowStock: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [mRes, pRes, bRes, sRes, oRes] = await Promise.all([
          rawMaterialsApi.list(),
          productsApi.list(),
          productionApi.list(),
          suppliersApi.list(),
          ordersApi.list(),
        ]);
        const lowStock = mRes.data.filter((m) => m.is_low_stock).length;
        const activeBatches = bRes.data.filter(
          (b) => b.stage !== "COMPLETED" && b.stage !== "CANCELLED"
        ).length;
        const pendingOrders = oRes.data.filter(
          (o) => o.status === "PENDING" || o.status === "CONFIRMED"
        ).length;
        setStats({
          materials: mRes.data.length,
          activeBatches,
          products: pRes.data.length,
          suppliers: sRes.data.filter((s) => s.is_active).length,
          pendingOrders,
          lowStock,
        });
      } catch {
        // leave as "—" on error
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  const STATS = [
    {
      label: "Raw Materials",
      value: loading ? <Spinner size="sm" /> : stats.materials,
      hint: stats.lowStock > 0 ? `${stats.lowStock} below reorder level` : "All stocked",
      icon: GiHerbsBundle,
      kpiColor: "#00A86B",
      alert: stats.lowStock > 0,
      path: "/raw-materials",
    },
    {
      label: "Active Production",
      value: loading ? <Spinner size="sm" /> : stats.activeBatches,
      hint: "Batches in progress",
      icon: GiFactory,
      kpiColor: "#3F51B5",
      path: "/production",
    },
    {
      label: "Finished Products",
      value: loading ? <Spinner size="sm" /> : stats.products,
      hint: "Product lines",
      icon: FiPackage,
      kpiColor: "#4CAF1A",
      path: "/products",
    },
    {
      label: "Suppliers",
      value: loading ? <Spinner size="sm" /> : stats.suppliers,
      hint: "Active suppliers",
      icon: FiTruck,
      kpiColor: "#8E44AD",
      path: "/suppliers",
    },
    {
      label: "Open Orders",
      value: loading ? <Spinner size="sm" /> : stats.pendingOrders,
      hint: "Pending / Confirmed",
      icon: FiFileText,
      kpiColor: "#FB8C00",
      path: "/orders",
    },
    {
      label: "Demand Prediction",
      value: "AI",
      hint: "EWMA + Seasonal model",
      icon: FiTrendingUp,
      kpiColor: "#6A1B9A",
      path: "/predictions",
    },
  ];

  return (
    <VStack align="stretch" spacing={8}>
      <Box>
        <Heading size="lg" color="#1E293B">Welcome, {user.name} 👋</Heading>
        <Text color="#64748B">Paradise Spices & Herbs — Integrated Operations Overview</Text>
      </Box>

      {/* Stat cards with per-module KPI colors */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 3 }} spacing={5}>
        {STATS.map((stat) => (
          <Flex
            key={stat.label}
            bg="white"
            borderWidth="1px"
            borderColor={stat.alert ? "orange.200" : "#E2E8F0"}
            borderRadius="xl"
            boxShadow="sm"
            p={5}
            align="center"
            gap={4}
            cursor="pointer"
            transition="all 0.15s"
            _hover={{
              boxShadow: "md",
              transform: "translateY(-1px)",
              borderColor: stat.kpiColor,
            }}
            onClick={() => navigate(stat.path)}
          >
            {/* KPI color icon container */}
            <Flex
              boxSize={12}
              align="center"
              justify="center"
              borderRadius="lg"
              bg={stat.kpiColor + "18"}
              color={stat.kpiColor}
              flexShrink={0}
            >
              <Icon as={stat.icon} boxSize={6} />
            </Flex>
            <Stat>
              <StatNumber fontSize="2xl" color="#1E293B">{stat.value}</StatNumber>
              <StatLabel color="#475569" fontWeight="600">{stat.label}</StatLabel>
              <StatHelpText mb={0} color={stat.alert ? "orange.500" : "#94A3B8"}>
                {stat.hint}
              </StatHelpText>
            </Stat>
          </Flex>
        ))}
      </SimpleGrid>

      {/* Quick actions */}
      <Box>
        <Heading size="md" mb={4} color="#1E293B">Quick Actions</Heading>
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
              borderColor="#4CAF1A"
              color="#0E7A2F"
              _hover={{ bg: "#f0fae6", borderColor: "#0E7A2F" }}
              onClick={() => navigate(link.path)}
            >
              <Icon as={link.icon} boxSize={6} />
              <Text>{link.label}</Text>
              <Badge colorScheme="green" variant="subtle">{link.note}</Badge>
            </Button>
          ))}
        </SimpleGrid>
      </Box>

      {/* Sprint status */}
      <Box
        bg="white"
        borderWidth="1px"
        borderColor="#E2E8F0"
        borderRadius="xl"
        boxShadow="sm"
        p={6}
        borderLeftWidth="4px"
        borderLeftColor="#4CAF1A"
      >
        <Heading size="sm" mb={2} color="#1E293B">Sprint 4 — Suppliers, Orders &amp; AI Predictions ✅</Heading>
        <Text color="#64748B">
          Supplier profiles with reliability scores and per-material pricing, a weighted
          4-factor supplier ranking algorithm, 12-month order history, EWMA+seasonal demand
          forecasting, automatic supply-need calculation from BOM, and SMS notification to the
          top-ranked supplier — all live. Barcode scanning, reports and dashboards arrive in
          Sprint 5.
        </Text>
      </Box>
    </VStack>
  );
}
