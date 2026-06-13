import { useEffect, useState, useMemo } from "react";
import {
  Box, Heading, Text, SimpleGrid, Flex, Icon, Button, VStack, HStack,
  Badge, Spinner, useColorModeValue, Progress,
} from "@chakra-ui/react";
import {
  FiPackage, FiTruck, FiTrendingUp, FiArrowUp, FiArrowDown,
  FiAlertTriangle, FiCheckCircle, FiActivity, FiDollarSign, FiShoppingCart,
  FiBarChart2, FiPlus, FiClock, FiList,
} from "react-icons/fi";
import { GiHerbsBundle, GiFactory } from "react-icons/gi";
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, Cell,
} from "recharts";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { rawMaterialsApi } from "../api/rawMaterials";
import { productsApi } from "../api/products";
import { productionApi } from "../api/production";
import { suppliersApi } from "../api/suppliers";
import { ordersApi } from "../api/orders";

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

const CHART_COLORS = ["#4CAF1A", "#002B6B", "#D4A53A", "#E74C3C", "#3F51B5", "#00BCD4"];

// ── Shared components ─────────────────────────────────────────────────────────

function StatCard({ label, value, hint, icon, color, loading, onClick, alert, trend }) {
  const cardBg = useColorModeValue("white", "gray.800");
  const borderCol = useColorModeValue("gray.100", "gray.700");
  const textColor = useColorModeValue("#1E293B", "white");
  const hintColor = useColorModeValue("#94A3B8", "#64748B");

  return (
    <Flex
      bg={cardBg}
      borderRadius="xl"
      borderWidth="1px"
      borderColor={alert ? "orange.300" : borderCol}
      borderLeftWidth="4px"
      borderLeftColor={alert ? "#FB8C00" : color}
      p={5}
      align="center"
      gap={4}
      cursor={onClick ? "pointer" : "default"}
      onClick={onClick}
      transition="all .2s"
      boxShadow="sm"
      _hover={onClick ? { boxShadow: "md", transform: "translateY(-2px)" } : {}}
    >
      <Flex
        boxSize="48px"
        borderRadius="12px"
        bg={color + "18"}
        align="center"
        justify="center"
        flexShrink={0}
      >
        <Icon as={icon} boxSize={5} color={color} />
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
        <Text fontSize="2xl" fontWeight="800" color={textColor} lineHeight="1.1">
          {loading ? <Spinner size="sm" color={color} /> : value}
        </Text>
        {hint && (
          <HStack spacing={1} mt="2px">
            {trend === "up" && <Icon as={FiArrowUp} color="green.500" boxSize="10px" />}
            {trend === "down" && <Icon as={FiArrowDown} color="red.400" boxSize="10px" />}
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
  const cardBg = useColorModeValue("white", "gray.800");
  const borderCol = useColorModeValue("gray.100", "gray.700");
  const textColor = useColorModeValue("#1E293B", "white");

  return (
    <Box
      bg={cardBg}
      borderRadius="xl"
      borderWidth="1px"
      borderColor={borderCol}
      boxShadow="sm"
      p={5}
    >
      <HStack justify="space-between" mb={4}>
        <Box>
          <Text fontWeight="700" fontSize="sm" color={textColor}>{title}</Text>
          {subtitle && <Text fontSize="xs" color="gray.400" mt="1px">{subtitle}</Text>}
        </Box>
        {extra}
      </HStack>
      {children}
    </Box>
  );
}

function QuickActionBtn({ label, icon, path, color = "#4CAF1A", description }) {
  const navigate = useNavigate();
  const cardBg = useColorModeValue("white", "gray.800");
  const borderCol = useColorModeValue("gray.100", "gray.700");
  const textColor = useColorModeValue("#1E293B", "white");
  const descColor = useColorModeValue("#94A3B8", "#64748B");

  return (
    <Flex
      bg={cardBg}
      borderRadius="xl"
      borderWidth="1px"
      borderColor={borderCol}
      p={4}
      direction="column"
      align="center"
      justify="center"
      gap={2}
      cursor="pointer"
      onClick={() => navigate(path)}
      transition="all .2s"
      boxShadow="sm"
      _hover={{ boxShadow: "md", transform: "translateY(-2px)", borderColor: color }}
      textAlign="center"
      minH="100px"
    >
      <Flex
        boxSize="40px"
        borderRadius="10px"
        bg={color + "18"}
        align="center"
        justify="center"
      >
        <Icon as={icon} boxSize={5} color={color} />
      </Flex>
      <Text fontSize="sm" fontWeight="600" color={textColor}>{label}</Text>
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
    Admin: "linear(135deg, #001840 0%, #002B6B 60%, #003B8E 100%)",
    "Production Staff": "linear(135deg, #0D47A1 0%, #1565C0 100%)",
    "Order Manager": "linear(135deg, #BF360C 0%, #E64A19 100%)",
  };
  const badgeSchemes = { Admin: "green", "Production Staff": "blue", "Order Manager": "orange" };

  return (
    <Box
      bgGradient={gradients[user.role] || gradients.Admin}
      borderRadius="2xl"
      p={{ base: 5, md: 6 }}
      color="white"
      position="relative"
      overflow="hidden"
    >
      <Box position="absolute" right="-15px" top="-15px" w="120px" h="120px"
        borderRadius="full" bg="whiteAlpha.100" />
      <Box position="absolute" right="80px" bottom="-50px" w="180px" h="180px"
        borderRadius="full" bg="whiteAlpha.050" />
      <Box position="absolute" left="30%" top="-30px" w="100px" h="100px"
        borderRadius="full" bg="whiteAlpha.050" />
      <HStack justify="space-between" align="flex-start" position="relative" zIndex={1}>
        <Box>
          <Text fontSize="xs" color="whiteAlpha.600" mb={1} letterSpacing="0.5px">{today}</Text>
          <Heading size={{ base: "md", md: "lg" }} fontWeight="800" color="white">
            {greeting}, {user.name.split(" ")[0]} 👋
          </Heading>
          <Text fontSize="sm" color="whiteAlpha.700" mt={1}>
            Paradise Spices &amp; Herbs · Integrated Operations System
          </Text>
        </Box>
        <Badge
          colorScheme={badgeSchemes[user.role] || "green"}
          variant="solid"
          fontSize="xs"
          px={3}
          py={1}
          borderRadius="full"
          flexShrink={0}
          display={{ base: "none", sm: "flex" }}
        >
          {user.role}
        </Badge>
      </HStack>
    </Box>
  );
}

// ── Admin Dashboard ───────────────────────────────────────────────────────────
function AdminDashboard({ data, loading }) {
  const navigate = useNavigate();
  const cardBg     = useColorModeValue("white", "gray.800");
  const borderCol  = useColorModeValue("gray.100", "gray.700");
  const textColor  = useColorModeValue("#1E293B", "white");
  const subColor   = useColorModeValue("#64748B", "#94A3B8");
  const axisColor  = useColorModeValue("#94A3B8", "#475569");
  const gridColor  = useColorModeValue("#E2E8F0", "#1E293B");
  const tooltipBg  = useColorModeValue("#ffffff", "#1e293b");
  const tooltipBorder = useColorModeValue("#e2e8f0", "#334155");

  const revenue = useMemo(
    () => data.orders.reduce((s, o) => s + parseFloat(o.total_amount || 0), 0),
    [data.orders]
  );
  const pendingOrders  = data.orders.filter((o) => o.status === "PENDING").length;
  const confirmedOrders = data.orders.filter((o) => o.status === "CONFIRMED").length;
  const todayStr       = new Date().toISOString().split("T")[0];
  const todayRevenue   = useMemo(
    () => data.orders
      .filter((o) => (o.order_date || "").startsWith(todayStr))
      .reduce((s, o) => s + parseFloat(o.total_amount || 0), 0),
    [data.orders, todayStr]
  );
  const monthlyRevData = useMemo(() => revenueByMonth(data.orders), [data.orders]);
  const statusData     = useMemo(() => ordersByStatus(data.orders), [data.orders]);
  const recentOrders   = data.orders.slice(0, 6);

  const secondaryKpis = [
    { label: "Products",        value: data.products,  icon: FiPackage,   color: "#4CAF1A", path: "/products" },
    { label: "Active Suppliers", value: data.suppliers, icon: FiTruck,     color: "#8E44AD", path: "/suppliers" },
    { label: "Raw Materials",   value: data.materials, icon: GiHerbsBundle, color: "#00A86B", path: "/raw-materials" },
    { label: "Today Revenue",   value: formatLKR(todayRevenue), icon: FiActivity, color: "#0288D1", path: "/orders" },
  ];

  return (
    <VStack align="stretch" spacing={5}>
      {/* Primary KPIs */}
      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={4}>
        <StatCard label="Total Revenue" value={formatLKR(revenue)}
          hint="All-time order revenue" icon={FiDollarSign} color="#00897B"
          loading={loading} onClick={() => navigate("/orders")} />
        <StatCard label="Open Orders" value={loading ? "—" : pendingOrders + confirmedOrders}
          hint={`${pendingOrders} pending · ${confirmedOrders} confirmed`}
          icon={FiShoppingCart} color="#FB8C00" loading={loading}
          alert={pendingOrders > 10} onClick={() => navigate("/orders")} />
        <StatCard label="Active Production" value={loading ? "—" : data.activeBatches}
          hint="Batches in pipeline" icon={GiFactory} color="#3F51B5"
          loading={loading} onClick={() => navigate("/production")} />
        <StatCard label="Low Stock Alerts" value={loading ? "—" : data.lowStock}
          hint={data.lowStock > 0 ? "Reorder required" : "All materials OK"}
          icon={FiAlertTriangle} color={data.lowStock > 0 ? "#E74C3C" : "#4CAF1A"}
          loading={loading} alert={data.lowStock > 0} onClick={() => navigate("/raw-materials")} />
      </SimpleGrid>

      {/* Secondary KPIs */}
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

      {/* Charts */}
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
              <Line type="monotone" dataKey="revenue" stroke="#4CAF1A" strokeWidth={2.5}
                dot={{ fill: "#4CAF1A", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Order Distribution" subtitle="Orders by current status">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={statusData} layout="vertical">
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} width={80} />
              <Tooltip
                contentStyle={{
                  background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                  borderRadius: "10px", color: textColor, fontSize: "12px",
                }}
              />
              <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={22}>
                {statusData.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </SimpleGrid>

      {/* Recent orders + Quick actions */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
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
              <Flex justify="center" py={6}><Spinner color="#4CAF1A" /></Flex>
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
                  <Text fontSize="sm" fontWeight="600" color="#4CAF1A">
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

        <Box>
          <Text fontWeight="700" fontSize="sm" color={textColor} mb={3}>Quick Actions</Text>
          <SimpleGrid columns={2} spacing={3}>
            <QuickActionBtn label="New Order"    icon={FiPlus}       path="/orders"       color="#FB8C00" description="Create customer order" />
            <QuickActionBtn label="Start Batch"  icon={GiFactory}    path="/production"   color="#3F51B5" description="Begin production run" />
            <QuickActionBtn label="AI Forecast"  icon={FiTrendingUp} path="/predictions"  color="#6A1B9A" description="Demand prediction" />
            <QuickActionBtn label="Reports"      icon={FiBarChart2}  path="/reports"      color="#00897B" description="Analytics & exports" />
            <QuickActionBtn label="Suppliers"    icon={FiTruck}      path="/suppliers"    color="#8E44AD" description="Manage suppliers" />
            <QuickActionBtn label="Raw Materials" icon={GiHerbsBundle} path="/raw-materials" color="#00A86B" description="Inventory overview" />
          </SimpleGrid>
        </Box>
      </SimpleGrid>
    </VStack>
  );
}

// ── Production Staff Dashboard ────────────────────────────────────────────────
function ProductionDashboard({ data, loading }) {
  const navigate  = useNavigate();
  const cardBg    = useColorModeValue("white", "gray.800");
  const borderCol = useColorModeValue("gray.100", "gray.700");
  const textColor = useColorModeValue("#1E293B", "white");
  const subColor  = useColorModeValue("#64748B", "#94A3B8");
  const itemBg    = useColorModeValue("#F8FAFC", "#1A2744");

  const STAGE_COLORS = {
    MIXING: "#3F51B5", COOKING: "#D4A53A", PACKAGING: "#4CAF1A", QC: "#E74C3C",
  };
  const activeBatches = data.batches.filter(
    (b) => !["COMPLETED", "CANCELLED"].includes(b.stage)
  );
  const todayStr     = new Date().toISOString().split("T")[0];
  const completedToday = data.batches.filter(
    (b) => b.stage === "COMPLETED" && (b.completed_at || "").startsWith(todayStr)
  ).length;
  const lowMaterials = data.rawMaterials.filter((m) => m.is_low_stock);

  const stageCounts = ["MIXING", "COOKING", "PACKAGING", "QC"].map((s) => ({
    stage: s,
    label: s === "QC" ? "Quality Check" : s[0] + s.slice(1).toLowerCase(),
    count: data.batches.filter((b) => b.stage === s).length,
    color: STAGE_COLORS[s],
  }));

  return (
    <VStack align="stretch" spacing={5}>
      {/* KPI row */}
      <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={4}>
        <StatCard label="Active Batches" value={activeBatches.length}
          hint="Currently in pipeline" icon={GiFactory} color="#3F51B5"
          loading={loading} onClick={() => navigate("/production")} />
        <StatCard label="Low Stock Alerts" value={lowMaterials.length}
          hint={lowMaterials.length > 0 ? "Materials need reorder" : "All materials OK"}
          icon={FiAlertTriangle}
          color={lowMaterials.length > 0 ? "#E74C3C" : "#4CAF1A"}
          loading={loading} alert={lowMaterials.length > 0}
          onClick={() => navigate("/raw-materials")} />
        <StatCard label="Completed Today" value={completedToday}
          hint="Batches finished today" icon={FiCheckCircle} color="#4CAF1A"
          loading={loading} onClick={() => navigate("/production")} />
      </SimpleGrid>

      {/* Pipeline stage overview */}
      <Box bg={cardBg} borderRadius="xl" borderWidth="1px" borderColor={borderCol}
        boxShadow="sm" p={5}>
        <Text fontWeight="700" fontSize="sm" color={textColor} mb={4}>
          Production Pipeline
        </Text>
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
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

      {/* Active batches + Low stock */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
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
            <VStack align="stretch" spacing={2} mt={2}>
              {activeBatches.slice(0, 5).map((b) => (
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
            </VStack>
          )}
        </ChartCard>

        <ChartCard title="Critical Stock Levels"
          subtitle="Raw materials below reorder threshold"
          extra={
            <Button size="xs" variant="ghost" colorScheme="red"
              onClick={() => navigate("/raw-materials")}>Reorder</Button>
          }>
          {loading ? (
            <Flex justify="center" py={6}><Spinner color="#E74C3C" /></Flex>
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

      {/* Quick actions */}
      <Box>
        <Text fontWeight="700" fontSize="sm" color={textColor} mb={3}>Quick Actions</Text>
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
          <QuickActionBtn label="Start Batch"   icon={GiFactory}    path="/production"   color="#3F51B5" description="Begin production" />
          <QuickActionBtn label="Raw Materials"  icon={GiHerbsBundle} path="/raw-materials" color="#00A86B" description="Inventory check" />
          <QuickActionBtn label="Products"       icon={FiPackage}    path="/products"     color="#4CAF1A" description="Finished goods" />
          <QuickActionBtn label="Reports"        icon={FiBarChart2}  path="/reports"      color="#6A1B9A" description="Production analytics" />
        </SimpleGrid>
      </Box>
    </VStack>
  );
}

// ── Order Manager Dashboard ───────────────────────────────────────────────────
function OrderDashboard({ data, loading }) {
  const navigate  = useNavigate();
  const cardBg    = useColorModeValue("white", "gray.800");
  const borderCol = useColorModeValue("gray.100", "gray.700");
  const textColor = useColorModeValue("#1E293B", "white");
  const subColor  = useColorModeValue("#64748B", "#94A3B8");
  const itemBg    = useColorModeValue("#F8FAFC", "#1A2744");
  const axisColor = useColorModeValue("#94A3B8", "#475569");
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const tooltipBg = useColorModeValue("#ffffff", "#1e293b");
  const tooltipBorder = useColorModeValue("#e2e8f0", "#334155");

  const pending      = data.orders.filter((o) => o.status === "PENDING").length;
  const confirmed    = data.orders.filter((o) => o.status === "CONFIRMED").length;
  const delivered    = data.orders.filter((o) => o.status === "DELIVERED").length;
  const totalRevenue = data.orders.reduce((s, o) => s + parseFloat(o.total_amount || 0), 0);
  const avgOrder     = data.orders.length > 0 ? totalRevenue / data.orders.length : 0;
  const statusData   = useMemo(() => ordersByStatus(data.orders), [data.orders]);
  const recentOrders = data.orders.slice(0, 8);

  return (
    <VStack align="stretch" spacing={5}>
      {/* KPI row */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4}>
        <StatCard label="Pending Orders" value={pending}
          hint="Awaiting confirmation" icon={FiClock} color="#FB8C00"
          loading={loading} alert={pending > 5} onClick={() => navigate("/orders")} />
        <StatCard label="Confirmed" value={confirmed}
          hint="Processing / Shipping" icon={FiCheckCircle} color="#3F51B5"
          loading={loading} onClick={() => navigate("/orders")} />
        <StatCard label="Total Revenue" value={formatLKR(totalRevenue)}
          hint={`${delivered} orders delivered`} icon={FiDollarSign} color="#00897B"
          loading={loading} />
        <StatCard label="Avg Order Value" value={formatLKR(avgOrder)}
          hint="Per order average" icon={FiActivity} color="#4CAF1A"
          loading={loading} />
      </SimpleGrid>

      {/* Charts + recent orders */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
        <ChartCard title="Orders by Status" subtitle="Current order distribution">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={statusData}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                  borderRadius: "10px", color: textColor, fontSize: "12px",
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={45}>
                {statusData.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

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
                  <Text fontSize="xs" fontWeight="600" color="#4CAF1A">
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
      </SimpleGrid>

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
          <QuickActionBtn label="Products"    icon={FiPackage}    path="/products" color="#4CAF1A" description="Check availability" />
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
    suppliers: "—", lowStock: 0, batches: [], rawMaterials: [], productsList: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const isAdmin = user.role === "Admin";
        const isProd  = user.role === "Production Staff";
        const isOrder = user.role === "Order Manager";

        if (isAdmin) {
          const [oRes, mRes, pRes, bRes, sRes] = await Promise.all([
            ordersApi.list(),
            rawMaterialsApi.list(),
            productsApi.list(),
            productionApi.list(),
            suppliersApi.list(),
          ]);
          const batches = bRes.data;
          setData({
            orders:       oRes.data,
            materials:    mRes.data.length,
            activeBatches: batches.filter((b) => !["COMPLETED", "CANCELLED"].includes(b.stage)).length,
            products:     pRes.data.length,
            suppliers:    sRes.data.filter((s) => s.is_active).length,
            lowStock:     mRes.data.filter((m) => m.is_low_stock).length,
            batches,
            rawMaterials: mRes.data,
            productsList: pRes.data,
          });
        } else if (isProd) {
          const [mRes, bRes, pRes] = await Promise.all([
            rawMaterialsApi.list(),
            productionApi.list(),
            productsApi.list(),
          ]);
          const batches = bRes.data;
          setData({
            orders: [], materials: mRes.data.length,
            activeBatches: batches.filter((b) => !["COMPLETED", "CANCELLED"].includes(b.stage)).length,
            products: pRes.data.length, suppliers: "—",
            lowStock: mRes.data.filter((m) => m.is_low_stock).length,
            batches, rawMaterials: mRes.data, productsList: pRes.data,
          });
        } else if (isOrder) {
          const [oRes, pRes] = await Promise.all([
            ordersApi.list(),
            productsApi.list(),
          ]);
          setData({
            orders: oRes.data, materials: "—", activeBatches: 0,
            products: pRes.data.length, suppliers: "—", lowStock: 0,
            batches: [], rawMaterials: [], productsList: pRes.data,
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
    Admin:            <AdminDashboard      data={data} loading={loading} />,
    "Production Staff": <ProductionDashboard data={data} loading={loading} />,
    "Order Manager":  <OrderDashboard     data={data} loading={loading} />,
  }[user.role] || <AdminDashboard data={data} loading={loading} />;

  return (
    <VStack align="stretch" spacing={6}>
      <WelcomeBanner user={user} />
      {roleSection}
    </VStack>
  );
}
