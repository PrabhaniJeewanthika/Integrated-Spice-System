import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  VStack, HStack, Text, Badge, Spinner, Flex, Divider, Progress,
  Select, FormControl, FormLabel, NumberInput, NumberInputField,
  Alert, AlertIcon, AlertDescription, AlertTitle, useToast, IconButton,
  SimpleGrid, Tooltip, useColorModeValue, Center, Tabs, TabList,
  Tab, TabPanels, TabPanel, Tag, TagLabel, Checkbox, CheckboxGroup,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure, Input,
  Accordion, AccordionItem, AccordionButton, AccordionPanel,
  AccordionIcon, Stat, StatLabel, StatNumber, StatHelpText,
} from "@chakra-ui/react";
import {
  FiAlertTriangle, FiAlertCircle, FiCheckCircle, FiPackage,
  FiShoppingCart, FiRefreshCw, FiDownload, FiPlay, FiTruck,
  FiBarChart2, FiClock, FiThermometer, FiArrowDown, FiArrowUp,
  FiTarget, FiFilter, FiInfo, FiZap,
} from "react-icons/fi";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip,
  CartesianGrid, Cell, LabelList,
} from "recharts";
import { predictionsApi } from "../../api/predictions";
import { purchasesApi } from "../../api/purchases";

// ── Constants ─────────────────────────────────────────────────────────────────
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const CURRENT_YEAR  = new Date().getFullYear();
const YEARS         = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1];
const CATEGORY_COLORS = {
  whole_spice: "#8B5CF6", ground_spice: "#F97316", herb: "#22C55E",
  seed: "#06B6D4", blend: "#3B82F6", additive: "#F59E0B",
  packaging: "#94A3B8", other: "#6B7280",
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function coverageColor(pct) {
  if (pct >= 100) return "green";
  if (pct >= 60)  return "orange";
  return "red";
}
function coverageLabel(pct) {
  if (pct >= 100) return "Sufficient";
  if (pct >= 60)  return "Low";
  return "Critical";
}
function feasibilityColor(val, min) {
  if (val === null || val === undefined) return "gray";
  if (min > 0 && val >= min * 2) return "green";
  if (min > 0 && val >= min)     return "blue";
  if (val > 0)                   return "orange";
  return "red";
}

function SummaryCard({ label, value, icon: Icon, color, sub }) {
  const bg     = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("gray.100", "gray.700");
  return (
    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
      p={4} boxShadow="sm" borderTopWidth="3px" borderTopColor={`${color}.400`}>
      <Flex justify="space-between" align="flex-start">
        <Box>
          <Text fontSize="10px" fontWeight="700" color="gray.500"
            textTransform="uppercase" letterSpacing="wide">{label}</Text>
          <Text fontSize="2xl" fontWeight="800" color={`${color}.500`} mt={0.5}>{value}</Text>
          {sub && <Text fontSize="xs" color="gray.400" mt={0.5}>{sub}</Text>}
        </Box>
        <Center w="36px" h="36px" borderRadius="lg" bg={`${color}.50`}>
          <Box as={Icon} color={`${color}.500`} size="18px" />
        </Center>
      </Flex>
    </Box>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function SupplyPredictionPage() {
  // Supply plan
  const [planForm,    setPlanForm]    = useState({ year: CURRENT_YEAR, month: new Date().getMonth() + 1 });
  const [plan,        setPlan]        = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [planFilter,  setPlanFilter]  = useState("all");

  // Purchase recommendations
  const [selectedMats, setSelectedMats] = useState({});  // { material_id: { qty, unitPrice } }
  const [creatingPOs,  setCreatingPOs]  = useState(false);
  const [createdPOs,   setCreatedPOs]   = useState(null);
  const poModal = useDisclosure();

  // Alerts
  const [alerts,        setAlerts]        = useState(null);
  const [loadingAlerts, setLoadingAlerts] = useState(false);

  // Feasibility
  const [feasibility,    setFeasibility]    = useState(null);
  const [loadingFeas,    setLoadingFeas]    = useState(false);
  const [feasSearch,     setFeasSearch]     = useState("");

  const [tabIndex, setTabIndex] = useState(0);
  const toast = useToast();

  // Colors
  const bg        = useColorModeValue("white", "#1E293B");
  const panelBg   = useColorModeValue("gray.50", "#0F172A");
  const border    = useColorModeValue("gray.100", "gray.700");
  const theadBg   = useColorModeValue("#F8FAFC", "#0F172A");
  const rowHover  = useColorModeValue("gray.50", "#1a2744");
  const nameColor = useColorModeValue("gray.800", "gray.100");
  const muted     = useColorModeValue("gray.500", "gray.400");
  const thColor   = useColorModeValue("gray.500", "gray.400");
  const axisColor = useColorModeValue("#94A3B8", "#475569");
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const tooltipBg  = useColorModeValue("#ffffff", "#1e293b");
  const tooltipBdr = useColorModeValue("#e2e8f0", "#334155");
  const selRowBg   = useColorModeValue("blue.50", "#1a2744");

  // ── Load alerts on mount ──────────────────────────────────────────────────
  const loadAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    try {
      const { data } = await predictionsApi.materialAlerts();
      setAlerts(data);
    } catch {
      toast({ title: "Failed to load alerts", status: "error", duration: 3000 });
    } finally { setLoadingAlerts(false); }
  }, [toast]);

  const loadFeasibility = useCallback(async () => {
    setLoadingFeas(true);
    try {
      const { data } = await predictionsApi.productionFeasibility();
      setFeasibility(data);
    } catch {
      toast({ title: "Failed to load feasibility data", status: "error", duration: 3000 });
    } finally { setLoadingFeas(false); }
  }, [toast]);

  useEffect(() => { loadAlerts(); }, [loadAlerts]);

  useEffect(() => {
    if (tabIndex === 3 && !feasibility) loadFeasibility();
  }, [tabIndex, feasibility, loadFeasibility]);

  // ── Supply Plan ───────────────────────────────────────────────────────────
  async function runSupplyPlan() {
    setLoadingPlan(true); setPlan(null); setSelectedMats({}); setCreatedPOs(null);
    try {
      const { data } = await predictionsApi.supplyPlan(planForm.year, planForm.month);
      setPlan(data);
      if (data.products_forecasted === 0) {
        toast({
          title: "No predictions found for this period",
          description: `Run demand predictions for ${MONTHS[planForm.month - 1]} ${planForm.year} first.`,
          status: "warning", duration: 6000,
        });
      }
    } catch {
      toast({ title: "Supply plan failed", status: "error", duration: 3000 });
    } finally { setLoadingPlan(false); }
  }

  // ── Purchase Recommendations ──────────────────────────────────────────────
  function toggleMaterial(mat) {
    setSelectedMats(prev => {
      if (prev[mat.material_id]) {
        const n = { ...prev }; delete n[mat.material_id]; return n;
      }
      return {
        ...prev,
        [mat.material_id]: {
          quantity:   mat.shortfall,
          unit_price: mat.unit_price || 0,
          supplier_id: mat.recommended_supplier_id,
          supplier_name: mat.recommended_supplier_name,
          material_name: mat.material_name,
          material_unit: mat.material_unit,
        },
      };
    });
  }

  function selectAllShortfall() {
    if (!plan) return;
    const shortfalls = plan.materials.filter(m => m.shortfall > 0 && m.recommended_supplier_id);
    const next = {};
    shortfalls.forEach(mat => {
      next[mat.material_id] = {
        quantity:      mat.shortfall,
        unit_price:    mat.unit_price || 0,
        supplier_id:   mat.recommended_supplier_id,
        supplier_name: mat.recommended_supplier_name,
        material_name: mat.material_name,
        material_unit: mat.material_unit,
      };
    });
    setSelectedMats(next);
  }

  function updateFieldForMat(matId, field, value) {
    setSelectedMats(prev => ({
      ...prev,
      [matId]: { ...prev[matId], [field]: Number(value) },
    }));
  }

  // Group selected materials by supplier for PO creation
  const poGroups = Object.entries(selectedMats).reduce((acc, [matId, data]) => {
    const sid = data.supplier_id;
    if (!sid) return acc;
    if (!acc[sid]) acc[sid] = { supplier_id: sid, supplier_name: data.supplier_name, items: [] };
    acc[sid].items.push({ material_id: parseInt(matId), ...data });
    return acc;
  }, {});

  async function createPurchaseOrders() {
    const items = Object.entries(selectedMats)
      .filter(([, d]) => d.supplier_id && d.quantity > 0)
      .map(([matId, d]) => ({
        material_id: parseInt(matId),
        quantity:    d.quantity,
        unit_price:  d.unit_price || 0,
        supplier_id: d.supplier_id,
      }));

    if (!items.length) {
      toast({ title: "No items selected", status: "warning", duration: 2000 }); return;
    }
    setCreatingPOs(true);
    try {
      const { data } = await purchasesApi.fromSupplyPlan({
        year: plan?.year, month: plan?.month, items,
      });
      setCreatedPOs(data);
      poModal.onOpen();
      toast({
        title: `${data.created} Purchase Order${data.created !== 1 ? "s" : ""} created`,
        status: "success", duration: 3000,
      });
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "PO creation failed", status: "error", duration: 4000 });
    } finally { setCreatingPOs(false); }
  }

  function exportPlanCSV() {
    if (!plan) return;
    const header = "Material,Unit,Category,Required,In Stock,Shortfall,Coverage%,Supplier";
    const rows = plan.materials.map(m =>
      `"${m.material_name}",${m.material_unit},${m.category},${m.total_required},${m.current_stock},${m.shortfall},${m.coverage_pct},"${m.recommended_supplier_name || '—'}"`
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `supply-plan-${plan.year}-${plan.month}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  // ── Derived ───────────────────────────────────────────────────────────────
  const filteredMaterials = plan?.materials.filter(m => {
    if (planFilter === "shortfall")  return m.shortfall > 0;
    if (planFilter === "sufficient") return m.shortfall === 0;
    if (planFilter === "overstock")  return m.overstock > 0;
    return true;
  }) || [];

  const alertTotal = alerts
    ? (alerts.summary.low_stock_count + alerts.summary.safety_breach_count +
       alerts.summary.overstock_count + alerts.summary.expiring_count)
    : 0;

  const filteredFeas = (feasibility || []).filter(p =>
    !feasSearch || p.product_name.toLowerCase().includes(feasSearch.toLowerCase())
  );

  const tooltipStyle = {
    contentStyle: { background: tooltipBg, border: `1px solid ${tooltipBdr}`, borderRadius: "10px", fontSize: "12px" },
  };

  return (
    <VStack align="stretch" spacing={0}>
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <Flex justify="space-between" align="flex-end" wrap="wrap" gap={3} mb={5}>
        <Box>
          <Text fontSize="2xl" fontWeight="800" color={nameColor}>Supply Prediction</Text>
          <Text color={muted} fontSize="sm" mt={0.5}>
            Material planning · Purchase recommendations · Stock health · Production feasibility
          </Text>
        </Box>
        {alertTotal > 0 && (
          <Badge colorScheme="red" borderRadius="full" px={3} py={1} fontSize="sm">
            {alertTotal} active alert{alertTotal !== 1 ? "s" : ""}
          </Badge>
        )}
      </Flex>

      {/* ── Quick alert bar ───────────────────────────────────────────── */}
      {alerts && alertTotal > 0 && (
        <Alert status="warning" borderRadius="xl" mb={5} variant="left-accent">
          <AlertIcon />
          <Flex wrap="wrap" gap={3} align="center" flex={1}>
            <AlertTitle fontSize="sm">Stock Alerts:</AlertTitle>
            {alerts.summary.low_stock_count > 0 && (
              <Badge colorScheme="red">{alerts.summary.low_stock_count} low stock</Badge>
            )}
            {alerts.summary.safety_breach_count > 0 && (
              <Badge colorScheme="orange">{alerts.summary.safety_breach_count} safety breach</Badge>
            )}
            {alerts.summary.overstock_count > 0 && (
              <Badge colorScheme="blue">{alerts.summary.overstock_count} overstock</Badge>
            )}
            {alerts.summary.expiring_count > 0 && (
              <Badge colorScheme="yellow">{alerts.summary.expiring_count} expiring</Badge>
            )}
          </Flex>
          <Button size="xs" variant="ghost" onClick={() => setTabIndex(1)}>View →</Button>
        </Alert>
      )}

      <Tabs index={tabIndex} onChange={setTabIndex} colorScheme="blue" variant="line">
        <TabList borderBottomColor={border} mb={5}>
          {[
            { label: "Supply Plan",      icon: FiTarget },
            { label: "Alerts",           icon: FiAlertTriangle, count: alertTotal },
            { label: "Purchase Recs",    icon: FiShoppingCart },
            { label: "Production Feasibility", icon: FiZap },
          ].map((t, i) => (
            <Tab key={t.label} fontSize="sm" fontWeight="600">
              <HStack spacing={2}>
                <Box as={t.icon} />
                <Text>{t.label}</Text>
                {t.count > 0 && (
                  <Tag size="sm" colorScheme="red" borderRadius="full" variant="solid">
                    <TagLabel>{t.count}</TagLabel>
                  </Tag>
                )}
              </HStack>
            </Tab>
          ))}
        </TabList>

        <TabPanels>
          {/* ══ SUPPLY PLAN TAB ════════════════════════════════════════════ */}
          <TabPanel p={0}>
            {/* Controls */}
            <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm" mb={5}>
              <Text fontWeight="700" fontSize="sm" color={nameColor} mb={4}>Generate Supply Plan</Text>
              <Flex gap={3} wrap="wrap" align="flex-end">
                <FormControl maxW="180px">
                  <FormLabel fontSize="xs" fontWeight="600">Month</FormLabel>
                  <Select size="sm" value={planForm.month} borderRadius="lg" bg={panelBg}
                    onChange={e => setPlanForm(f => ({ ...f, month: parseInt(e.target.value) }))}>
                    {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
                  </Select>
                </FormControl>
                <FormControl maxW="120px">
                  <FormLabel fontSize="xs" fontWeight="600">Year</FormLabel>
                  <Select size="sm" value={planForm.year} borderRadius="lg" bg={panelBg}
                    onChange={e => setPlanForm(f => ({ ...f, year: parseInt(e.target.value) }))}>
                    {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                  </Select>
                </FormControl>
                <Button size="sm" colorScheme="blue" leftIcon={<FiPlay />} borderRadius="lg"
                  isLoading={loadingPlan} loadingText="Computing…" onClick={runSupplyPlan}>
                  Generate Plan
                </Button>
                {plan && (
                  <Button size="sm" variant="outline" leftIcon={<FiDownload />} borderRadius="lg"
                    onClick={exportPlanCSV}>Export CSV</Button>
                )}
              </Flex>
            </Box>

            {loadingPlan && <Flex justify="center" py={10}><Spinner color="blue.500" size="lg" /></Flex>}

            {plan && (
              <VStack align="stretch" spacing={5}>
                {/* Summary cards */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                  <SummaryCard label="Products Forecasted" value={plan.products_forecasted}
                    icon={FiPackage} color="blue" sub={plan.month_label} />
                  <SummaryCard label="Materials Required" value={plan.total_materials}
                    icon={FiBarChart2} color="purple" />
                  <SummaryCard label="Shortfalls" value={plan.shortage_count}
                    icon={FiAlertCircle} color="red" sub="need purchasing" />
                  <SummaryCard label="Sufficient" value={plan.sufficient_count}
                    icon={FiCheckCircle} color="green" sub="stock adequate" />
                </SimpleGrid>

                {/* Shortfall chart */}
                {plan.materials.some(m => m.shortfall > 0) && (
                  <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
                    <Text fontWeight="700" fontSize="sm" color={nameColor} mb={4}>
                      Top Shortfalls — {plan.month_label}
                    </Text>
                    <ResponsiveContainer width="100%" height={Math.max(160, Math.min(8, plan.materials.filter(m => m.shortfall > 0).length) * 36)}>
                      <BarChart
                        data={plan.materials.filter(m => m.shortfall > 0).slice(0, 8).map(m => ({
                          name: m.material_name.length > 16 ? m.material_name.slice(0, 14) + "…" : m.material_name,
                          shortfall: m.shortfall,
                          required:  m.total_required,
                          unit:      m.material_unit,
                        }))}
                        layout="vertical"
                        margin={{ top: 4, right: 80, bottom: 4, left: 120 }}>
                        <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                        <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis type="category" dataKey="name" width={115}
                          tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                        <RTooltip {...tooltipStyle}
                          formatter={(v, n, p) => [`${v} ${p.payload.unit}`, n === "shortfall" ? "Shortfall" : "Total Required"]} />
                        <Bar dataKey="shortfall" fill="#EF4444" radius={[0, 4, 4, 0]} maxBarSize={20}>
                          <LabelList dataKey="shortfall" position="right"
                            style={{ fontSize: "10px", fill: axisColor, fontWeight: 600 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </Box>
                )}

                {/* Materials table */}
                <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} overflow="hidden" boxShadow="sm">
                  {/* Filter bar */}
                  <Flex px={5} py={3} bg={theadBg} borderBottomWidth="1px" borderColor={border}
                    gap={2} align="center" flexWrap="wrap">
                    <Text fontWeight="700" fontSize="sm" color={nameColor} flex={1}>
                      Materials — {plan.month_label}
                    </Text>
                    {[
                      { id: "all",       label: "All",       count: plan.total_materials },
                      { id: "shortfall", label: "Shortfall", count: plan.shortage_count },
                      { id: "sufficient",label: "Sufficient",count: plan.sufficient_count },
                      { id: "overstock", label: "Overstock", count: plan.materials.filter(m => m.overstock > 0).length },
                    ].map(f => (
                      <Button key={f.id} size="xs" borderRadius="lg"
                        variant={planFilter === f.id ? "solid" : "ghost"}
                        colorScheme={planFilter === f.id ? "blue" : "gray"}
                        onClick={() => setPlanFilter(f.id)}
                        rightIcon={
                          <Tag size="sm" borderRadius="full" variant="subtle"
                            colorScheme={planFilter === f.id ? "whiteAlpha" : "gray"}>
                            <TagLabel>{f.count}</TagLabel>
                          </Tag>
                        }>{f.label}</Button>
                    ))}
                  </Flex>
                  <TableContainer maxH="520px" overflowY="auto">
                    <Table size="sm">
                      <Thead bg={theadBg} position="sticky" top={0} zIndex={1}>
                        <Tr>
                          <Th color={thColor} pl={5}>Material</Th>
                          <Th color={thColor}>Category</Th>
                          <Th color={thColor} isNumeric>Total Required</Th>
                          <Th color={thColor} isNumeric>In Stock</Th>
                          <Th color={thColor} isNumeric>Shortfall</Th>
                          <Th color={thColor}>Coverage</Th>
                          <Th color={thColor}>Best Supplier</Th>
                          <Th color={thColor}>Products</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredMaterials.map(mat => {
                          const cc = coverageColor(mat.coverage_pct);
                          return (
                            <Tr key={mat.material_id} _hover={{ bg: rowHover }}>
                              <Td pl={5}>
                                <HStack spacing={2}>
                                  <Box w="8px" h="8px" borderRadius="full" flexShrink={0}
                                    bg={CATEGORY_COLORS[mat.category] || "#94A3B8"} />
                                  <Text fontWeight="600" fontSize="sm">{mat.material_name}</Text>
                                </HStack>
                              </Td>
                              <Td>
                                <Badge colorScheme="gray" variant="subtle" borderRadius="md" fontSize="xs">
                                  {mat.category.replace("_", " ")}
                                </Badge>
                              </Td>
                              <Td isNumeric fontWeight="600" fontSize="sm">
                                {mat.total_required.toLocaleString(undefined, { maximumFractionDigits: 2 })}{" "}
                                <Text as="span" color={muted} fontWeight="normal">{mat.material_unit}</Text>
                              </Td>
                              <Td isNumeric fontSize="sm">
                                {mat.current_stock.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                              </Td>
                              <Td isNumeric>
                                {mat.shortfall > 0 ? (
                                  <Text fontWeight="700" color="red.500" fontSize="sm">
                                    −{mat.shortfall.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                  </Text>
                                ) : mat.overstock > 0 ? (
                                  <Text fontWeight="600" color="blue.400" fontSize="sm">
                                    +{mat.overstock.toFixed(2)} excess
                                  </Text>
                                ) : (
                                  <Text color="green.500" fontSize="sm">✓</Text>
                                )}
                              </Td>
                              <Td>
                                <HStack spacing={2} minW="100px">
                                  <Progress value={mat.coverage_pct} colorScheme={cc}
                                    size="xs" flex={1} borderRadius="full" />
                                  <Badge colorScheme={cc} variant="subtle" borderRadius="md" fontSize="xs" minW="52px">
                                    {mat.coverage_pct}%
                                  </Badge>
                                </HStack>
                              </Td>
                              <Td fontSize="sm">
                                {mat.recommended_supplier_name ? (
                                  <HStack spacing={1}>
                                    <Box as={FiTruck} size="11px" color={muted} />
                                    <Text>{mat.recommended_supplier_name}</Text>
                                    {mat.unit_price && (
                                      <Text color={muted} fontSize="xs">· LKR {mat.unit_price.toLocaleString()}</Text>
                                    )}
                                  </HStack>
                                ) : <Text color={muted} fontSize="xs">—</Text>}
                              </Td>
                              <Td>
                                <Tooltip
                                  label={mat.products_using.map(p => `${p.product_name}: ${p.required_qty.toFixed(1)} ${mat.material_unit}`).join("\n")}
                                  hasArrow whiteSpace="pre-line">
                                  <Badge colorScheme="purple" variant="subtle" cursor="help">
                                    {mat.products_using.length} product{mat.products_using.length !== 1 ? "s" : ""}
                                  </Badge>
                                </Tooltip>
                              </Td>
                            </Tr>
                          );
                        })}
                        {filteredMaterials.length === 0 && (
                          <Tr>
                            <Td colSpan={8} py={10} textAlign="center" color={muted}>
                              No materials match the current filter.
                            </Td>
                          </Tr>
                        )}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </Box>

                {/* Hint to switch to Recs tab */}
                {plan.shortage_count > 0 && (
                  <Alert status="info" borderRadius="xl" variant="left-accent">
                    <AlertIcon />
                    <AlertDescription fontSize="sm">
                      {plan.shortage_count} material{plan.shortage_count !== 1 ? "s" : ""} need restocking.
                      Go to <strong>Purchase Recs</strong> to create purchase orders.
                    </AlertDescription>
                    <Button size="xs" ml="auto" colorScheme="blue" onClick={() => setTabIndex(2)}>
                      Open →
                    </Button>
                  </Alert>
                )}
              </VStack>
            )}

            {!plan && !loadingPlan && (
              <Flex bg={panelBg} borderRadius="xl" borderWidth="1px" borderColor={border}
                align="center" justify="center" direction="column" gap={3} minH="200px">
                <Box as={FiTarget} size="36px" color="gray.300" />
                <Text color={muted} fontSize="sm">Select a month and click Generate Plan.</Text>
                <Text color={muted} fontSize="xs">Demand predictions must be run first for the selected period.</Text>
              </Flex>
            )}
          </TabPanel>

          {/* ══ ALERTS TAB ═════════════════════════════════════════════════ */}
          <TabPanel p={0}>
            <Flex justify="space-between" align="center" mb={4}>
              <Text fontWeight="700" fontSize="sm" color={nameColor}>Live Stock Health Alerts</Text>
              <Button size="sm" leftIcon={<FiRefreshCw />} variant="outline" borderRadius="lg"
                isLoading={loadingAlerts} onClick={loadAlerts}>
                Refresh
              </Button>
            </Flex>

            {loadingAlerts ? (
              <Flex justify="center" py={10}><Spinner color="blue.500" size="lg" /></Flex>
            ) : alerts ? (
              <VStack align="stretch" spacing={4}>
                {/* Summary row */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
                  {[
                    { label: "Low Stock",      count: alerts.summary.low_stock_count,     color: "red",    icon: FiArrowDown },
                    { label: "Safety Breach",  count: alerts.summary.safety_breach_count, color: "orange", icon: FiAlertTriangle },
                    { label: "Overstock",      count: alerts.summary.overstock_count,     color: "blue",   icon: FiArrowUp },
                    { label: "Expiring ≤30d",  count: alerts.summary.expiring_count,      color: "yellow", icon: FiClock },
                  ].map(s => (
                    <Box key={s.label} bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
                      p={4} boxShadow="sm" textAlign="center">
                      <Center w="36px" h="36px" borderRadius="lg" bg={`${s.color}.50`} mx="auto" mb={2}>
                        <Box as={s.icon} color={`${s.color}.500`} size="18px" />
                      </Center>
                      <Text fontSize="2xl" fontWeight="800" color={`${s.color}.500`}>{s.count}</Text>
                      <Text fontSize="xs" color={muted}>{s.label}</Text>
                    </Box>
                  ))}
                </SimpleGrid>

                <Accordion allowMultiple defaultIndex={[0, 1]}>
                  {/* Low Stock */}
                  {alerts.low_stock.length > 0 && (
                    <AlertSection
                      title="Low Stock — Below Reorder Level"
                      color="red" count={alerts.low_stock.length} icon={FiArrowDown}
                      bg={bg} border={border} panelBg={panelBg} muted={muted} nameColor={nameColor}>
                      {alerts.low_stock.map(m => (
                        <Flex key={m.id} p={3} borderRadius="lg" bg={panelBg}
                          borderWidth="1px" borderColor={border} align="center" gap={3}>
                          <Box flex={1}>
                            <Text fontWeight="600" fontSize="sm">{m.name}</Text>
                            <Text fontSize="xs" color={muted}>
                              {m.current_stock.toFixed(2)} / {m.reorder_level.toFixed(2)} {m.unit} reorder
                            </Text>
                          </Box>
                          <Box minW="120px">
                            <Progress value={m.pct_of_reorder} colorScheme="red" size="xs"
                              borderRadius="full" mb={1} />
                            <Text fontSize="10px" color="red.500" fontWeight="700" textAlign="right">
                              {m.pct_of_reorder}% · need {m.deficit.toFixed(2)} more
                            </Text>
                          </Box>
                          <Badge colorScheme="red" variant="solid" borderRadius="full" fontSize="xs">
                            Low
                          </Badge>
                        </Flex>
                      ))}
                    </AlertSection>
                  )}

                  {/* Safety Breach */}
                  {alerts.safety_breach.length > 0 && (
                    <AlertSection
                      title="Safety Stock Breach — Buffer Depleted"
                      color="orange" count={alerts.safety_breach.length} icon={FiAlertTriangle}
                      bg={bg} border={border} panelBg={panelBg} muted={muted} nameColor={nameColor}>
                      {alerts.safety_breach.map(m => (
                        <Flex key={m.id} p={3} borderRadius="lg" bg={panelBg}
                          borderWidth="1px" borderColor={border} align="center" gap={3}>
                          <Box flex={1}>
                            <Text fontWeight="600" fontSize="sm">{m.name}</Text>
                            <Text fontSize="xs" color={muted}>
                              Stock: {m.current_stock.toFixed(2)} {m.unit} · Safety: {m.safety_stock.toFixed(2)}
                            </Text>
                          </Box>
                          <Box>
                            <Progress value={Math.round(m.current_stock / m.safety_stock * 100)}
                              colorScheme="orange" size="xs" borderRadius="full" w="100px" mb={1} />
                            <Text fontSize="10px" color="orange.500" fontWeight="700" textAlign="right">
                              deficit: {m.deficit.toFixed(2)} {m.unit}
                            </Text>
                          </Box>
                          <Badge colorScheme="orange" variant="solid" borderRadius="full" fontSize="xs">Breach</Badge>
                        </Flex>
                      ))}
                    </AlertSection>
                  )}

                  {/* Overstock */}
                  {alerts.overstock.length > 0 && (
                    <AlertSection
                      title="Overstock — Excess Inventory (>3× Reorder)"
                      color="blue" count={alerts.overstock.length} icon={FiArrowUp}
                      bg={bg} border={border} panelBg={panelBg} muted={muted} nameColor={nameColor}>
                      {alerts.overstock.map(m => (
                        <Flex key={m.id} p={3} borderRadius="lg" bg={panelBg}
                          borderWidth="1px" borderColor={border} align="center" gap={3}>
                          <Box flex={1}>
                            <Text fontWeight="600" fontSize="sm">{m.name}</Text>
                            <Text fontSize="xs" color={muted}>
                              {m.current_stock.toFixed(2)} {m.unit} in stock · {m.months_of_supply}× reorder level
                            </Text>
                          </Box>
                          <Box textAlign="right">
                            <Text fontSize="xs" color="blue.500" fontWeight="700">
                              excess: {m.excess.toFixed(2)} {m.unit}
                            </Text>
                            <Text fontSize="10px" color={muted}>{m.months_of_supply} months of supply</Text>
                          </Box>
                          <Badge colorScheme="blue" variant="solid" borderRadius="full" fontSize="xs">Over</Badge>
                        </Flex>
                      ))}
                    </AlertSection>
                  )}

                  {/* Expiring */}
                  {alerts.expiring_soon.length > 0 && (
                    <AlertSection
                      title="Expiring Within 30 Days"
                      color="yellow" count={alerts.expiring_soon.length} icon={FiClock}
                      bg={bg} border={border} panelBg={panelBg} muted={muted} nameColor={nameColor}>
                      {alerts.expiring_soon.map(m => (
                        <Flex key={m.id} p={3} borderRadius="lg" bg={panelBg}
                          borderWidth="1px" borderColor={border} align="center" gap={3}>
                          <Box flex={1}>
                            <Text fontWeight="600" fontSize="sm">{m.name}</Text>
                            <Text fontSize="xs" color={muted}>
                              {m.current_stock.toFixed(2)} {m.unit} · Expires {m.expiry_date}
                            </Text>
                          </Box>
                          <Badge
                            colorScheme={m.days_left <= 7 ? "red" : m.days_left <= 14 ? "orange" : "yellow"}
                            variant="solid" borderRadius="full" px={2}>
                            {m.days_left <= 0 ? "Expired!" : `${m.days_left}d left`}
                          </Badge>
                        </Flex>
                      ))}
                    </AlertSection>
                  )}
                </Accordion>

                {alertTotal === 0 && (
                  <Flex bg={panelBg} borderRadius="xl" borderWidth="1px" borderColor={border}
                    align="center" justify="center" direction="column" gap={3} py={12}>
                    <Box as={FiCheckCircle} size="36px" color="green.400" />
                    <Text fontWeight="600" color="green.500">All stock levels are healthy!</Text>
                    <Text fontSize="sm" color={muted}>No alerts at this time.</Text>
                  </Flex>
                )}
              </VStack>
            ) : null}
          </TabPanel>

          {/* ══ PURCHASE RECOMMENDATIONS TAB ═══════════════════════════════ */}
          <TabPanel p={0}>
            {!plan ? (
              <Alert status="info" borderRadius="xl" variant="left-accent">
                <AlertIcon />
                <AlertDescription fontSize="sm">
                  Generate a supply plan first (Supply Plan tab) to see purchase recommendations.
                </AlertDescription>
                <Button size="xs" ml="auto" colorScheme="blue" onClick={() => setTabIndex(0)}>
                  Go to Plan →
                </Button>
              </Alert>
            ) : (
              <VStack align="stretch" spacing={5}>
                {/* Header */}
                <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
                  <Box>
                    <Text fontWeight="700" fontSize="sm" color={nameColor}>
                      Purchase Recommendations — {plan.month_label}
                    </Text>
                    <Text fontSize="xs" color={muted} mt={0.5}>
                      Select materials to include, adjust quantities and prices, then create draft purchase orders.
                    </Text>
                  </Box>
                  <HStack spacing={2}>
                    <Button size="sm" variant="outline" borderRadius="lg" onClick={selectAllShortfall}>
                      Select All Shortfalls
                    </Button>
                    <Button size="sm" variant="ghost" borderRadius="lg"
                      onClick={() => setSelectedMats({})}>
                      Clear
                    </Button>
                  </HStack>
                </Flex>

                {plan.shortage_count === 0 ? (
                  <Flex bg={panelBg} borderRadius="xl" borderWidth="1px" borderColor={border}
                    align="center" justify="center" direction="column" gap={3} py={10}>
                    <Box as={FiCheckCircle} size="32px" color="green.400" />
                    <Text fontWeight="600" color="green.500">No shortfalls for {plan.month_label}!</Text>
                    <Text fontSize="sm" color={muted}>All required materials are sufficiently stocked.</Text>
                  </Flex>
                ) : (
                  <>
                    {/* Material selection table */}
                    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
                      overflow="hidden" boxShadow="sm">
                      <TableContainer>
                        <Table size="sm">
                          <Thead bg={theadBg}>
                            <Tr>
                              <Th color={thColor} pl={4} w="40px"></Th>
                              <Th color={thColor}>Material</Th>
                              <Th color={thColor} isNumeric>Shortfall</Th>
                              <Th color={thColor} isNumeric>Order Qty</Th>
                              <Th color={thColor} isNumeric>Unit Price (LKR)</Th>
                              <Th color={thColor} isNumeric>Est. Total</Th>
                              <Th color={thColor}>Supplier</Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {plan.materials.filter(m => m.shortfall > 0).map(mat => {
                              const sel  = selectedMats[mat.material_id];
                              const qty  = sel ? sel.quantity   : mat.shortfall;
                              const up   = sel ? sel.unit_price : (mat.unit_price || 0);
                              const total = qty * up;
                              return (
                                <Tr key={mat.material_id} _hover={{ bg: rowHover }}
                                  bg={sel ? selRowBg : undefined}>
                                  <Td pl={4}>
                                    <Checkbox
                                      isChecked={!!sel}
                                      onChange={() => toggleMaterial(mat)}
                                      colorScheme="blue"
                                    />
                                  </Td>
                                  <Td>
                                    <Text fontWeight="600" fontSize="sm">{mat.material_name}</Text>
                                    <Text fontSize="xs" color={muted}>{mat.material_unit}</Text>
                                  </Td>
                                  <Td isNumeric>
                                    <Text fontWeight="700" color="red.500" fontSize="sm">
                                      {mat.shortfall.toFixed(2)}
                                    </Text>
                                  </Td>
                                  <Td isNumeric>
                                    {sel ? (
                                      <NumberInput size="xs" value={sel.quantity} min={0} step={0.5}
                                        onChange={v => updateFieldForMat(mat.material_id, "quantity", v)}
                                        maxW="90px">
                                        <NumberInputField borderRadius="lg" textAlign="right" />
                                      </NumberInput>
                                    ) : (
                                      <Text fontSize="sm" color={muted}>{mat.shortfall.toFixed(2)}</Text>
                                    )}
                                  </Td>
                                  <Td isNumeric>
                                    {sel ? (
                                      <NumberInput size="xs" value={sel.unit_price} min={0} step={0.5}
                                        onChange={v => updateFieldForMat(mat.material_id, "unit_price", v)}
                                        maxW="100px">
                                        <NumberInputField borderRadius="lg" textAlign="right" />
                                      </NumberInput>
                                    ) : (
                                      <Text fontSize="sm" color={muted}>
                                        {mat.unit_price ? mat.unit_price.toLocaleString() : "—"}
                                      </Text>
                                    )}
                                  </Td>
                                  <Td isNumeric>
                                    {sel && up > 0 ? (
                                      <Text fontWeight="700" fontSize="sm">
                                        LKR {(total).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                      </Text>
                                    ) : <Text color={muted} fontSize="sm">—</Text>}
                                  </Td>
                                  <Td fontSize="sm">
                                    {mat.recommended_supplier_name || <Text color={muted}>—</Text>}
                                  </Td>
                                </Tr>
                              );
                            })}
                          </Tbody>
                        </Table>
                      </TableContainer>
                    </Box>

                    {/* PO Summary grouped by supplier */}
                    {Object.keys(selectedMats).length > 0 && (
                      <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
                        <Text fontWeight="700" fontSize="sm" color={nameColor} mb={4}>
                          Purchase Orders to Create — grouped by supplier
                        </Text>
                        <VStack align="stretch" spacing={3}>
                          {Object.values(poGroups).map(grp => {
                            const groupTotal = grp.items.reduce((s, i) => s + (i.quantity * i.unit_price), 0);
                            return (
                              <Box key={grp.supplier_id} p={4} borderRadius="xl" bg={panelBg}
                                borderWidth="1px" borderColor={border}>
                                <Flex justify="space-between" align="center" mb={2}>
                                  <HStack spacing={2}>
                                    <Box as={FiTruck} color="blue.400" />
                                    <Text fontWeight="700" fontSize="sm">{grp.supplier_name || `Supplier #${grp.supplier_id}`}</Text>
                                    <Badge colorScheme="blue" variant="subtle" borderRadius="full">
                                      {grp.items.length} item{grp.items.length !== 1 ? "s" : ""}
                                    </Badge>
                                  </HStack>
                                  {groupTotal > 0 && (
                                    <Text fontWeight="700" fontSize="sm">
                                      LKR {groupTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                    </Text>
                                  )}
                                </Flex>
                                {grp.items.map(item => (
                                  <Flex key={item.material_id} fontSize="xs" color={muted}
                                    justify="space-between" py={0.5}>
                                    <Text>{item.material_name}</Text>
                                    <Text>{item.quantity.toFixed(2)} {item.material_unit} × LKR {item.unit_price.toLocaleString()}</Text>
                                  </Flex>
                                ))}
                              </Box>
                            );
                          })}
                        </VStack>

                        <Divider my={4} />
                        <Flex justify="space-between" align="center">
                          <Box>
                            <Text fontSize="xs" color={muted}>
                              {Object.values(poGroups).length} PO{Object.values(poGroups).length !== 1 ? "s" : ""} ·{" "}
                              {Object.keys(selectedMats).length} material{Object.keys(selectedMats).length !== 1 ? "s" : ""}
                            </Text>
                            <Text fontWeight="800" fontSize="lg" color="blue.500">
                              Total: LKR{" "}
                              {Object.values(selectedMats)
                                .reduce((s, d) => s + d.quantity * d.unit_price, 0)
                                .toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </Text>
                          </Box>
                          <Button colorScheme="green" leftIcon={<FiShoppingCart />} borderRadius="lg"
                            isLoading={creatingPOs} loadingText="Creating POs…"
                            onClick={createPurchaseOrders}>
                            Create Draft Purchase Orders
                          </Button>
                        </Flex>
                      </Box>
                    )}

                    {Object.keys(selectedMats).length === 0 && (
                      <Alert status="info" borderRadius="xl" variant="left-accent">
                        <AlertIcon as={FiInfo} />
                        <AlertDescription fontSize="sm">
                          Select materials above (check the box) to build a purchase recommendation.
                          Quantities are pre-filled with the shortfall amount.
                        </AlertDescription>
                      </Alert>
                    )}
                  </>
                )}
              </VStack>
            )}
          </TabPanel>

          {/* ══ PRODUCTION FEASIBILITY TAB ══════════════════════════════════ */}
          <TabPanel p={0}>
            <Flex justify="space-between" align="center" mb={4} gap={3} wrap="wrap">
              <Text fontWeight="700" fontSize="sm" color={nameColor}>
                Production Feasibility — Current Stock
              </Text>
              <HStack spacing={2}>
                <Input size="sm" placeholder="Search product…" maxW="200px" borderRadius="lg"
                  value={feasSearch} onChange={e => setFeasSearch(e.target.value)} />
                <IconButton icon={<FiRefreshCw />} size="sm" variant="outline" borderRadius="lg"
                  isLoading={loadingFeas} onClick={loadFeasibility} />
              </HStack>
            </Flex>

            {loadingFeas ? (
              <Flex justify="center" py={10}><Spinner color="blue.500" size="lg" /></Flex>
            ) : feasibility ? (
              <VStack align="stretch" spacing={3}>
                {/* Summary cards */}
                {(() => {
                  const noRecipe   = feasibility.filter(p => !p.recipe_items?.length).length;
                  const canMake    = feasibility.filter(p => p.max_producible > 0).length;
                  const cantMake   = feasibility.filter(p => p.max_producible === 0 && p.recipe_items?.length).length;
                  return (
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3} mb={2}>
                      <SummaryCard label="Can Produce"     value={canMake}  icon={FiCheckCircle} color="green" />
                      <SummaryCard label="Blocked"         value={cantMake} icon={FiAlertCircle} color="red" sub="material shortage" />
                      <SummaryCard label="No BOM"          value={noRecipe} icon={FiInfo}        color="gray" sub="recipe not defined" />
                      <SummaryCard label="Total Products"  value={feasibility.length} icon={FiPackage} color="blue" />
                    </SimpleGrid>
                  );
                })()}

                {/* Feasibility bar chart */}
                <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
                  <Text fontWeight="700" fontSize="sm" color={nameColor} mb={4}>
                    Max Producible Units (from current stock)
                  </Text>
                  <ResponsiveContainer width="100%" height={Math.max(160, filteredFeas.filter(p => p.recipe_items?.length).length * 32)}>
                    <BarChart
                      data={filteredFeas.filter(p => p.recipe_items?.length).map(p => ({
                        name: p.product_name.length > 18 ? p.product_name.slice(0, 16) + "…" : p.product_name,
                        units: p.max_producible || 0,
                        min:   p.min_stock_level || 0,
                        bottleneck: p.bottleneck_material,
                      }))}
                      layout="vertical"
                      margin={{ top: 4, right: 80, bottom: 4, left: 130 }}>
                      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" width={125}
                        tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                      <RTooltip {...tooltipStyle}
                        formatter={(v, n, p) => [
                          `${v} units${p.payload.bottleneck ? ` · bottleneck: ${p.payload.bottleneck}` : ""}`,
                          "Max Producible",
                        ]} />
                      <Bar dataKey="units" radius={[0, 4, 4, 0]} maxBarSize={18}>
                        {filteredFeas.filter(p => p.recipe_items?.length).map((p, i) => (
                          <Cell key={i} fill={
                            p.max_producible === 0     ? "#EF4444"
                            : p.min_stock_level > 0 && p.max_producible < p.min_stock_level ? "#F97316"
                            : p.min_stock_level > 0 && p.max_producible < p.min_stock_level * 2 ? "#3B82F6"
                            : "#22C55E"
                          } />
                        ))}
                        <LabelList dataKey="units" position="right"
                          style={{ fontSize: "10px", fill: axisColor, fontWeight: 600 }}
                          formatter={v => v.toLocaleString()} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <HStack spacing={4} mt={3} flexWrap="wrap">
                    {[["#22C55E","2× min stock (healthy)"],["#3B82F6","≥ min stock"],
                      ["#F97316","< min stock"],["#EF4444","Cannot produce"]].map(([c, l]) => (
                      <HStack key={l} spacing={1.5}>
                        <Box w="10px" h="10px" borderRadius="full" bg={c} />
                        <Text fontSize="xs" color={muted}>{l}</Text>
                      </HStack>
                    ))}
                  </HStack>
                </Box>

                {/* Product cards */}
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  {filteredFeas.map(p => {
                    const fc = feasibilityColor(p.max_producible, p.min_stock_level);
                    const hasRecipe = p.recipe_items && p.recipe_items.length > 0;
                    return (
                      <Box key={p.product_id} bg={bg} borderRadius="xl" borderWidth="1px"
                        borderColor={border} p={4} boxShadow="sm"
                        borderLeftWidth="3px" borderLeftColor={`${fc}.400`}>
                        <Flex justify="space-between" align="flex-start" mb={2}>
                          <Box flex={1} mr={2}>
                            <Text fontWeight="700" fontSize="sm" noOfLines={1}>{p.product_name}</Text>
                            <Badge colorScheme="gray" variant="subtle" borderRadius="md" fontSize="xs" mt={0.5}>
                              {p.category.replace("_", " ")}
                            </Badge>
                          </Box>
                          <Box textAlign="right">
                            <Text fontSize="xs" color={muted}>Max producible</Text>
                            <Text fontWeight="800" fontSize="xl" color={`${fc}.500`} lineHeight={1.1}>
                              {p.max_producible !== null ? p.max_producible.toLocaleString() : "—"}
                            </Text>
                            <Text fontSize="10px" color={muted}>{p.unit}</Text>
                          </Box>
                        </Flex>

                        {!hasRecipe ? (
                          <Text fontSize="xs" color={muted}>No recipe (BOM) defined.</Text>
                        ) : (
                          <>
                            {p.bottleneck_material && p.max_producible < (p.min_stock_level || Infinity) && (
                              <HStack spacing={1} mb={2}>
                                <Box as={FiAlertTriangle} size="11px" color="orange.400" />
                                <Text fontSize="xs" color="orange.500">
                                  Bottleneck: <strong>{p.bottleneck_material}</strong>
                                </Text>
                              </HStack>
                            )}
                            {p.min_stock_level > 0 && (
                              <Box mb={2}>
                                <Flex justify="space-between" mb={1}>
                                  <Text fontSize="10px" color={muted}>Min stock: {p.min_stock_level.toLocaleString()}</Text>
                                  <Text fontSize="10px" fontWeight="600" color={`${fc}.500`}>
                                    {p.max_producible !== null
                                      ? `${Math.round((p.max_producible / p.min_stock_level) * 100)}% of min`
                                      : "—"}
                                  </Text>
                                </Flex>
                                <Progress
                                  value={p.max_producible !== null && p.min_stock_level > 0
                                    ? Math.min(100, (p.max_producible / (p.min_stock_level * 2)) * 100)
                                    : 0}
                                  colorScheme={fc} size="xs" borderRadius="full" />
                              </Box>
                            )}
                            {/* BOM breakdown (top 3) */}
                            <VStack align="stretch" spacing={1}>
                              {p.recipe_items.slice(0, 3).map(ri => (
                                <Flex key={ri.material_name} justify="space-between" fontSize="10px">
                                  <HStack spacing={1}>
                                    {ri.is_bottleneck && (
                                      <Box as={FiAlertTriangle} size="9px" color="orange.400" />
                                    )}
                                    <Text color={ri.is_bottleneck ? "orange.500" : muted}
                                      fontWeight={ri.is_bottleneck ? "700" : "normal"}>
                                      {ri.material_name}
                                    </Text>
                                  </HStack>
                                  <Text color={muted}>
                                    {ri.current_stock.toFixed(1)} / {ri.required_per_unit.toFixed(3)} per unit
                                  </Text>
                                </Flex>
                              ))}
                              {p.recipe_items.length > 3 && (
                                <Text fontSize="10px" color={muted}>
                                  +{p.recipe_items.length - 3} more ingredient{p.recipe_items.length - 3 !== 1 ? "s" : ""}
                                </Text>
                              )}
                            </VStack>
                          </>
                        )}
                      </Box>
                    );
                  })}
                </SimpleGrid>
              </VStack>
            ) : null}
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* ══ PO CREATED MODAL ════════════════════════════════════════════════ */}
      <Modal isOpen={poModal.isOpen} onClose={poModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            <HStack spacing={2}>
              <Box as={FiCheckCircle} color="green.500" />
              <Text>Purchase Orders Created</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            {createdPOs && (
              <VStack align="stretch" spacing={3}>
                <Alert status="success" borderRadius="xl" variant="left-accent">
                  <AlertIcon />
                  <AlertDescription fontSize="sm">
                    <strong>{createdPOs.created}</strong> draft purchase order{createdPOs.created !== 1 ? "s" : ""} created.
                    Review and send them from the Purchases page.
                  </AlertDescription>
                </Alert>
                {createdPOs.purchase_orders.map(po => (
                  <Box key={po.id} p={3} borderRadius="lg" bg={panelBg}
                    borderWidth="1px" borderColor={border}>
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Text fontWeight="700" fontSize="sm">PO #{po.id} — {po.supplier_name}</Text>
                        <Text fontSize="xs" color={muted}>{po.item_count} item{po.item_count !== 1 ? "s" : ""}</Text>
                      </Box>
                      <Badge colorScheme="gray" variant="solid" borderRadius="md">DRAFT</Badge>
                    </Flex>
                  </Box>
                ))}
              </VStack>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter>
            <Button colorScheme="blue" onClick={poModal.onClose} borderRadius="lg" w="full">
              Done
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}

// ── Alert Section accordion helper ────────────────────────────────────────────
function AlertSection({ title, color, count, icon: Icon, children, bg, border, panelBg, muted, nameColor }) {
  return (
    <AccordionItem border="none" mb={2}>
      <AccordionButton
        bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
        _hover={{ bg }} _expanded={{ borderBottomRadius: 0 }}
        px={4} py={3}>
        <HStack flex={1} spacing={3}>
          <Center w="28px" h="28px" borderRadius="lg" bg={`${color}.50`}>
            <Box as={Icon} color={`${color}.500`} size="14px" />
          </Center>
          <Text fontWeight="700" fontSize="sm">{title}</Text>
          <Badge colorScheme={color} borderRadius="full" variant="solid">{count}</Badge>
        </HStack>
        <AccordionIcon />
      </AccordionButton>
      <AccordionPanel
        bg={bg} borderWidth="1px" borderTopWidth={0} borderColor={border}
        borderBottomRadius="xl" px={4} pb={4} pt={3}>
        <VStack align="stretch" spacing={2}>{children}</VStack>
      </AccordionPanel>
    </AccordionItem>
  );
}
