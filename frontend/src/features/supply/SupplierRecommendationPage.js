import { useState, useCallback } from "react";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  VStack, HStack, Text, Badge, Spinner, Flex, Progress,
  Select, FormControl, FormLabel, Input,
  Alert, AlertIcon, useToast, IconButton,
  SimpleGrid, Tooltip, useColorModeValue, Center,
  Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton, useDisclosure,
  Collapse, Divider, Tag, TagLabel, Textarea,
} from "@chakra-ui/react";
import {
  FiSend, FiChevronDown, FiChevronUp, FiCheckCircle,
  FiAlertCircle, FiAlertTriangle, FiTruck, FiPackage,
  FiPhone, FiCalendar, FiRefreshCw, FiPlay, FiShoppingCart,
  FiUsers, FiClock, FiStar, FiMessageSquare, FiZap,
  FiArrowRight, FiInfo, FiCheck,
} from "react-icons/fi";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  Tooltip as RTooltip, CartesianGrid, Cell,
} from "recharts";
import { predictionsApi } from "../../api/predictions";
import { suppliersApi } from "../../api/suppliers";
import { notificationsApi } from "../../api/notifications";
import { purchasesApi } from "../../api/purchases";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";

// ── Constants ─────────────────────────────────────────────────────────────────
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const CURRENT_YEAR  = new Date().getFullYear();
const YEARS         = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1];

function defaultDelivery() {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  return d.toISOString().split("T")[0];
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function urgency(shortfall, required) {
  const s = Number(shortfall), r = Number(required);
  if (r === 0 || s <= 0) return { color: "green",  label: "Sufficient", icon: FiCheckCircle };
  const pct = s / r;
  if (pct > 0.6)         return { color: "red",    label: "Critical",   icon: FiAlertCircle };
  if (pct > 0.3)         return { color: "orange", label: "High",       icon: FiAlertTriangle };
  return                        { color: "yellow", label: "Moderate",   icon: FiAlertTriangle };
}

function availColor(avail) {
  if (avail === "IN_STOCK") return "green";
  if (avail === "LIMITED")  return "orange";
  return "red";
}

function scoreColor(s) {
  if (s >= 80) return "green";
  if (s >= 60) return "orange";
  return "red";
}

function fmt(n, decimals = 1) {
  return Number(n || 0).toFixed(decimals);
}

// ── Sub-components ────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, color, icon: Icon }) {
  const bg     = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  return (
    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
      p={5} boxShadow="sm" borderTopWidth="3px" borderTopColor={`${color}.400`}>
      <Flex justify="space-between" align="flex-start">
        <Box>
          <Text fontSize="10px" fontWeight="700" color="gray.500"
            textTransform="uppercase" letterSpacing="wide">{label}</Text>
          <Text fontSize="2xl" fontWeight="800" color={`${color}.500`} mt={0.5}>{value}</Text>
          {sub && <Text fontSize="xs" color="gray.400" mt={0.5}>{sub}</Text>}
        </Box>
        <Center w="38px" h="38px" borderRadius="lg" bg={`${color}.50`}>
          <Box as={Icon} color={`${color}.500`} size="18px" />
        </Center>
      </Flex>
    </Box>
  );
}

function ScoreBar({ score }) {
  const s  = Number(score || 0);
  const cl = scoreColor(s);
  return (
    <Box>
      <HStack spacing={1} mb={0.5}>
        <Text fontSize="12px" fontWeight="800" color={`${cl}.500`}>{s.toFixed(0)}</Text>
        <Text fontSize="10px" color="gray.400">/100</Text>
      </HStack>
      <Progress value={s} colorScheme={cl} size="xs" borderRadius="full" w="60px" />
    </Box>
  );
}

function WorkflowStep({ num, label, done, active }) {
  return (
    <Flex direction="column" align="center" flex={1}>
      <Center
        w="36px" h="36px" borderRadius="full" fontWeight="800" fontSize="14px"
        bg={done ? "green.500" : active ? "blue.500" : "gray.200"}
        color={done || active ? "white" : "gray.500"}
        boxShadow={active ? "0 0 0 3px rgba(59,130,246,0.25)" : "none"}
      >
        {done ? <Box as={FiCheck} size="16px" /> : num}
      </Center>
      <Text fontSize="10px" fontWeight="600" color={done ? "green.500" : active ? "blue.500" : "gray.400"}
        mt={1} textAlign="center" whiteSpace="nowrap">{label}</Text>
    </Flex>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function SupplierRecommendationPage() {
  const toast = useToast();

  // Plan state
  const [planForm,    setPlanForm]    = useState({ year: CURRENT_YEAR, month: new Date().getMonth() + 1 });
  const [plan,        setPlan]        = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(false);

  // Supplier selection per material (materialId → supplier object)
  const [supplierFor, setSupplierFor] = useState({});

  // Which materials show full ranking
  const [expanded, setExpanded]       = useState(new Set());
  const [rankLoading, setRankLoading] = useState(new Set());
  const [rankings, setRankings]       = useState({});   // materialId → [...suppliers]

  // SMS state
  const smsDisc = useDisclosure();
  const [smsItem,     setSmsItem]     = useState(null);   // { item, supplier }
  const [smsPhone,    setSmsPhone]    = useState("");
  const [smsDelivery, setSmsDelivery] = useState(defaultDelivery());
  const [smsSending,  setSmsSending]  = useState(false);
  const [smsSentIds,  setSmsSentIds]  = useState(new Set());  // materialIds sent

  // Purchase order creation
  const [creatingOrders,  setCreatingOrders]  = useState(false);
  const [ordersCreated,   setOrdersCreated]   = useState([]);

  // Colours
  const bg       = useColorModeValue("white", "#1E293B");
  const border   = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const theadBg  = useColorModeValue("#F8FAFC", "#0F172A");
  const rowHover = useColorModeValue("gray.50", "#1a2744");
  const muted    = useColorModeValue("gray.500", "gray.400");

  // ── Step indicator ──────────────────────────────────────────────────────────
  const hasPlan    = !!plan;
  const hasSent    = smsSentIds.size > 0;
  const hasOrders  = ordersCreated.length > 0;

  const shortfallItems = plan?.items?.filter(i => Number(i.shortfall) > 0) || [];

  // ── Load plan ───────────────────────────────────────────────────────────────
  async function loadPlan() {
    setLoadingPlan(true);
    setPlan(null);
    setSupplierFor({});
    setExpanded(new Set());
    setRankings({});
    setSmsSentIds(new Set());
    setOrdersCreated([]);
    try {
      const { data } = await predictionsApi.supplyPlan(planForm.year, planForm.month);
      setPlan(data);
      // Auto-select recommended supplier for every shortfall item
      const init = {};
      (data.items || []).forEach(item => {
        if (Number(item.shortfall) > 0 && item.recommended_supplier) {
          init[item.material_id] = item.recommended_supplier;
        }
      });
      setSupplierFor(init);
    } catch (err) {
      toast({
        title: err?.response?.data?.detail || "Failed to load supply plan",
        status: "error", duration: 4000,
      });
    } finally {
      setLoadingPlan(false);
    }
  }

  // ── Toggle full supplier ranking ────────────────────────────────────────────
  const toggleExpand = useCallback(async (item) => {
    const id = item.material_id;
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
    // Load full ranking if not cached
    if (!rankings[id]) {
      setRankLoading(prev => new Set([...prev, id]));
      try {
        const { data } = await suppliersApi.ranking(id);
        setRankings(prev => ({ ...prev, [id]: data }));
      } catch {
        // Fall back to ranked_suppliers already in plan item
        setRankings(prev => ({ ...prev, [id]: item.ranked_suppliers || [] }));
      } finally {
        setRankLoading(prev => { const n = new Set(prev); n.delete(id); return n; });
      }
    }
  }, [rankings]);

  // ── Open SMS modal ──────────────────────────────────────────────────────────
  function openSmsFor(item, supplier) {
    setSmsItem({ item, supplier });
    setSmsPhone(supplier?.phone || "");
    setSmsDelivery(defaultDelivery());
    smsDisc.onOpen();
  }

  // ── Send SMS ────────────────────────────────────────────────────────────────
  async function sendSms() {
    if (!smsItem) return;
    if (!smsPhone.trim()) {
      toast({ title: "Enter supplier phone number", status: "warning", duration: 2500 });
      return;
    }
    const { item, supplier } = smsItem;
    const shortfall = Number(item.shortfall);
    setSmsSending(true);
    try {
      await notificationsApi.sendSupplierSms({
        sms_type:      "PURCHASE_REQUEST",
        supplier_name: supplier.name,
        phone:         smsPhone.trim(),
        items:         [{ name: item.material_name, qty: shortfall, unit: item.unit }],
        delivery_date: smsDelivery,
      });
      setSmsSentIds(prev => new Set([...prev, item.material_id]));
      toast({
        title: `SMS sent to ${supplier.name}`,
        description: `Purchase request for ${fmt(shortfall)} ${item.unit} of ${item.material_name}`,
        status: "success", duration: 4000,
      });
      smsDisc.onClose();
    } catch (err) {
      toast({
        title: "SMS failed",
        description: err?.response?.data?.detail || "Could not send SMS",
        status: "error", duration: 4000,
      });
    } finally {
      setSmsSending(false);
    }
  }

  // ── Create purchase orders from supply plan ─────────────────────────────────
  async function createOrders() {
    setCreatingOrders(true);
    try {
      const { data } = await purchasesApi.fromSupplyPlan({ year: planForm.year, month: planForm.month });
      const created = Array.isArray(data) ? data : (data.orders || [data]);
      setOrdersCreated(created);
      toast({
        title: `${created.length} purchase order(s) created`,
        status: "success", duration: 4000,
      });
    } catch (err) {
      toast({
        title: err?.response?.data?.detail || "Failed to create purchase orders",
        status: "error", duration: 4000,
      });
    } finally {
      setCreatingOrders(false);
    }
  }

  // ── SMS preview text ────────────────────────────────────────────────────────
  function smsPreview() {
    if (!smsItem) return "";
    const { item, supplier } = smsItem;
    const shortfall = fmt(Number(item.shortfall));
    const dateLabel = smsDelivery
      ? new Date(smsDelivery).toLocaleDateString("en-US", { day: "numeric", month: "long" })
      : "TBD";
    return (
      `Dear ${supplier.name},\n\n` +
      `We at Paradise Spices & Herbs kindly request the following supply:\n\n` +
      `• ${shortfall} ${item.unit} of ${item.material_name}\n\n` +
      `Delivery required by: ${dateLabel}\n` +
      `Delivery address: Paradise Spices & Herbs\n\n` +
      `Please confirm availability and proceed.\n\n` +
      `Thank you,\nParadise Spices & Herbs`
    );
  }

  // ── Chart data: top shortfalls ──────────────────────────────────────────────
  const chartData = shortfallItems.slice(0, 8).map(i => ({
    name: i.material_name.length > 14 ? i.material_name.slice(0, 12) + "…" : i.material_name,
    shortfall: Number(i.shortfall).toFixed(1),
    required:  Number(i.required_qty).toFixed(1),
  }));

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <Box>
      <PageHeader
        title="Supplier Recommendation"
        subtitle="Supply shortfalls → ranked suppliers → SMS purchase requests → purchase orders"
      />

      {/* ── Controls ── */}
      <SectionCard mb={4}>
        <Flex gap={3} align="flex-end" flexWrap="wrap">
          <FormControl w="120px">
            <FormLabel fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase" mb={1}>Year</FormLabel>
            <Select size="sm" borderRadius="lg" value={planForm.year}
              onChange={e => setPlanForm(p => ({ ...p, year: +e.target.value }))}>
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </Select>
          </FormControl>

          <FormControl w="160px">
            <FormLabel fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase" mb={1}>Month</FormLabel>
            <Select size="sm" borderRadius="lg" value={planForm.month}
              onChange={e => setPlanForm(p => ({ ...p, month: +e.target.value }))}>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
          </FormControl>

          <Button
            leftIcon={loadingPlan ? <Spinner size="xs" /> : <FiPlay />}
            colorScheme="green" size="sm" borderRadius="lg"
            isLoading={loadingPlan} loadingText="Loading…"
            onClick={loadPlan}
          >
            Generate Supply Plan
          </Button>

          {plan && (
            <Badge colorScheme="blue" borderRadius="md" px={3} py={1} fontSize="xs">
              {MONTHS[planForm.month - 1]} {planForm.year}
            </Badge>
          )}
        </Flex>
      </SectionCard>

      {/* ── Summary cards ── */}
      {plan && (
        <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={4}>
          <StatCard
            label="Materials Forecasted"  value={plan.materials_required || 0}
            sub="raw materials needed"    color="blue"  icon={FiPackage}
          />
          <StatCard
            label="Shortfall Materials"   value={plan.shortfall_count || 0}
            sub="need purchasing"         color="red"   icon={FiAlertCircle}
          />
          <StatCard
            label="SMS Sent"              value={smsSentIds.size}
            sub="purchase requests"       color="green" icon={FiMessageSquare}
          />
          <StatCard
            label="Orders Created"        value={ordersCreated.length}
            sub="draft purchase orders"   color="purple" icon={FiShoppingCart}
          />
        </SimpleGrid>
      )}

      {/* ── Workflow steps ── */}
      {plan && (
        <SectionCard mb={4}>
          <Flex align="center" gap={0}>
            <WorkflowStep num={1} label="Supply Plan"      done={hasPlan}   active={hasPlan && !hasSent} />
            <Box flex={1} h="2px" bg={hasPlan ? "green.300" : "gray.200"} mx={1} mt="-14px" />
            <WorkflowStep num={2} label="Rank Suppliers"   done={hasPlan}   active={hasPlan && !hasSent} />
            <Box flex={1} h="2px" bg={hasSent ? "green.300" : "gray.200"} mx={1} mt="-14px" />
            <WorkflowStep num={3} label="Send SMS"         done={hasSent}   active={hasPlan && !hasOrders} />
            <Box flex={1} h="2px" bg={hasOrders ? "green.300" : "gray.200"} mx={1} mt="-14px" />
            <WorkflowStep num={4} label="Purchase Orders"  done={hasOrders} active={hasSent} />
          </Flex>
        </SectionCard>
      )}

      {/* ── Shortfall chart ── */}
      {plan && shortfallItems.length > 0 && (
        <SectionCard title="Material Shortfall Overview" mb={4}>
          <Box h="180px">
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <RTooltip
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid #E2E8F0" }}
                  formatter={(v, n) => [`${v}`, n === "shortfall" ? "Shortfall" : "Required"]}
                />
                <Bar dataKey="required" fill="#BFDBFE" radius={[3,3,0,0]} name="required" />
                <Bar dataKey="shortfall" fill="#EF4444" radius={[3,3,0,0]} name="shortfall">
                  {chartData.map((_, i) => <Cell key={i} fill="#EF4444" />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Box>
          <HStack spacing={4} mt={2} justify="center">
            <HStack spacing={1}><Box w="10px" h="10px" bg="#BFDBFE" borderRadius="2px" /><Text fontSize="10px" color={muted}>Required</Text></HStack>
            <HStack spacing={1}><Box w="10px" h="10px" bg="#EF4444" borderRadius="2px" /><Text fontSize="10px" color={muted}>Shortfall (to purchase)</Text></HStack>
          </HStack>
        </SectionCard>
      )}

      {/* ── Material shortfall table ── */}
      {plan && shortfallItems.length > 0 && (
        <SectionCard
          title={`Shortfall Materials — ${shortfallItems.length} item${shortfallItems.length !== 1 ? "s" : ""}`}
          mb={4}
        >
          <VStack align="stretch" spacing={3}>
            {shortfallItems.map(item => {
              const urg        = urgency(item.shortfall, item.required_qty);
              const selected   = supplierFor[item.material_id] || item.recommended_supplier;
              const isExpanded = expanded.has(item.material_id);
              const isLoading  = rankLoading.has(item.material_id);
              const isSent     = smsSentIds.has(item.material_id);
              const fullRank   = rankings[item.material_id] || item.ranked_suppliers || [];

              return (
                <Box key={item.material_id}
                  border="1px solid" borderColor={border}
                  borderRadius="xl" overflow="hidden"
                >
                  {/* ── Material row ── */}
                  <Flex
                    p={4} align={{ base: "flex-start", md: "center" }}
                    direction={{ base: "column", md: "row" }}
                    gap={3} flexWrap="wrap"
                    bg={isSent ? useColorModeValue("green.50", "rgba(22,101,52,0.12)") : bg}
                  >
                    {/* Urgency dot */}
                    <Box w="8px" h="8px" borderRadius="full"
                      bg={`${urg.color}.400`} flexShrink={0} mt={{ base: 1, md: 0 }} />

                    {/* Material info */}
                    <Box flex="2" minW="140px">
                      <Text fontWeight="700" fontSize="sm" color={useColorModeValue("#1A2535","rgba(200,215,235,0.9)")}>
                        {item.material_name}
                      </Text>
                      <HStack spacing={2} mt={0.5} flexWrap="wrap">
                        <Badge colorScheme={urg.color} fontSize="9px" borderRadius="md">
                          {urg.label}
                        </Badge>
                        {isSent && (
                          <Badge colorScheme="green" fontSize="9px" borderRadius="md">
                            ✓ SMS Sent
                          </Badge>
                        )}
                      </HStack>
                    </Box>

                    {/* Quantities */}
                    <SimpleGrid columns={3} spacing={3} flex="2" minW="200px">
                      <Box textAlign="center">
                        <Text fontSize="9px" color={muted} textTransform="uppercase" fontWeight="700">Required</Text>
                        <Text fontSize="13px" fontWeight="700">{fmt(item.required_qty)} {item.unit}</Text>
                      </Box>
                      <Box textAlign="center">
                        <Text fontSize="9px" color={muted} textTransform="uppercase" fontWeight="700">In Stock</Text>
                        <Text fontSize="13px" fontWeight="700" color="green.500">{fmt(item.current_stock)} {item.unit}</Text>
                      </Box>
                      <Box textAlign="center">
                        <Text fontSize="9px" color={muted} textTransform="uppercase" fontWeight="700">To Purchase</Text>
                        <Text fontSize="13px" fontWeight="800" color="red.500">{fmt(item.shortfall)} {item.unit}</Text>
                      </Box>
                    </SimpleGrid>

                    {/* Selected supplier */}
                    {selected ? (
                      <Box
                        flex="2" minW="160px"
                        border="1px solid" borderColor="green.200"
                        borderRadius="lg" p={3} bg={useColorModeValue("green.50","rgba(22,101,52,0.1)")}
                      >
                        <HStack spacing={2} mb={1}>
                          <Box as={FiTruck} color="green.500" size="12px" />
                          <Text fontSize="10px" color="green.600" fontWeight="700" textTransform="uppercase">
                            Best Supplier
                          </Text>
                        </HStack>
                        <Text fontWeight="700" fontSize="sm" color={useColorModeValue("green.800","green.200")}>
                          {selected.name}
                        </Text>
                        <HStack spacing={3} mt={1}>
                          <ScoreBar score={selected.score} />
                          {selected.unit_price && (
                            <Text fontSize="11px" color={muted}>Rs.{Number(selected.unit_price).toFixed(2)}/{item.unit}</Text>
                          )}
                          {selected.lead_time_days && (
                            <HStack spacing={1}>
                              <Box as={FiClock} size="10px" color={muted} />
                              <Text fontSize="10px" color={muted}>{selected.lead_time_days}d</Text>
                            </HStack>
                          )}
                        </HStack>
                      </Box>
                    ) : (
                      <Box flex="2" minW="160px">
                        <Text fontSize="xs" color="red.400">No supplier assigned</Text>
                      </Box>
                    )}

                    {/* Actions */}
                    <HStack spacing={2} flexShrink={0}>
                      <Tooltip label={isExpanded ? "Hide suppliers" : "View all suppliers"}>
                        <IconButton
                          size="sm" variant="outline" borderRadius="lg"
                          icon={isExpanded
                            ? <Box as={FiChevronUp} size="15px" />
                            : <Box as={FiChevronDown} size="15px" />
                          }
                          isLoading={isLoading}
                          onClick={() => toggleExpand(item)}
                          aria-label="Toggle suppliers"
                        />
                      </Tooltip>
                      <Tooltip label={isSent ? "SMS already sent" : "Send purchase request SMS"}>
                        <Button
                          size="sm" borderRadius="lg"
                          colorScheme={isSent ? "green" : "blue"}
                          variant={isSent ? "outline" : "solid"}
                          leftIcon={isSent ? <FiCheckCircle /> : <FiSend />}
                          isDisabled={!selected}
                          onClick={() => selected && openSmsFor(item, selected)}
                        >
                          {isSent ? "Sent" : "Send SMS"}
                        </Button>
                      </Tooltip>
                    </HStack>
                  </Flex>

                  {/* ── Expanded: full supplier ranking ── */}
                  <Collapse in={isExpanded} animateOpacity>
                    <Box borderTopWidth="1px" borderColor={border} bg={useColorModeValue("gray.50","#0F172A")} p={4}>
                      <Text fontSize="11px" fontWeight="700" color={muted}
                        textTransform="uppercase" letterSpacing="wide" mb={3}>
                        Supplier Ranking for {item.material_name}
                      </Text>

                      {isLoading ? (
                        <Center py={4}><Spinner size="sm" color="blue.400" /></Center>
                      ) : fullRank.length === 0 ? (
                        <Text fontSize="sm" color={muted} py={2}>No suppliers found for this material.</Text>
                      ) : (
                        <TableContainer>
                          <Table size="sm" variant="simple">
                            <Thead>
                              <Tr bg={theadBg}>
                                <Th fontSize="9px">Rank</Th>
                                <Th fontSize="9px">Supplier</Th>
                                <Th fontSize="9px">Score</Th>
                                <Th fontSize="9px">Price</Th>
                                <Th fontSize="9px">Availability</Th>
                                <Th fontSize="9px">Lead Time</Th>
                                <Th fontSize="9px">Reliability</Th>
                                <Th fontSize="9px">Select</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {fullRank.map((s, i) => {
                                const isSelected = selected?.id === s.id || selected?.name === s.name;
                                return (
                                  <Tr key={s.id || i} _hover={{ bg: rowHover }}
                                    bg={isSelected ? useColorModeValue("green.50","rgba(22,101,52,0.1)") : undefined}>
                                    <Td>
                                      <Center
                                        w="22px" h="22px" borderRadius="full" fontSize="10px" fontWeight="800"
                                        bg={i === 0 ? "yellow.400" : i === 1 ? "gray.300" : i === 2 ? "orange.300" : "gray.100"}
                                        color={i < 3 ? "white" : "gray.600"}
                                      >
                                        {i + 1}
                                      </Center>
                                    </Td>
                                    <Td>
                                      <Text fontWeight="600" fontSize="12px">{s.name}</Text>
                                      {s.phone && (
                                        <HStack spacing={1} mt={0.5}>
                                          <Box as={FiPhone} size="9px" color={muted} />
                                          <Text fontSize="10px" color={muted}>{s.phone}</Text>
                                        </HStack>
                                      )}
                                    </Td>
                                    <Td><ScoreBar score={s.score} /></Td>
                                    <Td>
                                      <Text fontSize="12px" fontWeight="600">
                                        {s.unit_price ? `Rs.${Number(s.unit_price).toFixed(2)}` : "—"}
                                      </Text>
                                    </Td>
                                    <Td>
                                      <Badge colorScheme={availColor(s.availability)} fontSize="9px" borderRadius="md">
                                        {(s.availability || "UNKNOWN").replace("_", " ")}
                                      </Badge>
                                    </Td>
                                    <Td>
                                      <Text fontSize="12px">{s.lead_time_days ? `${s.lead_time_days} days` : "—"}</Text>
                                    </Td>
                                    <Td>
                                      <HStack spacing={1}>
                                        <Box as={FiStar} size="10px" color="yellow.400" />
                                        <Text fontSize="12px">{s.reliability_score ?? "—"}/10</Text>
                                      </HStack>
                                    </Td>
                                    <Td>
                                      {isSelected ? (
                                        <Badge colorScheme="green" fontSize="9px" borderRadius="md">✓ Selected</Badge>
                                      ) : (
                                        <Button size="xs" variant="outline" colorScheme="blue" borderRadius="md"
                                          onClick={() => setSupplierFor(prev => ({ ...prev, [item.material_id]: s }))}>
                                          Select
                                        </Button>
                                      )}
                                    </Td>
                                  </Tr>
                                );
                              })}
                            </Tbody>
                          </Table>
                        </TableContainer>
                      )}
                    </Box>
                  </Collapse>
                </Box>
              );
            })}
          </VStack>

          {/* Bulk actions */}
          <Flex mt={5} gap={3} justify="flex-end" flexWrap="wrap">
            <Button
              leftIcon={<FiShoppingCart />}
              colorScheme="purple" variant="outline" size="sm" borderRadius="lg"
              isLoading={creatingOrders} loadingText="Creating…"
              onClick={createOrders}
            >
              Create Draft Purchase Orders
            </Button>
            <Button
              leftIcon={<FiSend />}
              colorScheme="blue" size="sm" borderRadius="lg"
              isDisabled={shortfallItems.every(i => smsSentIds.has(i.material_id))}
              onClick={() => {
                const pending = shortfallItems.find(i =>
                  !smsSentIds.has(i.material_id) && supplierFor[i.material_id]
                );
                if (pending) openSmsFor(pending, supplierFor[pending.material_id]);
              }}
            >
              Send Next SMS
            </Button>
          </Flex>
        </SectionCard>
      )}

      {/* ── No shortfalls ── */}
      {plan && shortfallItems.length === 0 && (
        <SectionCard mb={4}>
          <Flex direction="column" align="center" py={8} gap={3}>
            <Center w="64px" h="64px" borderRadius="full" bg="green.50">
              <Box as={FiCheckCircle} size="28px" color="green.500" />
            </Center>
            <Text fontWeight="700" color="green.700" fontSize="lg">All stock levels are sufficient</Text>
            <Text fontSize="sm" color={muted} textAlign="center">
              No material shortfalls were found for {MONTHS[planForm.month - 1]} {planForm.year}. No purchases required.
            </Text>
          </Flex>
        </SectionCard>
      )}

      {/* ── Created purchase orders ── */}
      {ordersCreated.length > 0 && (
        <SectionCard title="Draft Purchase Orders Created" mb={4}>
          <VStack align="stretch" spacing={3}>
            {ordersCreated.map((order, i) => (
              <Flex key={order.id || i}
                p={4} border="1px solid" borderColor="purple.200"
                borderRadius="xl" bg={useColorModeValue("purple.50","rgba(88,28,135,0.1)")}
                align="center" gap={4} flexWrap="wrap"
              >
                <Center w="36px" h="36px" borderRadius="lg" bg="purple.100" flexShrink={0}>
                  <Box as={FiShoppingCart} color="purple.600" size="16px" />
                </Center>
                <Box flex={1} minW="140px">
                  <Text fontWeight="700" fontSize="sm">
                    PO #{order.id || i + 1} — {order.supplier_name || "Supplier"}
                  </Text>
                  <Text fontSize="xs" color={muted}>
                    {order.items_count || "—"} item(s) · Total: Rs.{Number(order.total_amount || 0).toFixed(2)}
                  </Text>
                </Box>
                <Badge colorScheme="orange" borderRadius="md" fontSize="xs">
                  {order.status || "DRAFT"}
                </Badge>
              </Flex>
            ))}
          </VStack>
        </SectionCard>
      )}

      {/* ── Initial empty state ── */}
      {!plan && !loadingPlan && (
        <SectionCard>
          <Flex direction="column" align="center" py={12} gap={4}>
            <Center w="80px" h="80px" borderRadius="full"
              bg={useColorModeValue("blue.50","rgba(59,130,246,0.1)")}>
              <Box as={FiZap} size="32px" color="blue.400" />
            </Center>
            <Box textAlign="center">
              <Text fontWeight="800" fontSize="xl" color={useColorModeValue("#1A2535","rgba(200,215,235,0.9)")}>
                Generate a Supply Plan
              </Text>
              <Text fontSize="sm" color={muted} mt={2} maxW="420px">
                Select a month and click <strong>Generate Supply Plan</strong> to see material
                shortfalls, ranked suppliers, and send purchase request SMS.
              </Text>
            </Box>
            <Flex gap={6} mt={2} wrap="wrap" justify="center">
              {[
                { icon: FiPackage,     label: "Material Shortfalls" },
                { icon: FiUsers,       label: "Ranked Suppliers"    },
                { icon: FiSend,        label: "SMS Purchase Request" },
                { icon: FiShoppingCart,label: "Purchase Orders"     },
              ].map(({ icon, label }) => (
                <VStack key={label} spacing={1}>
                  <Center w="40px" h="40px" borderRadius="lg"
                    bg={useColorModeValue("gray.100","rgba(255,255,255,0.05)")}>
                    <Box as={icon} size="18px" color={muted} />
                  </Center>
                  <Text fontSize="10px" color={muted} fontWeight="600">{label}</Text>
                </VStack>
              ))}
            </Flex>
          </Flex>
        </SectionCard>
      )}

      {/* ── SMS Modal ── */}
      <Modal isOpen={smsDisc.isOpen} onClose={smsDisc.onClose} size="lg">
        <ModalOverlay bg="blackAlpha.400" backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl" overflow="hidden">
          {/* Green accent stripe */}
          <Box h="3px" bgGradient="linear(90deg, #1B5E20, #2E7D32, #4ade80, #2E7D32, #1B5E20)" />

          <ModalHeader>
            <HStack spacing={3}>
              <Center w="36px" h="36px" borderRadius="lg" bg="blue.50">
                <Box as={FiSend} color="blue.500" size="17px" />
              </Center>
              <Box>
                <Text fontSize="15px" fontWeight="800">Send Purchase Request</Text>
                {smsItem && (
                  <Text fontSize="12px" fontWeight="400" color="gray.400" mt={0.5}>
                    {smsItem.item.material_name} · {fmt(smsItem.item.shortfall)} {smsItem.item.unit}
                  </Text>
                )}
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody pb={2}>
            {smsItem && (
              <VStack spacing={4} align="stretch">
                {/* Supplier info */}
                <Flex
                  p={3} bg={useColorModeValue("green.50","rgba(22,101,52,0.12)")}
                  border="1px solid" borderColor="green.200" borderRadius="xl"
                  align="center" gap={3}
                >
                  <Center w="32px" h="32px" borderRadius="lg" bg="green.100">
                    <Box as={FiTruck} color="green.600" size="14px" />
                  </Center>
                  <Box>
                    <Text fontSize="13px" fontWeight="700" color="green.800">
                      {smsItem.supplier.name}
                    </Text>
                    <HStack spacing={3} mt={0.5}>
                      <ScoreBar score={smsItem.supplier.score} />
                      {smsItem.supplier.unit_price && (
                        <Text fontSize="11px" color="gray.500">
                          Rs.{Number(smsItem.supplier.unit_price).toFixed(2)}/{smsItem.item.unit}
                        </Text>
                      )}
                    </HStack>
                  </Box>
                </Flex>

                {/* Phone */}
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase" mb={1}>
                    Supplier Phone Number
                  </FormLabel>
                  <Input
                    value={smsPhone} onChange={e => setSmsPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                    borderRadius="xl" borderColor="#D1E0F0" borderWidth="1.5px"
                    _focus={{ borderColor: "#2E7D32", boxShadow: "0 0 0 3px rgba(46,125,50,0.11)" }}
                    leftIcon={<FiPhone />}
                    size="sm"
                  />
                </FormControl>

                {/* Delivery date */}
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase" mb={1}>
                    Requested Delivery Date
                  </FormLabel>
                  <Input
                    type="date" value={smsDelivery} onChange={e => setSmsDelivery(e.target.value)}
                    borderRadius="xl" borderColor="#D1E0F0" borderWidth="1.5px"
                    _focus={{ borderColor: "#2E7D32", boxShadow: "0 0 0 3px rgba(46,125,50,0.11)" }}
                    size="sm"
                  />
                </FormControl>

                {/* SMS preview */}
                <Box>
                  <HStack mb={2} spacing={2}>
                    <Box as={FiMessageSquare} size="13px" color={muted} />
                    <Text fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase">
                      SMS Preview
                    </Text>
                  </HStack>
                  <Box
                    p={4}
                    bg={useColorModeValue("gray.50","rgba(255,255,255,0.03)")}
                    border="1px solid" borderColor={useColorModeValue("gray.200","rgba(255,255,255,0.06)")}
                    borderRadius="xl" fontFamily="mono" fontSize="12px"
                    color={useColorModeValue("gray.700","gray.300")}
                    whiteSpace="pre-wrap" lineHeight="1.6"
                  >
                    {smsPreview()}
                  </Box>
                </Box>

                <Alert status="info" borderRadius="xl" fontSize="xs">
                  <AlertIcon boxSize={3} />
                  SMS will be sent via Twilio to the phone number above and logged in Notifications.
                </Alert>
              </VStack>
            )}
          </ModalBody>

          <ModalFooter gap={3}>
            <Button variant="ghost" size="sm" borderRadius="lg" onClick={smsDisc.onClose}>
              Cancel
            </Button>
            <Button
              leftIcon={smsSending ? <Spinner size="xs" /> : <FiSend />}
              colorScheme="blue" size="sm" borderRadius="lg"
              isLoading={smsSending} loadingText="Sending…"
              onClick={sendSms}
            >
              Send SMS
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
