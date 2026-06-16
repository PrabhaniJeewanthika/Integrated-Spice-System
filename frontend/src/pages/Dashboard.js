import { useEffect, useState, useMemo } from "react";
import {
  Box, Text, SimpleGrid, Flex, Icon, Button, VStack, HStack,
  Badge, Spinner, useColorModeValue, Progress,
} from "@chakra-ui/react";
import {
  FiPackage, FiTruck, FiTrendingUp, FiArrowUp, FiArrowDown,
  FiAlertTriangle, FiCheckCircle, FiActivity, FiDollarSign, FiShoppingCart,
  FiBarChart2, FiPlus, FiList, FiTarget,
} from "react-icons/fi";
import { GiHerbsBundle, GiFactory } from "react-icons/gi";
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid, Cell, Legend,
} from "recharts";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { rawMaterialsApi } from "../api/rawMaterials";
import { productsApi } from "../api/products";
import { productionApi } from "../api/production";
import { suppliersApi } from "../api/suppliers";
import { ordersApi } from "../api/orders";
import { predictionsApi } from "../api/predictions";

// ── Helpers ───────────────────────────────────────────────────────────────────
function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

function formatLKR(val) {
  if (!val && val !== 0) return "—";
  if (val >= 1_000_000) return `LKR ${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `LKR ${(val / 1_000).toFixed(0)}K`;
  return `LKR ${Math.round(val).toLocaleString()}`;
}

function revenueByMonth(orders) {
  const map = {};
  orders.forEach((o) => {
    if (!o.order_date || !o.total_amount) return;
    const d = new Date(o.order_date);
    const key = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    map[key] = (map[key] || 0) + parseFloat(o.total_amount || 0);
  });
  const result = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    result.push({ month: key, revenue: Math.round(map[key] || 0) });
  }
  return result;
}

function ordersByStatus(orders) {
  const LABELS = {
    PENDING: "Pending", CONFIRMED: "Confirmed", PROCESSING: "Processing",
    SHIPPED: "Shipped", DELIVERED: "Delivered", CANCELLED: "Cancelled",
  };
  const counts = {};
  orders.forEach((o) => {
    const label = LABELS[o.status] || o.status;
    counts[label] = (counts[label] || 0) + 1;
  });
  return Object.entries(counts)
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

function batchesByMonth(batches) {
  const now = new Date();
  const result = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    const started = batches.filter((b) => {
      if (!b.started_at) return false;
      const bd = new Date(b.started_at);
      return bd.getMonth() === d.getMonth() && bd.getFullYear() === d.getFullYear();
    }).length;
    const completed = batches.filter((b) => {
      if (!b.completed_at) return false;
      const bd = new Date(b.completed_at);
      return bd.getMonth() === d.getMonth() && bd.getFullYear() === d.getFullYear();
    }).length;
    result.push({ month: key, started, completed });
  }
  return result;
}

function inventoryLevels(materials) {
  return materials
    .filter((m) => parseFloat(m.reorder_level) > 0 || parseFloat(m.current_stock) > 0)
    .sort((a, b) => parseFloat(a.current_stock) - parseFloat(b.current_stock))
    .slice(0, 8)
    .map((m) => ({
      name: m.name.length > 13 ? m.name.slice(0, 13) + "…" : m.name,
      stock: Math.round(parseFloat(m.current_stock) * 10) / 10,
      reorder: Math.round(parseFloat(m.reorder_level) * 10) / 10,
    }));
}

function supplierScores(suppliers) {
  return suppliers
    .filter((s) => s.is_active)
    .sort((a, b) => parseFloat(b.reliability_score) - parseFloat(a.reliability_score))
    .slice(0, 8)
    .map((s) => ({
      name: s.name.length > 13 ? s.name.slice(0, 13) + "…" : s.name,
      score: parseFloat(s.reliability_score) || 0,
    }));
}

function demandForecastData(predictions) {
  const map = {};
  predictions.forEach((p) => {
    const key = p.month_label;
    if (!map[key]) {
      map[key] = { month: key, demand: 0, year: p.year, monthNum: p.month };
    }
    map[key].demand += parseFloat(p.predicted_qty) || 0;
  });
  return Object.values(map)
    .sort((a, b) => a.year !== b.year ? a.year - b.year : a.monthNum - b.monthNum)
    .slice(0, 6)
    .map((d) => ({ month: d.month, demand: Math.round(d.demand) }));
}

function supplyForecastData(predictions) {
  const map = {};
  predictions.forEach((p) => {
    (p.supply_items || []).forEach((s) => {
      const rawName = s.material_name || "Unknown";
      const name = rawName.length > 13 ? rawName.slice(0, 13) + "…" : rawName;
      if (!map[name]) map[name] = { name, required: 0, shortfall: 0 };
      map[name].required += parseFloat(s.required_qty) || 0;
      map[name].shortfall += parseFloat(s.shortfall) || 0;
    });
  });
  return Object.values(map)
    .sort((a, b) => b.shortfall - a.shortfall)
    .slice(0, 8)
    .map((d) => ({
      name: d.name,
      available: Math.round((d.required - d.shortfall) * 10) / 10,
      shortfall: Math.round(d.shortfall * 10) / 10,
    }));
}

function productRevenueData(orders) {
  const map = {};
  orders.forEach((o) => {
    const rawName = o.product_name || "Unknown";
    const name = rawName.length > 13 ? rawName.slice(0, 13) + "…" : rawName;
    if (!map[name]) map[name] = { name, revenue: 0, orders: 0 };
    map[name].revenue += parseFloat(o.total_amount) || 0;
    map[name].orders += 1;
  });
  return Object.values(map)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8)
    .map((d) => ({ name: d.name, revenue: Math.round(d.revenue), orders: d.orders }));
}

const CHART_COLORS = ["#2E7D32", "#1E293B", "#F4A300", "#EF4444", "#3F51B5", "#00BCD4", "#8E44AD", "#FB8C00"];

// ── Shared components ─────────────────────────────────────────────────────────

function StatCard({ label, value, hint, icon, color, loading, onClick, alert, trend }) {
  const cardBg      = useColorModeValue("white", "#0D1A2D");
  const borderCol   = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const textColor   = useColorModeValue("#0F172A", "#EEF4FF");
  const hintColor   = useColorModeValue("#94A3B8", "#3D4F6B");
  const shadowBase  = useColorModeValue("0 1px 12px rgba(0,0,0,0.05)", "0 2px 20px rgba(0,0,0,0.2)");
  const shadowHover = useColorModeValue("0 6px 24px rgba(0,0,0,0.1)", "0 8px 32px rgba(0,0,0,0.35)");

  return (
    <Flex
      bg={cardBg}
      borderRadius="14px"
      border="1px solid"
      borderColor={alert ? "rgba(251,146,60,0.4)" : borderCol}
      borderLeftWidth="3px"
      borderLeftColor={alert ? "#FB8C00" : color}
      p={5}
      align="center"
      gap={4}
      cursor={onClick ? "pointer" : "default"}
      onClick={onClick}
      transition="all 0.18s ease"
      boxShadow={shadowBase}
      _hover={onClick ? { boxShadow: shadowHover, transform: "translateY(-2px)" } : {}}
    >
      <Flex
        boxSize="46px"
        borderRadius="12px"
        bg={color + "18"}
        border={`1px solid ${color}28`}
        align="center"
        justify="center"
        flexShrink={0}
      >
        <Icon as={icon} boxSize="18px" color={color} />
      </Flex>
      <Box flex="1" minW={0}>
        <Text
          fontSize="10px"
          fontWeight="700"
          color={hintColor}
          textTransform="uppercase"
          letterSpacing="1px"
        >
          {label}
        </Text>
        <Box fontSize="2xl" fontWeight="800" color={textColor} lineHeight="1.1" letterSpacing="-0.5px">
          {loading ? <Spinner size="sm" color={color} /> : value}
        </Box>
        {hint && (
          <HStack spacing={1} mt="2px">
            {trend === "up"   && <Icon as={FiArrowUp}   color="green.500" boxSize="10px" />}
            {trend === "down" && <Icon as={FiArrowDown} color="red.400"   boxSize="10px" />}
            <Text
              fontSize="11px"
              color={
                alert ? "orange.500"
                : trend === "up" ? "green.500"
                : trend === "down" ? "red.400"
                : hintColor
              }
            >
              {hint}
            </Text>
          </HStack>
        )}
      </Box>
    </Flex>
  );
}

function ChartCard({ title, subtitle, children, extra }) {
  const cardBg    = useColorModeValue("white", "#0D1A2D");
  const borderCol = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const textColor = useColorModeValue("#0F172A", "#EEF4FF");
  const subColor  = useColorModeValue("#94A3B8", "#3D4F6B");

  return (
    <Box
      bg={cardBg}
      borderRadius="14px"
      border="1px solid"
      borderColor={borderCol}
      boxShadow={useColorModeValue("0 1px 12px rgba(0,0,0,0.05)", "0 2px 20px rgba(0,0,0,0.2)")}
      p={5}
    >
      <HStack justify="space-between" mb={4}>
        <Box>
          <Text fontWeight="700" fontSize="sm" color={textColor} letterSpacing="-0.2px">{title}</Text>
          {subtitle && <Text fontSize="xs" color={subColor} mt="1px">{subtitle}</Text>}
        </Box>
        {extra}
      </HStack>
      {children}
    </Box>
  );
}

function QuickActionBtn({ label, icon, path, color = "#2E7D32", description }) {
  const navigate    = useNavigate();
  const cardBg      = useColorModeValue("white", "#0D1A2D");
  const borderCol   = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const textColor   = useColorModeValue("#0F172A", "#EEF4FF");
  const descColor   = useColorModeValue("#94A3B8", "#3D4F6B");
  const shadowBase  = useColorModeValue("0 1px 12px rgba(0,0,0,0.05)", "0 2px 20px rgba(0,0,0,0.2)");
  const shadowHover = useColorModeValue("0 8px 28px rgba(0,0,0,0.1)", "0 8px 32px rgba(0,0,0,0.35)");

  return (
    <Flex
      bg={cardBg}
      borderRadius="14px"
      border="1px solid"
      borderColor={borderCol}
      p={4}
      direction="column"
      align="center"
      justify="center"
      gap={2}
      cursor="pointer"
      onClick={() => navigate(path)}
      transition="all 0.18s ease"
      boxShadow={shadowBase}
      _hover={{ transform: "translateY(-3px)", borderColor: color + "55", boxShadow: shadowHover }}
      textAlign="center"
      minH="100px"
    >
      <Flex
        boxSize="42px"
        borderRadius="12px"
        bg={color + "18"}
        border={`1px solid ${color}28`}
        align="center"
        justify="center"
      >
        <Icon as={icon} boxSize="18px" color={color} />
      </Flex>
      <Text fontSize="sm" fontWeight="600" color={textColor} letterSpacing="-0.2px">{label}</Text>
      {description && (
        <Text fontSize="10px" color={descColor}>{description}</Text>
      )}
    </Flex>
  );
}

function WelcomeBanner({ user }) {
  const greeting = getGreeting();
  const today = new Date().toLocaleDateString("en-LK", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
  const gradients = {
    Admin:            "linear-gradient(135deg, #060F1E 0%, #0B1E40 40%, #0E2A5C 70%, #0A2248 100%)",
    "Production Staff": "linear-gradient(135deg, #071428 0%, #0D2149 60%, #0B3060 100%)",
    "Order Manager":    "linear-gradient(135deg, #1A0A04 0%, #3B1206 60%, #5C1A08 100%)",
  };
  const roleTag = {
    Admin:              { color: "#86EFAC", bg: "rgba(134,239,172,0.15)", border: "rgba(134,239,172,0.3)" },
    "Production Staff": { color: "#93C5FD", bg: "rgba(147,197,253,0.15)", border: "rgba(147,197,253,0.3)" },
    "Order Manager":    { color: "#FBB76E", bg: "rgba(251,183,110,0.15)", border: "rgba(251,183,110,0.3)" },
  }[user.role] || { color: "#86EFAC", bg: "rgba(134,239,172,0.15)", border: "rgba(134,239,172,0.3)" };

  return (
    <Box
      bg={gradients[user.role] || gradients.Admin}
      borderRadius="16px"
      p={{ base: 5, md: 6 }}
      color="white"
      position="relative"
      overflow="hidden"
      border="1px solid rgba(255,255,255,0.06)"
      boxShadow="0 4px 40px rgba(0,0,0,0.25)"
    >
      {/* Decorative orbs */}
      <Box position="absolute" right="-20px" top="-20px" w="140px" h="140px"
        borderRadius="full" bg="rgba(255,255,255,0.04)" pointerEvents="none" />
      <Box position="absolute" right="90px" bottom="-50px" w="200px" h="200px"
        borderRadius="full" bg="rgba(255,255,255,0.025)" pointerEvents="none" />
      <Box position="absolute" left="35%" top="-40px" w="120px" h="120px"
        borderRadius="full" bg="rgba(76,175,26,0.06)" pointerEvents="none" />
      {/* Green accent line */}
      <Box
        position="absolute"
        left={0} top={0} bottom={0}
        w="3px"
        bg="linear-gradient(180deg, #5EC728 0%, rgba(94,199,40,0.2) 100%)"
        borderRadius="16px 0 0 16px"
      />

      <HStack justify="space-between" align="flex-start" position="relative" zIndex={1}>
        <Box>
          <Text fontSize="10.5px" color="rgba(255,255,255,0.42)" mb={1.5}
            letterSpacing="0.8px" textTransform="uppercase">
            {today}
          </Text>
          <Text fontSize={{ base: "xl", md: "2xl" }} fontWeight="800"
            letterSpacing="-0.5px" lineHeight="1.15">
            {greeting}, {user.name.split(" ")[0]}
          </Text>
          <Text fontSize="13px" color="rgba(255,255,255,0.5)" mt={1.5} letterSpacing="-0.1px">
            Paradise Spices &amp; Herbs · Integrated Operations System
          </Text>
        </Box>
        <Box
          display={{ base: "none", sm: "flex" }}
          alignItems="center"
          px={3}
          py={1.5}
          borderRadius="8px"
          bg={roleTag.bg}
          border="1px solid"
          borderColor={roleTag.border}
          flexShrink={0}
        >
          <Text fontSize="11px" fontWeight="700" color={roleTag.color} letterSpacing="0.4px">
            {user.role}
          </Text>
        </Box>
      </HStack>
    </Box>
  );
}

// ── Admin Dashboard ───────────────────────────────────────────────────────────
function AdminDashboard({ data, loading }) {
  const navigate = useNavigate();
  const cardBg      = useColorModeValue("white", "#0D1A2D");
  const borderCol   = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const textColor   = useColorModeValue("#0F172A", "#EEF4FF");
  const subColor    = useColorModeValue("#64748B", "#3D4F6B");
  const axisColor   = useColorModeValue("#94A3B8", "#2A3D55");
  const gridColor   = useColorModeValue("#EEF2F7", "#0F1E30");
  const tooltipBg   = useColorModeValue("#ffffff", "#0D1A2D");
  const tooltipBorder = useColorModeValue("#e2e8f0", "rgba(255,255,255,0.08)");

  const now = new Date();

  // ── Derived KPI values ─────────────────────────────────────────────────────
  const monthlyRevenue = useMemo(
    () => data.orders
      .filter((o) => {
        if (!o.order_date) return false;
        const d = new Date(o.order_date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((s, o) => s + parseFloat(o.total_amount || 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.orders]
  );

  const activeOrders = useMemo(
    () => data.orders.filter((o) => ["PENDING", "CONFIRMED", "PROCESSING"].includes(o.status)).length,
    [data.orders]
  );
  const pendingOrders  = data.orders.filter((o) => o.status === "PENDING").length;
  const confirmedOrders = data.orders.filter((o) => o.status === "CONFIRMED").length;

  const totalBatches     = data.batches.filter((b) => b.stage !== "CANCELLED").length;
  const completedBatches = data.batches.filter((b) => b.stage === "COMPLETED").length;
  const productionProgress = totalBatches > 0
    ? Math.round((completedBatches / totalBatches) * 100)
    : 0;

  const currentMonth = now.getMonth() + 1;
  const currentYear  = now.getFullYear();
  const predictedDemand = useMemo(
    () => data.predictions
      .filter((p) => p.year > currentYear || (p.year === currentYear && p.month >= currentMonth))
      .reduce((s, p) => s + parseFloat(p.predicted_qty || 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.predictions]
  );

  // ── Chart data ─────────────────────────────────────────────────────────────
  const monthlyRevData   = useMemo(() => revenueByMonth(data.orders),          [data.orders]);
  const productPerfData  = useMemo(() => productRevenueData(data.orders),       [data.orders]);
  const inventoryData    = useMemo(() => inventoryLevels(data.rawMaterials),    [data.rawMaterials]);
  const prodTrendData    = useMemo(() => batchesByMonth(data.batches),          [data.batches]);
  const supplierPerfData = useMemo(() => supplierScores(data.suppliersList),    [data.suppliersList]);
  const demandData       = useMemo(() => demandForecastData(data.predictions),  [data.predictions]);
  const supplyData       = useMemo(() => supplyForecastData(data.predictions),  [data.predictions]);
  const recentOrders     = data.orders.slice(0, 6);

  const secondaryKpis = [
    { label: "Total Products",    value: data.products,  icon: FiPackage,   color: "#2E7D32", path: "/products" },
    { label: "Total Raw Materials", value: data.materials, icon: GiHerbsBundle, color: "#00A86B", path: "/raw-materials" },
    { label: "Total Suppliers",   value: data.suppliers, icon: FiTruck,     color: "#8E44AD", path: "/suppliers" },
    { label: "Low Stock Materials", value: data.lowStock, icon: FiAlertTriangle,
      color: data.lowStock > 0 ? "#EF4444" : "#2E7D32", path: "/raw-materials" },
  ];

  return (
    <VStack align="stretch" spacing={5}>

      {/* ── Primary KPIs ── */}
      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={4}>
        <StatCard
          label="Monthly Revenue"
          value={formatLKR(monthlyRevenue)}
          hint={`${now.toLocaleDateString("en-US", { month: "long" })} orders`}
          icon={FiDollarSign}
          color="#8B4513"
          loading={loading}
          onClick={() => navigate("/orders")}
        />
        <StatCard
          label="Active Orders"
          value={loading ? "—" : activeOrders}
          hint={`${pendingOrders} pending · ${confirmedOrders} confirmed`}
          icon={FiShoppingCart}
          color="#FB8C00"
          loading={loading}
          alert={pendingOrders > 10}
          onClick={() => navigate("/orders")}
        />
        <StatCard
          label="Production Progress"
          value={loading ? "—" : `${productionProgress}%`}
          hint={`${completedBatches} of ${totalBatches} batches done`}
          icon={GiFactory}
          color="#3F51B5"
          loading={loading}
          onClick={() => navigate("/production")}
        />
        <StatCard
          label="Predicted Demand"
          value={loading ? "—" : predictedDemand > 0 ? `${Math.round(predictedDemand)} units` : "—"}
          hint="Upcoming months forecast"
          icon={FiTarget}
          color="#6A1B9A"
          loading={loading}
          onClick={() => navigate("/predictions")}
        />
      </SimpleGrid>

      {/* ── Secondary KPIs (count cards) ── */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        {secondaryKpis.map(({ label, value, icon, color, path }) => (
          <Flex
            key={label}
            bg={cardBg}
            borderRadius="lg"
            borderWidth="1px"
            borderColor={borderCol}
            p={4}
            align="center"
            gap={3}
            cursor="pointer"
            onClick={() => navigate(path)}
            _hover={{ borderColor: color, boxShadow: "sm" }}
            transition="all .2s"
          >
            <Flex boxSize="36px" borderRadius="8px" bg={color + "18"}
              align="center" justify="center" flexShrink={0}>
              <Icon as={icon} color={color} boxSize={4} />
            </Flex>
            <Box>
              <Text fontSize="18px" fontWeight="800" color={textColor} lineHeight="1">
                {loading ? <Spinner size="xs" /> : value}
              </Text>
              <Text fontSize="10px" color={subColor} fontWeight="600"
                textTransform="uppercase" letterSpacing="0.5px">
                {label}
              </Text>
            </Box>
          </Flex>
        ))}
      </SimpleGrid>

      {/* ── Charts Row 1: Inventory Trends + Production Trends ── */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard
          title="Inventory Trends"
          subtitle="Current stock vs reorder level (kg / units)"
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#2E7D32" /></Flex>
          ) : inventoryData.length === 0 ? (
            <Flex justify="center" py={8}>
              <Text fontSize="sm" color="gray.400">No inventory data</Text>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={inventoryData} layout="vertical">
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="stock" name="Current Stock" radius={[0, 3, 3, 0]} maxBarSize={14}>
                  {inventoryData.map((entry, i) => (
                    <Cell key={i} fill={entry.stock < entry.reorder ? "#EF4444" : "#2E7D32"} />
                  ))}
                </Bar>
                <Bar dataKey="reorder" name="Reorder Level" fill="#FB8C0066"
                  radius={[0, 3, 3, 0]} maxBarSize={14} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Production Trends"
          subtitle="Batches started vs completed — last 6 months"
        >
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={prodTrendData}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false}
                allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                  borderRadius: "10px", color: textColor, fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="started" name="Started" fill="#3F51B5" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="completed" name="Completed" fill="#2E7D32" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </SimpleGrid>

      {/* ── Charts Row 2: Supplier Performance + Demand Forecast ── */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard
          title="Supplier Performance"
          subtitle="Reliability scores (0–10) for active suppliers"
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#8E44AD" /></Flex>
          ) : supplierPerfData.length === 0 ? (
            <Flex justify="center" py={8}>
              <Text fontSize="sm" color="gray.400">No supplier data</Text>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={supplierPerfData} layout="vertical">
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[0, 10]} tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                  formatter={(v) => [`${v} / 10`, "Reliability"]}
                />
                <Bar dataKey="score" name="Reliability Score" radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {supplierPerfData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={entry.score >= 7 ? "#2E7D32" : entry.score >= 4 ? "#F4A300" : "#EF4444"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Demand Forecast"
          subtitle="AI-predicted product demand by month"
          extra={
            <Button size="xs" variant="ghost" colorScheme="purple"
              onClick={() => navigate("/predictions")}>
              Run forecast
            </Button>
          }
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#6A1B9A" /></Flex>
          ) : demandData.length === 0 ? (
            <Flex direction="column" align="center" py={8} gap={2}>
              <Icon as={FiTarget} boxSize={8} color="gray.300" />
              <Text fontSize="sm" color="gray.400">No forecast data yet</Text>
              <Button size="xs" colorScheme="purple" onClick={() => navigate("/predictions")}>
                Generate Forecast
              </Button>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={demandData}>
                <defs>
                  <linearGradient id="demandGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6A1B9A" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6A1B9A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                  formatter={(v) => [`${v} units`, "Predicted Demand"]}
                />
                <Area type="monotone" dataKey="demand" stroke="#6A1B9A" strokeWidth={2.5}
                  fill="url(#demandGrad)" dot={{ fill: "#6A1B9A", r: 4 }} activeDot={{ r: 6 }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </SimpleGrid>

      {/* ── Charts Row 3: Supply Forecast + Product Performance ── */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard
          title="Supply Forecast"
          subtitle="Raw material availability vs shortfall"
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#8B4513" /></Flex>
          ) : supplyData.length === 0 ? (
            <Flex direction="column" align="center" py={8} gap={2}>
              <Icon as={FiCheckCircle} boxSize={8} color="green.300" />
              <Text fontSize="sm" color="gray.400">No supply shortfalls detected</Text>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={supplyData} layout="vertical">
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="available" name="Available" stackId="a"
                  fill="#2E7D32" radius={[0, 0, 0, 0]} maxBarSize={18} />
                <Bar dataKey="shortfall" name="Shortfall" stackId="a"
                  fill="#EF4444" radius={[0, 3, 3, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Product Performance"
          subtitle="Revenue by product — all time"
          extra={
            <Button size="xs" variant="ghost" colorScheme="spice"
              onClick={() => navigate("/orders")}>
              View orders
            </Button>
          }
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#2E7D32" /></Flex>
          ) : productPerfData.length === 0 ? (
            <Flex justify="center" py={8}>
              <Text fontSize="sm" color="gray.400">No order data yet</Text>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={productPerfData} layout="vertical">
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false}
                  tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v} />
                <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                  formatter={(v) => [`LKR ${v.toLocaleString()}`, "Revenue"]}
                />
                <Bar dataKey="revenue" name="Revenue (LKR)" radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {productPerfData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </SimpleGrid>

      {/* ── Revenue Trend + Recent Orders ── */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard title="Revenue Trend" subtitle="Monthly order revenue — last 6 months">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthlyRevData}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false}
                tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v} />
              <Tooltip
                contentStyle={{
                  background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                  borderRadius: "10px", color: textColor, fontSize: "12px",
                }}
                formatter={(v) => [`LKR ${v.toLocaleString()}`, "Revenue"]}
              />
              <Line type="monotone" dataKey="revenue" stroke="#2E7D32" strokeWidth={2.5}
                dot={{ fill: "#2E7D32", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Recent Orders"
          subtitle="Latest 6 customer orders"
          extra={
            <Button size="xs" variant="ghost" colorScheme="spice"
              onClick={() => navigate("/orders")}>
              View all
            </Button>
          }
        >
          <VStack align="stretch" spacing={0} mt={2}>
            {loading ? (
              <Flex justify="center" py={6}><Spinner color="#2E7D32" /></Flex>
            ) : recentOrders.length === 0 ? (
              <Text fontSize="sm" color="gray.400" textAlign="center" py={4}>No orders yet</Text>
            ) : recentOrders.map((o) => (
              <Flex key={o.id} align="center" justify="space-between" py={2.5}
                borderBottomWidth="1px" borderColor={borderCol} _last={{ borderBottom: "none" }}>
                <Box minW={0} flex="1">
                  <Text fontSize="sm" fontWeight="600" color={textColor} noOfLines={1}>
                    {o.customer_name}
                  </Text>
                  <Text fontSize="xs" color={subColor}>
                    {o.product_name} · Qty {o.quantity}
                  </Text>
                </Box>
                <HStack spacing={2} flexShrink={0} ml={3}>
                  <Text fontSize="sm" fontWeight="600" color="#2E7D32">
                    {o.total_amount
                      ? `LKR ${parseFloat(o.total_amount).toLocaleString()}`
                      : "—"}
                  </Text>
                  <Badge
                    colorScheme={
                      o.status === "DELIVERED" ? "green"
                      : o.status === "PENDING" ? "orange"
                      : o.status === "CANCELLED" ? "red"
                      : "blue"
                    }
                    fontSize="9px" borderRadius="full" px={2}
                  >
                    {o.status}
                  </Badge>
                </HStack>
              </Flex>
            ))}
          </VStack>
        </ChartCard>
      </SimpleGrid>

      {/* ── Quick Actions ── */}
      <Box>
        <Text fontWeight="700" fontSize="sm" color={textColor} mb={3}>Quick Actions</Text>
        <SimpleGrid columns={{ base: 2, md: 3, lg: 6 }} spacing={3}>
          <QuickActionBtn label="New Order"     icon={FiPlus}        path="/orders"        color="#FB8C00" description="Create customer order" />
          <QuickActionBtn label="Start Batch"   icon={GiFactory}     path="/production"    color="#3F51B5" description="Begin production run" />
          <QuickActionBtn label="AI Forecast"   icon={FiTrendingUp}  path="/predictions"   color="#6A1B9A" description="Demand prediction" />
          <QuickActionBtn label="Reports"       icon={FiBarChart2}   path="/reports"       color="#8B4513" description="Analytics & exports" />
          <QuickActionBtn label="Suppliers"     icon={FiTruck}       path="/suppliers"     color="#8E44AD" description="Manage suppliers" />
          <QuickActionBtn label="Raw Materials" icon={GiHerbsBundle} path="/raw-materials" color="#00A86B" description="Inventory overview" />
        </SimpleGrid>
      </Box>
    </VStack>
  );
}

// ── Production Staff Dashboard ────────────────────────────────────────────────
function ProductionDashboard({ data, loading }) {
  const navigate  = useNavigate();
  const cardBg    = useColorModeValue("white", "#0D1A2D");
  const borderCol = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const textColor = useColorModeValue("#0F172A", "#EEF4FF");
  const subColor  = useColorModeValue("#64748B", "#3D4F6B");
  const itemBg    = useColorModeValue("#F8FAFC", "rgba(255,255,255,0.03)");
  const axisColor = useColorModeValue("#94A3B8", "#2A3D55");
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const tooltipBg = useColorModeValue("#ffffff", "#1e293b");
  const tooltipBorder = useColorModeValue("#e2e8f0", "#334155");

  const STAGE_COLORS = {
    MIXING: "#3F51B5", PACKAGING: "#2E7D32", QUALITY_CHECK: "#F4A300",
  };
  const activeBatches = data.batches.filter(
    (b) => !["COMPLETED", "CANCELLED"].includes(b.stage)
  );
  const todayStr       = new Date().toISOString().split("T")[0];
  const completedToday = data.batches.filter(
    (b) => b.stage === "COMPLETED" && (b.completed_at || "").startsWith(todayStr)
  ).length;
  const lowMaterials = data.rawMaterials.filter((m) => m.is_low_stock);

  const stageCounts = ["MIXING", "PACKAGING", "QUALITY_CHECK"].map((s) => ({
    stage: s,
    label: s === "QUALITY_CHECK" ? "Quality Check"
         : s === "PACKAGING" ? "Packaging"
         : "Mixing",
    count: data.batches.filter((b) => b.stage === s).length,
    color: STAGE_COLORS[s],
  }));

  const totalBatches     = data.batches.filter((b) => b.stage !== "CANCELLED").length;
  const completedBatches = data.batches.filter((b) => b.stage === "COMPLETED").length;
  const productionProgress = totalBatches > 0
    ? Math.round((completedBatches / totalBatches) * 100)
    : 0;

  const prodTrendData = useMemo(() => batchesByMonth(data.batches), [data.batches]);
  const inventoryData = useMemo(() => inventoryLevels(data.rawMaterials), [data.rawMaterials]);
  const demandData    = useMemo(() => demandForecastData(data.predictions || []), [data.predictions]);

  return (
    <VStack align="stretch" spacing={5}>
      {/* KPI row */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4}>
        <StatCard label="Active Batches" value={activeBatches.length}
          hint="Currently in pipeline" icon={GiFactory} color="#3F51B5"
          loading={loading} onClick={() => navigate("/production")} />
        <StatCard label="Production Progress" value={`${productionProgress}%`}
          hint={`${completedBatches} of ${totalBatches} batches done`}
          icon={FiCheckCircle} color="#2E7D32"
          loading={loading} onClick={() => navigate("/production")} />
        <StatCard label="Low Stock Alerts" value={lowMaterials.length}
          hint={lowMaterials.length > 0 ? "Materials need reorder" : "All materials OK"}
          icon={FiAlertTriangle}
          color={lowMaterials.length > 0 ? "#EF4444" : "#2E7D32"}
          loading={loading} alert={lowMaterials.length > 0}
          onClick={() => navigate("/raw-materials")} />
        <StatCard label="Completed Today" value={completedToday}
          hint="Batches finished today" icon={FiActivity} color="#F4A300"
          loading={loading} onClick={() => navigate("/production")} />
      </SimpleGrid>

      {/* Pipeline stage overview */}
      <Box bg={cardBg} borderRadius="xl" borderWidth="1px" borderColor={borderCol}
        boxShadow="sm" p={5}>
        <Text fontWeight="700" fontSize="sm" color={textColor} mb={4}>
          Production Pipeline
        </Text>
        <SimpleGrid columns={{ base: 3 }} spacing={3}>
          {stageCounts.map(({ stage, label, count, color }) => (
            <Flex key={stage} direction="column" align="center" justify="center"
              p={4} borderRadius="lg" bg={color + "12"} borderWidth="1px"
              borderColor={color + "40"} cursor="pointer"
              onClick={() => navigate("/production")} transition="all .2s"
              _hover={{ boxShadow: "md", borderColor: color }}>
              <Text fontSize="3xl" fontWeight="800" color={color}>{count}</Text>
              <Text fontSize="xs" fontWeight="600" color={subColor}
                textTransform="uppercase" letterSpacing="0.5px" mt={1}>
                {label}
              </Text>
            </Flex>
          ))}
        </SimpleGrid>
      </Box>

      {/* Inventory Trends + Production Trends */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard
          title="Inventory Trends"
          subtitle="Current stock vs reorder level"
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#2E7D32" /></Flex>
          ) : inventoryData.length === 0 ? (
            <Flex justify="center" py={8}>
              <Text fontSize="sm" color="gray.400">No inventory data</Text>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={inventoryData} layout="vertical">
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="stock" name="Current Stock" radius={[0, 3, 3, 0]} maxBarSize={14}>
                  {inventoryData.map((entry, i) => (
                    <Cell key={i} fill={entry.stock < entry.reorder ? "#EF4444" : "#2E7D32"} />
                  ))}
                </Bar>
                <Bar dataKey="reorder" name="Reorder Level" fill="#FB8C0066"
                  radius={[0, 3, 3, 0]} maxBarSize={14} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard
          title="Production Trends"
          subtitle="Batches started vs completed — last 6 months"
        >
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={prodTrendData}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false}
                allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                  borderRadius: "10px", color: textColor, fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="started" name="Started" fill="#3F51B5" radius={[4, 4, 0, 0]} maxBarSize={28} />
              <Bar dataKey="completed" name="Completed" fill="#2E7D32" radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </SimpleGrid>

      {/* Demand Forecast + Critical Stock */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard
          title="Demand Forecast"
          subtitle="AI-predicted product demand by month"
          extra={
            <Button size="xs" variant="ghost" colorScheme="purple"
              onClick={() => navigate("/predictions")}>
              View all
            </Button>
          }
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#6A1B9A" /></Flex>
          ) : demandData.length === 0 ? (
            <Flex direction="column" align="center" py={8} gap={2}>
              <Icon as={FiTarget} boxSize={8} color="gray.300" />
              <Text fontSize="sm" color="gray.400">No forecast data yet</Text>
              <Button size="xs" colorScheme="purple" onClick={() => navigate("/predictions")}>
                Generate Forecast
              </Button>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={demandData}>
                <defs>
                  <linearGradient id="demandGradProd" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6A1B9A" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6A1B9A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                  formatter={(v) => [`${v} units`, "Predicted Demand"]}
                />
                <Area type="monotone" dataKey="demand" stroke="#6A1B9A" strokeWidth={2.5}
                  fill="url(#demandGradProd)" dot={{ fill: "#6A1B9A", r: 4 }} activeDot={{ r: 6 }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="Critical Stock Levels"
          subtitle="Raw materials below reorder threshold"
          extra={
            <Button size="xs" variant="ghost" colorScheme="red"
              onClick={() => navigate("/raw-materials")}>Reorder</Button>
          }>
          {loading ? (
            <Flex justify="center" py={6}><Spinner color="#EF4444" /></Flex>
          ) : lowMaterials.length === 0 ? (
            <Flex direction="column" align="center" py={6} gap={2}>
              <Icon as={FiCheckCircle} color="green.400" boxSize={8} />
              <Text fontSize="sm" color={subColor}>All materials above reorder level</Text>
            </Flex>
          ) : (
            <VStack align="stretch" spacing={3} mt={2}>
              {lowMaterials.slice(0, 5).map((m) => {
                const reorder = parseFloat(m.reorder_level) || 1;
                const stock   = parseFloat(m.current_stock) || 0;
                const pct     = Math.min(100, Math.round((stock / (reorder * 1.5)) * 100));
                return (
                  <Box key={m.id}>
                    <Flex justify="space-between" mb={1}>
                      <Text fontSize="sm" fontWeight="600" color={textColor}>{m.name}</Text>
                      <Text fontSize="xs" color="red.400">
                        {stock.toFixed(1)} {m.unit}
                      </Text>
                    </Flex>
                    <Progress value={pct}
                      colorScheme={pct < 30 ? "red" : "orange"}
                      size="sm" borderRadius="full" />
                    <Text fontSize="10px" color={subColor} mt={0.5}>
                      Reorder at: {reorder.toFixed(1)} {m.unit}
                    </Text>
                  </Box>
                );
              })}
            </VStack>
          )}
        </ChartCard>
      </SimpleGrid>

      {/* Active Batches list */}
      <ChartCard title="Active Batches" subtitle="Currently running production"
        extra={
          <Button size="xs" variant="ghost" colorScheme="spice"
            onClick={() => navigate("/production")}>View all</Button>
        }>
        {loading ? (
          <Flex justify="center" py={6}><Spinner color="#3F51B5" /></Flex>
        ) : activeBatches.length === 0 ? (
          <Flex direction="column" align="center" py={6} gap={2}>
            <Icon as={FiCheckCircle} color="green.400" boxSize={8} />
            <Text fontSize="sm" color={subColor}>No active batches</Text>
          </Flex>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={2} mt={2}>
            {activeBatches.slice(0, 6).map((b) => (
              <Flex key={b.id} align="center" justify="space-between"
                p={3} borderRadius="lg" bg={itemBg}
                borderWidth="1px" borderColor={borderCol}>
                <Box>
                  <Text fontSize="sm" fontWeight="600" color={textColor}>
                    {b.product_name || `Batch #${b.id}`}
                  </Text>
                  <Text fontSize="xs" color={subColor}>Qty: {b.planned_qty}</Text>
                </Box>
                <Badge px={2} py={1} borderRadius="full" fontSize="10px"
                  bg={(STAGE_COLORS[b.stage] || "#999") + "20"}
                  color={STAGE_COLORS[b.stage] || "#999"}>
                  {b.stage}
                </Badge>
              </Flex>
            ))}
          </SimpleGrid>
        )}
      </ChartCard>

      {/* Quick actions */}
      <Box>
        <Text fontWeight="700" fontSize="sm" color={textColor} mb={3}>Quick Actions</Text>
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
          <QuickActionBtn label="Start Batch"   icon={GiFactory}    path="/production"   color="#3F51B5" description="Begin production" />
          <QuickActionBtn label="Raw Materials"  icon={GiHerbsBundle} path="/raw-materials" color="#00A86B" description="Inventory check" />
          <QuickActionBtn label="Products"       icon={FiPackage}    path="/products"     color="#2E7D32" description="Finished goods" />
          <QuickActionBtn label="AI Forecast"    icon={FiTrendingUp} path="/predictions"  color="#6A1B9A" description="Demand prediction" />
        </SimpleGrid>
      </Box>
    </VStack>
  );
}

// ── Order Manager Dashboard ───────────────────────────────────────────────────
function OrderDashboard({ data, loading }) {
  const navigate  = useNavigate();
  const cardBg    = useColorModeValue("white", "#0D1A2D");
  const borderCol = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const textColor = useColorModeValue("#0F172A", "#EEF4FF");
  const subColor  = useColorModeValue("#64748B", "#3D4F6B");
  const itemBg    = useColorModeValue("#F8FAFC", "rgba(255,255,255,0.03)");
  const axisColor = useColorModeValue("#94A3B8", "#2A3D55");
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const tooltipBg = useColorModeValue("#ffffff", "#1e293b");
  const tooltipBorder = useColorModeValue("#e2e8f0", "#334155");

  const now = new Date();

  const pending      = data.orders.filter((o) => o.status === "PENDING").length;
  const confirmed    = data.orders.filter((o) => o.status === "CONFIRMED").length;
  const delivered    = data.orders.filter((o) => o.status === "DELIVERED").length;
  const totalRevenue = data.orders.reduce((s, o) => s + parseFloat(o.total_amount || 0), 0);
  const monthlyRevenue = useMemo(
    () => data.orders
      .filter((o) => {
        if (!o.order_date) return false;
        const d = new Date(o.order_date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((s, o) => s + parseFloat(o.total_amount || 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.orders]
  );
  const avgOrder     = data.orders.length > 0 ? totalRevenue / data.orders.length : 0;

  const monthlyRevData  = useMemo(() => revenueByMonth(data.orders),      [data.orders]);
  const productPerfData = useMemo(() => productRevenueData(data.orders),   [data.orders]);
  const recentOrders    = data.orders.slice(0, 8);

  return (
    <VStack align="stretch" spacing={5}>
      {/* KPI row */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4}>
        <StatCard label="Active Orders" value={pending + confirmed}
          hint={`${pending} pending · ${confirmed} confirmed`}
          icon={FiShoppingCart} color="#FB8C00"
          loading={loading} alert={pending > 5} onClick={() => navigate("/orders")} />
        <StatCard label="Monthly Revenue" value={formatLKR(monthlyRevenue)}
          hint={`${now.toLocaleDateString("en-US", { month: "long" })} earnings`}
          icon={FiDollarSign} color="#8B4513"
          loading={loading} />
        <StatCard label="Total Revenue" value={formatLKR(totalRevenue)}
          hint={`${delivered} orders delivered`} icon={FiActivity} color="#2E7D32"
          loading={loading} />
        <StatCard label="Avg Order Value" value={formatLKR(avgOrder)}
          hint="Per order average" icon={FiTrendingUp} color="#3F51B5"
          loading={loading} />
      </SimpleGrid>

      {/* Revenue Trend + Product Performance */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard title="Revenue Trend" subtitle="Monthly order revenue — last 6 months">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthlyRevData}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false}
                tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v} />
              <Tooltip
                contentStyle={{
                  background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                  borderRadius: "10px", color: textColor, fontSize: "12px",
                }}
                formatter={(v) => [`LKR ${v.toLocaleString()}`, "Revenue"]}
              />
              <Line type="monotone" dataKey="revenue" stroke="#8B4513" strokeWidth={2.5}
                dot={{ fill: "#8B4513", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Product Performance"
          subtitle="Revenue by product — all orders"
          extra={
            <Button size="xs" variant="ghost" colorScheme="spice"
              onClick={() => navigate("/orders")}>
              View orders
            </Button>
          }
        >
          {loading ? (
            <Flex justify="center" py={8}><Spinner color="#2E7D32" /></Flex>
          ) : productPerfData.length === 0 ? (
            <Flex justify="center" py={8}>
              <Text fontSize="sm" color="gray.400">No order data yet</Text>
            </Flex>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={productPerfData} layout="vertical">
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false}
                  tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v} />
                <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 10 }}
                  axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{
                    background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                    borderRadius: "10px", color: textColor, fontSize: "12px",
                  }}
                  formatter={(v) => [`LKR ${v.toLocaleString()}`, "Revenue"]}
                />
                <Bar dataKey="revenue" name="Revenue (LKR)" radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {productPerfData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </SimpleGrid>

      {/* Recent Orders */}
      <ChartCard title="Recent Orders" subtitle="Latest customer orders"
        extra={
          <Button size="xs" variant="ghost" colorScheme="spice"
            onClick={() => navigate("/orders")}>View all</Button>
        }>
        <VStack align="stretch" spacing={0} mt={2}>
          {loading ? (
            <Flex justify="center" py={6}><Spinner color="#FB8C00" /></Flex>
          ) : recentOrders.length === 0 ? (
            <Text fontSize="sm" color="gray.400" textAlign="center" py={4}>No orders yet</Text>
          ) : recentOrders.map((o) => (
            <Flex key={o.id} align="center" justify="space-between" py={2}
              borderBottomWidth="1px" borderColor={borderCol} _last={{ borderBottom: "none" }}>
              <Box flex="1" minW={0}>
                <Text fontSize="sm" fontWeight="600" color={textColor} noOfLines={1}>
                  {o.customer_name}
                </Text>
                <Text fontSize="11px" color={subColor}>{o.product_name}</Text>
              </Box>
              <HStack spacing={2} flexShrink={0} ml={3}>
                <Text fontSize="xs" fontWeight="600" color="#2E7D32">
                  {o.total_amount ? `LKR ${parseFloat(o.total_amount).toLocaleString()}` : "—"}
                </Text>
                <Badge
                  colorScheme={
                    o.status === "DELIVERED" ? "green"
                    : o.status === "PENDING" ? "orange"
                    : o.status === "CANCELLED" ? "red"
                    : "blue"
                  }
                  fontSize="9px" borderRadius="full" px={1.5}
                >
                  {o.status}
                </Badge>
              </HStack>
            </Flex>
          ))}
        </VStack>
      </ChartCard>

      {/* Product availability */}
      <ChartCard title="Product Stock Availability"
        subtitle="Current stock for orderable products"
        extra={
          <Button size="xs" variant="ghost" colorScheme="spice"
            onClick={() => navigate("/products")}>View all</Button>
        }>
        <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3} mt={2}>
          {loading ? (
            <Flex justify="center" py={4}><Spinner /></Flex>
          ) : data.productsList.slice(0, 6).map((p) => {
            const minStock = parseFloat(p.min_stock_level) || 0;
            const stock    = parseFloat(p.current_stock) || 0;
            const pct = minStock > 0
              ? Math.min(100, Math.round((stock / (minStock * 3)) * 100))
              : stock > 0 ? 80 : 0;
            const isLow = minStock > 0 && stock < minStock;
            return (
              <Box key={p.id} p={3} borderRadius="lg" bg={itemBg}
                borderWidth="1px" borderColor={borderCol}>
                <Flex justify="space-between" mb={1.5} align="center">
                  <Text fontSize="sm" fontWeight="600" color={textColor}
                    noOfLines={1} flex="1">{p.name}</Text>
                  {isLow && (
                    <Badge colorScheme="red" fontSize="9px" ml={1}>LOW</Badge>
                  )}
                </Flex>
                <Progress
                  value={pct}
                  colorScheme={pct < 30 ? "red" : pct < 60 ? "orange" : "green"}
                  size="sm" borderRadius="full"
                />
                <Text fontSize="10px" color={subColor} mt={1}>
                  {stock.toFixed(1)} {p.unit} in stock
                </Text>
              </Box>
            );
          })}
        </SimpleGrid>
      </ChartCard>

      {/* Quick actions */}
      <Box>
        <Text fontWeight="700" fontSize="sm" color={textColor} mb={3}>Quick Actions</Text>
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
          <QuickActionBtn label="New Order"   icon={FiPlus}       path="/orders"   color="#FB8C00" description="Create customer order" />
          <QuickActionBtn label="All Orders"  icon={FiList}       path="/orders"   color="#3F51B5" description="Manage existing" />
          <QuickActionBtn label="Products"    icon={FiPackage}    path="/products" color="#2E7D32" description="Check availability" />
          <QuickActionBtn label="Reports"     icon={FiBarChart2}  path="/reports"  color="#6A1B9A" description="Order analytics" />
        </SimpleGrid>
      </Box>
    </VStack>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState({
    orders: [], materials: "—", activeBatches: 0, products: "—",
    suppliers: "—", lowStock: 0, batches: [], rawMaterials: [],
    productsList: [], suppliersList: [], predictions: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const isAdmin = user.role === "Admin";
        const isProd  = user.role === "Production Staff";
        const isOrder = user.role === "Order Manager";

        if (isAdmin) {
          const [oRes, mRes, pRes, bRes, sRes, predRes] = await Promise.all([
            ordersApi.list({ page_size: 1000 }),
            rawMaterialsApi.list(),
            productsApi.list(),
            productionApi.list(),
            suppliersApi.list(),
            predictionsApi.list(),
          ]);
          const batches = bRes.data;
          const orders  = oRes.data?.results ?? oRes.data ?? [];
          setData({
            orders,
            materials:     mRes.data.length,
            activeBatches: batches.filter((b) => !["COMPLETED", "CANCELLED"].includes(b.stage)).length,
            products:      pRes.data.length,
            suppliers:     sRes.data.filter((s) => s.is_active).length,
            lowStock:      mRes.data.filter((m) => m.is_low_stock).length,
            batches,
            rawMaterials:  mRes.data,
            productsList:  pRes.data,
            suppliersList: sRes.data,
            predictions:   predRes.data,
          });
        } else if (isProd) {
          const [mRes, bRes, pRes, predRes] = await Promise.all([
            rawMaterialsApi.list(),
            productionApi.list(),
            productsApi.list(),
            predictionsApi.list(),
          ]);
          const batches = bRes.data;
          setData({
            orders: [], materials: mRes.data.length,
            activeBatches: batches.filter((b) => !["COMPLETED", "CANCELLED"].includes(b.stage)).length,
            products: pRes.data.length, suppliers: "—",
            lowStock: mRes.data.filter((m) => m.is_low_stock).length,
            batches, rawMaterials: mRes.data, productsList: pRes.data,
            suppliersList: [], predictions: predRes.data,
          });
        } else if (isOrder) {
          const [oRes, pRes] = await Promise.all([
            ordersApi.list({ page_size: 1000 }),
            productsApi.list(),
          ]);
          setData({
            orders: oRes.data?.results ?? oRes.data ?? [], materials: "—", activeBatches: 0,
            products: pRes.data.length, suppliers: "—", lowStock: 0,
            batches: [], rawMaterials: [], productsList: pRes.data,
            suppliersList: [], predictions: [],
          });
        }
      } catch {
        // leave defaults
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [user.role]);

  const roleSection = {
    Admin:              <AdminDashboard      data={data} loading={loading} />,
    "Production Staff": <ProductionDashboard data={data} loading={loading} />,
    "Order Manager":    <OrderDashboard      data={data} loading={loading} />,
  }[user.role] || <AdminDashboard data={data} loading={loading} />;

  return (
    <VStack align="stretch" spacing={6}>
      <WelcomeBanner user={user} />
      {roleSection}
    </VStack>
  );
}
