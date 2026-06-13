import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Text, VStack, HStack, SimpleGrid, Flex, Spinner,
  Stat, StatLabel, StatNumber, StatHelpText, StatArrow,
  Badge, Select, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Tabs, TabList, TabPanels, Tab, TabPanel, Icon, Progress,
} from "@chakra-ui/react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";
import { FiTrendingUp, FiPackage, FiTruck, FiAlertTriangle, FiBarChart2 } from "react-icons/fi";
import { reportsApi } from "../../api/reports";

const COLORS = [
  "#4CAF1A","#002B6B","#D4A53A","#E53E3E","#805AD5",
  "#DD6B20","#319795","#2B6CB0","#C05621","#2F855A",
];

function KpiCard({ label, value, sub, icon: Ic, color, arrow, pct }) {
  return (
    <Box bg="white" borderRadius="xl" p={4} boxShadow="sm"
      borderLeftWidth={4} borderLeftColor={color}>
      <HStack justify="space-between">
        <Stat>
          <StatLabel color="gray.500" fontSize="xs">{label}</StatLabel>
          <StatNumber fontSize="2xl" color="gray.800">{value}</StatNumber>
          {sub && (
            <StatHelpText mb={0}>
              {arrow && <StatArrow type={arrow} />}{sub}
            </StatHelpText>
          )}
        </Stat>
        <Flex w={10} h={10} align="center" justify="center"
          bg={color + "18"} borderRadius="lg">
          <Icon as={Ic} color={color} boxSize={5} />
        </Flex>
      </HStack>
      {pct !== undefined && (
        <Progress mt={2} value={pct} size="xs" colorScheme="green" borderRadius="full" />
      )}
    </Box>
  );
}

function StatusBadge({ status }) {
  const map = { OK: "green", LOW: "orange", OUT: "red" };
  return <Badge colorScheme={map[status] || "gray"}>{status}</Badge>;
}

export default function ReportsPage() {
  const [overview, setOverview]   = useState(null);
  const [sales, setSales]         = useState(null);
  const [inventory, setInventory] = useState(null);
  const [suppliers, setSuppliers] = useState(null);
  const [accuracy, setAccuracy]   = useState(null);
  const [months, setMonths]       = useState(12);
  const [loading, setLoading]     = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, sl, inv, sup, acc] = await Promise.all([
        reportsApi.overview(),
        reportsApi.salesTrend(months),
        reportsApi.inventoryStatus(),
        reportsApi.supplierPerformance(),
        reportsApi.predictionAccuracy(),
      ]);
      setOverview(ov.data);
      setSales(sl.data);
      setInventory(inv.data);
      setSuppliers(sup.data);
      setAccuracy(acc.data);
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => { load(); }, [load]);

  if (loading || !overview) {
    return (
      <Flex justify="center" align="center" minH="300px">
        <Spinner size="xl" color="spice.500" />
      </Flex>
    );
  }

  const orderGrowth = overview.last_month_orders > 0
    ? ((overview.this_month_orders - overview.last_month_orders) / overview.last_month_orders * 100).toFixed(1)
    : null;

  // Top 5 products for pie chart
  const pieData = (sales?.top_products || []).map((p, i) => ({
    name: p.name.length > 16 ? p.name.slice(0, 14) + "…" : p.name,
    value: p.qty,
    fill: COLORS[i % COLORS.length],
  }));

  return (
    <VStack align="stretch" spacing={6}>
      {/* Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg">Reports & Analytics</Heading>
          <Text color="gray.500">Paradise Spices performance overview</Text>
        </Box>
        <HStack>
          <Text fontSize="sm" color="gray.500">Sales period:</Text>
          <Select size="sm" w="120px" value={months}
            onChange={e => setMonths(Number(e.target.value))} focusBorderColor="#4CAF1A">
            <option value={3}>3 months</option>
            <option value={6}>6 months</option>
            <option value={12}>12 months</option>
            <option value={24}>24 months</option>
          </Select>
        </HStack>
      </Flex>

      {/* KPI cards */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <KpiCard label="This Month Orders" value={overview.this_month_orders}
          sub={orderGrowth ? `${orderGrowth > 0 ? "+" : ""}${orderGrowth}% vs last month` : ""}
          arrow={orderGrowth > 0 ? "increase" : "decrease"}
          icon={FiBarChart2} color="#4CAF1A" />
        <KpiCard label="Units Shipped" value={overview.this_month_qty.toLocaleString()}
          icon={FiPackage} color="#002B6B" />
        <KpiCard label="Low Stock Materials" value={overview.low_stock_materials}
          sub={`of ${overview.total_materials} total`}
          icon={FiAlertTriangle} color={overview.low_stock_materials > 0 ? "#E53E3E" : "#4CAF1A"} />
        <KpiCard label="Pending Orders" value={overview.pending_orders}
          icon={FiTruck} color="#D4A53A" />
      </SimpleGrid>

      {/* Tabs */}
      <Tabs colorScheme="spice" variant="enclosed">
        <TabList>
          <Tab fontSize="sm">Sales Trend</Tab>
          <Tab fontSize="sm">Top Products</Tab>
          <Tab fontSize="sm">Inventory</Tab>
          <Tab fontSize="sm">Suppliers</Tab>
          <Tab fontSize="sm">Prediction Accuracy</Tab>
        </TabList>

        <TabPanels>
          {/* ── Sales Trend ── */}
          <TabPanel px={0}>
            <Box bg="white" borderRadius="xl" p={5} boxShadow="sm">
              <Heading size="sm" mb={4}>Monthly Sales Volume (units)</Heading>
              {sales?.chart_data?.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={sales.chart_data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    {(sales.products || []).slice(0, 6).map((p, i) => (
                      <Line key={p} type="monotone" dataKey={p}
                        stroke={COLORS[i % COLORS.length]} strokeWidth={2}
                        dot={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Text color="gray.400" textAlign="center" py={10}>No sales data available.</Text>
              )}
            </Box>
          </TabPanel>

          {/* ── Top Products (Pie + Bar) ── */}
          <TabPanel px={0}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
              <Box bg="white" borderRadius="xl" p={5} boxShadow="sm">
                <Heading size="sm" mb={4}>Top 5 Products by Volume</Heading>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name"
                      cx="50%" cy="50%" outerRadius={90} label={({ name }) => name}>
                      {pieData.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip formatter={v => [`${v} units`]} />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
              <Box bg="white" borderRadius="xl" p={5} boxShadow="sm">
                <Heading size="sm" mb={4}>Top 5 Products — Bar</Heading>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={sales?.top_products || []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={v => [`${v} units`]} />
                    <Bar dataKey="qty" fill="#4CAF1A" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </SimpleGrid>
          </TabPanel>

          {/* ── Inventory Status ── */}
          <TabPanel px={0}>
            <Box bg="white" borderRadius="xl" boxShadow="sm" overflow="hidden">
              <Box p={4} borderBottomWidth="1px">
                <Heading size="sm">Raw Material Stock Levels</Heading>
                <HStack mt={1} spacing={4}>
                  {["OK","LOW","OUT"].map(s => (
                    <HStack key={s} spacing={1}>
                      <StatusBadge status={s} />
                      <Text fontSize="xs" color="gray.500">
                        {(inventory?.raw_materials || []).filter(m => m.status === s).length}
                      </Text>
                    </HStack>
                  ))}
                </HStack>
              </Box>
              <TableContainer maxH="400px" overflowY="auto">
                <Table size="sm" variant="simple">
                  <Thead bg="#F1F5F9" position="sticky" top={0}>
                    <Tr>
                      <Th color="#475569">Material</Th>
                      <Th color="#475569" isNumeric>Stock</Th>
                      <Th color="#475569" isNumeric>Reorder</Th>
                      <Th color="#475569">Unit</Th>
                      <Th color="#475569">Status</Th>
                      <Th color="#475569">Level</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(inventory?.raw_materials || []).map(m => (
                      <Tr key={m.name} _hover={{ bg: "gray.50" }}>
                        <Td fontWeight="medium">{m.name}</Td>
                        <Td isNumeric>{m.current_stock.toLocaleString()}</Td>
                        <Td isNumeric>{m.reorder_level.toLocaleString()}</Td>
                        <Td color="gray.500">{m.unit}</Td>
                        <Td><StatusBadge status={m.status} /></Td>
                        <Td w="120px">
                          <Progress value={Math.min(m.pct, 100)} size="xs"
                            colorScheme={m.status === "OK" ? "green" : m.status === "LOW" ? "orange" : "red"}
                            borderRadius="full" />
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            </Box>
          </TabPanel>

          {/* ── Supplier Performance ── */}
          <TabPanel px={0}>
            <VStack spacing={4} align="stretch">
              <Box bg="white" borderRadius="xl" boxShadow="sm" overflow="hidden">
                <Box p={4} borderBottomWidth="1px">
                  <Heading size="sm">Supplier Ranking</Heading>
                </Box>
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg="#F1F5F9">
                      <Tr>
                        <Th color="#475569">Supplier</Th>
                        <Th color="#475569" isNumeric>Reliability</Th>
                        <Th color="#475569" isNumeric>Avg Price (LKR)</Th>
                        <Th color="#475569" isNumeric>Materials</Th>
                        <Th color="#475569" isNumeric>In-Stock %</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(suppliers?.suppliers || []).map((s, i) => (
                        <Tr key={s.id} _hover={{ bg: "gray.50" }}>
                          <Td>
                            <HStack>
                              <Badge colorScheme="blue" variant="outline" fontSize="xs">#{i+1}</Badge>
                              <Text fontWeight="medium">{s.name}</Text>
                            </HStack>
                          </Td>
                          <Td isNumeric>
                            <Badge colorScheme={s.reliability_score >= 8.5 ? "green" : s.reliability_score >= 7.5 ? "yellow" : "red"}>
                              {s.reliability_score}
                            </Badge>
                          </Td>
                          <Td isNumeric>{s.avg_price_lkr.toLocaleString()}</Td>
                          <Td isNumeric>{s.materials_supplied}</Td>
                          <Td isNumeric>
                            <HStack justify="flex-end" spacing={2}>
                              <Text>{s.availability_pct}%</Text>
                              <Progress value={s.availability_pct} w="60px" size="xs"
                                colorScheme="green" borderRadius="full" />
                            </HStack>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>

              <Box bg="white" borderRadius="xl" boxShadow="sm" overflow="hidden">
                <Box p={4} borderBottomWidth="1px">
                  <Heading size="sm">Best Price per Material</Heading>
                </Box>
                <TableContainer maxH="300px" overflowY="auto">
                  <Table size="sm" variant="simple">
                    <Thead bg="#F1F5F9" position="sticky" top={0}>
                      <Tr>
                        <Th color="#475569">Material</Th>
                        <Th color="#475569">Best Supplier</Th>
                        <Th color="#475569" isNumeric>Price (LKR)</Th>
                        <Th color="#475569">Unit</Th>
                        <Th color="#475569">Availability</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(suppliers?.best_prices || []).map(bp => (
                        <Tr key={bp.material} _hover={{ bg: "gray.50" }}>
                          <Td fontWeight="medium">{bp.material}</Td>
                          <Td>{bp.supplier}</Td>
                          <Td isNumeric>{bp.price.toLocaleString()}</Td>
                          <Td color="gray.500">{bp.unit}</Td>
                          <Td>
                            <Badge colorScheme={bp.availability === "IN_STOCK" ? "green" : bp.availability === "LIMITED" ? "yellow" : "red"} fontSize="xs">
                              {bp.availability}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>
            </VStack>
          </TabPanel>

          {/* ── Prediction Accuracy ── */}
          <TabPanel px={0}>
            <Box bg="white" borderRadius="xl" p={5} boxShadow="sm">
              <HStack justify="space-between" mb={4}>
                <Heading size="sm">Predicted vs Actual Demand</Heading>
                {accuracy?.overall_mape !== null && accuracy?.overall_mape !== undefined && (
                  <Badge colorScheme={accuracy.overall_mape < 20 ? "green" : accuracy.overall_mape < 35 ? "yellow" : "red"} fontSize="sm" px={3} py={1}>
                    Overall MAPE: {accuracy.overall_mape}%
                  </Badge>
                )}
              </HStack>
              {accuracy?.rows?.length > 0 ? (
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg="#F1F5F9">
                      <Tr>
                        <Th color="#475569">Product</Th>
                        <Th color="#475569">Period</Th>
                        <Th color="#475569" isNumeric>Predicted</Th>
                        <Th color="#475569" isNumeric>Actual</Th>
                        <Th color="#475569" isNumeric>MAPE %</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {accuracy.rows.map((r, i) => (
                        <Tr key={i} _hover={{ bg: "gray.50" }}>
                          <Td fontWeight="medium">{r.product}</Td>
                          <Td color="gray.500">{r.label}</Td>
                          <Td isNumeric>{r.predicted?.toLocaleString() ?? "—"}</Td>
                          <Td isNumeric>{r.actual?.toLocaleString() ?? "—"}</Td>
                          <Td isNumeric>
                            {r.mape !== null && r.mape !== undefined ? (
                              <Badge colorScheme={r.mape < 20 ? "green" : r.mape < 35 ? "yellow" : "red"} fontSize="xs">
                                {r.mape}%
                              </Badge>
                            ) : "—"}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              ) : (
                <Text color="gray.400" textAlign="center" py={8}>
                  No prediction vs actual comparisons yet. Record actual quantities in the Predictions module.
                </Text>
              )}
            </Box>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </VStack>
  );
}
