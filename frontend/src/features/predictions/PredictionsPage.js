import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  VStack, HStack, Text, Badge, Spinner, Flex, Divider, Progress,
  Select, FormControl, FormLabel, NumberInput, NumberInputField,
  Alert, AlertIcon, AlertDescription, AlertTitle, useToast, IconButton,
  Input, SimpleGrid, Tooltip, useColorModeValue, Center, Stat,
  StatLabel, StatNumber, StatHelpText,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure,
} from "@chakra-ui/react";
import {
  FiPlay, FiSend, FiInfo, FiTrendingUp, FiTrendingDown,
  FiMinus, FiAlertCircle, FiAlertTriangle, FiCheckCircle,
  FiPackage, FiBarChart2, FiCalendar, FiArrowUp,
} from "react-icons/fi";
import { predictionsApi } from "../../api/predictions";
import { productsApi } from "../../api/products";
import { suppliersApi } from "../../api/suppliers";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ── Trend helpers ───────────────────────────────────────────────────────────
function calcTrend(history) {
  const nonZero = history.filter(v => v > 0);
  if (nonZero.length < 4) return { pct: 0, dir: "stable" };
  const last3  = history.slice(-3).reduce((a, b) => a + b, 0) / 3;
  const prev3  = history.slice(-6, -3).reduce((a, b) => a + b, 0) / 3;
  if (prev3 === 0) return { pct: 0, dir: "stable" };
  const pct = ((last3 - prev3) / prev3) * 100;
  const dir = pct > 5 ? "up" : pct < -5 ? "down" : "stable";
  return { pct: Math.abs(pct).toFixed(1), dir };
}

function getUrgency(shortfall, required) {
  const s = Number(shortfall), r = Number(required);
  if (r === 0 || s <= 0) return { level: "ok",       color: "green",  label: "Sufficient",    icon: FiCheckCircle };
  const pct = s / r;
  if (pct > 0.6)         return { level: "critical", color: "red",    label: "Critical",      icon: FiAlertCircle };
  if (pct > 0.3)         return { level: "high",     color: "orange", label: "High Urgency",  icon: FiAlertTriangle };
  return                        { level: "medium",   color: "yellow", label: "Moderate",      icon: FiAlertTriangle };
}

// ── SparkLine SVG ────────────────────────────────────────────────────────────
function SparkLine({ history, predicted, w = 220, h = 56 }) {
  const vals = [...history, predicted].map(Number);
  const max = Math.max(...vals, 1);
  const pad = 4;
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  const step = iw / (vals.length - 1);

  const toX = i => pad + i * step;
  const toY = v => pad + ih - (v / max) * ih;

  // polyline for history
  const histPts = history.map((v, i) => `${toX(i)},${toY(Number(v))}`).join(" ");
  // predicted dot position
  const predX = toX(history.length);
  const predY = toY(Number(predicted));

  // area fill
  const firstY = toY(Number(history[0]));
  const lastHistX = toX(history.length - 1);
  const lastHistY = toY(Number(history[history.length - 1]));
  const areaPath = `M ${pad} ${firstY} ${history.map((v, i) => `L ${toX(i)} ${toY(Number(v))}`).join(" ")} L ${lastHistX} ${h - pad} L ${pad} ${h - pad} Z`;

  return (
    <svg width={w} height={h} style={{ overflow: "visible" }}>
      {/* Area fill */}
      <path d={areaPath} fill="rgba(59,130,246,0.08)" />
      {/* History line */}
      <polyline points={histPts} fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinejoin="round" />
      {/* Dashed line to predicted */}
      <line x1={lastHistX} y1={lastHistY} x2={predX} y2={predY}
        stroke="#F97316" strokeWidth="1.5" strokeDasharray="4 3" />
      {/* History dots (every 3rd) */}
      {history.map((v, i) => i % 3 === 0 ? (
        <circle key={i} cx={toX(i)} cy={toY(Number(v))} r="2.5" fill="#3B82F6" />
      ) : null)}
      {/* Predicted dot */}
      <circle cx={predX} cy={predY} r="5" fill="white" stroke="#F97316" strokeWidth="2" />
      <circle cx={predX} cy={predY} r="2.5" fill="#F97316" />
    </svg>
  );
}

// ── Trend Badge ──────────────────────────────────────────────────────────────
function TrendBadge({ history }) {
  const { pct, dir } = calcTrend(history);
  const cfg = {
    up:     { icon: FiTrendingUp,   color: "green",  label: `+${pct}% vs prev 3mo` },
    down:   { icon: FiTrendingDown, color: "red",    label: `-${pct}% vs prev 3mo` },
    stable: { icon: FiMinus,        color: "gray",   label: "Stable demand"         },
  }[dir];
  return (
    <Badge colorScheme={cfg.color} variant="subtle" px={3} py={1} borderRadius="lg" fontSize="xs">
      <HStack spacing={1}>
        <Box as={cfg.icon} size="12px" />
        <Text>{cfg.label}</Text>
      </HStack>
    </Badge>
  );
}

// ── Confidence ring ──────────────────────────────────────────────────────────
function ConfidenceRing({ value }) {
  const r = 22, circ = 2 * Math.PI * r;
  const fill = (value / 100) * circ;
  const color = value >= 70 ? "#22C55E" : value >= 40 ? "#F97316" : "#EF4444";
  return (
    <Box position="relative" w="64px" h="64px">
      <svg width="64" height="64" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} fill="none" stroke="#E2E8F0" strokeWidth="5" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="5"
          strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
          transform="rotate(-90 32 32)" />
      </svg>
      <Center position="absolute" inset={0} flexDir="column">
        <Text fontSize="md" fontWeight="800" color={color} lineHeight="1">{value}</Text>
        <Text fontSize="7px" color="gray.500" fontWeight="600">%</Text>
      </Center>
    </Box>
  );
}

// ── Stat mini card ───────────────────────────────────────────────────────────
function MiniStat({ label, value, sub, accent }) {
  return (
    <Box textAlign="center">
      <Text fontSize="xs" color="gray.500" fontWeight="600" textTransform="uppercase" letterSpacing="wide">{label}</Text>
      <Text fontSize="xl" fontWeight="800" color={accent} mt={0.5}>{value}</Text>
      {sub && <Text fontSize="xs" color="gray.400">{sub}</Text>}
    </Box>
  );
}

// ── Supply coverage bar ──────────────────────────────────────────────────────
function CoverageBar({ required, current }) {
  const req = Number(required), cur = Number(current);
  const pct = req > 0 ? Math.min(100, (cur / req) * 100) : 100;
  const color = pct >= 100 ? "green" : pct >= 50 ? "orange" : "red";
  return (
    <Box>
      <Flex justify="space-between" mb={0.5}>
        <Text fontSize="xs" color="gray.500">Stock coverage</Text>
        <Text fontSize="xs" fontWeight="700" color={`${color}.600`}>{pct.toFixed(0)}%</Text>
      </Flex>
      <Progress value={pct} colorScheme={color} size="sm" borderRadius="full" />
    </Box>
  );
}

// ── Supply Item Card ──────────────────────────────────────────────────────────
function SupplyCard({ item, onSendSms, cardBg, panelBg, border, muted }) {
  const urgency     = getUrgency(item.shortfall, item.required_qty);
  const isSufficient = Number(item.shortfall) <= 0;
  const topSupplier  = item.ranked_suppliers?.[0];
  const safetyQty    = (Number(item.shortfall) * 1.1).toFixed(1);  // +10% safety buffer

  const accentBg   = isSufficient ? "green.50" : urgency.color === "red" ? "red.50" : urgency.color === "orange" ? "orange.50" : "yellow.50";
  const accentBorder = isSufficient ? "green.200" : urgency.color === "red" ? "red.200" : urgency.color === "orange" ? "orange.200" : "yellow.200";

  return (
    <Box bg={cardBg} borderWidth="1px" borderColor={accentBorder} borderRadius="xl"
      borderLeftWidth="4px" overflow="hidden">
      <Box px={5} py={4}>
        <Flex justify="space-between" align="flex-start" wrap="wrap" gap={3}>
          {/* Left: material info */}
          <Box flex={1} minW="200px">
            <HStack mb={2} spacing={2} wrap="wrap">
              <Text fontWeight="700" fontSize="md">{item.material_name}</Text>
              <Badge
                colorScheme={urgency.color === "yellow" ? "yellow" : urgency.color}
                variant={isSufficient ? "subtle" : "solid"}
                borderRadius="md" px={2} fontSize="xs">
                <HStack spacing={1}>
                  <Box as={urgency.icon} size="11px" />
                  <Text>{urgency.label}</Text>
                </HStack>
              </Badge>
            </HStack>

            {/* Stock figures */}
            <SimpleGrid columns={3} spacing={4} mb={3}>
              <Box>
                <Text fontSize="xs" color={muted}>Required</Text>
                <Text fontWeight="700" fontSize="sm">{Number(item.required_qty).toFixed(1)} {item.material_unit}</Text>
              </Box>
              <Box>
                <Text fontSize="xs" color={muted}>In Stock</Text>
                <Text fontWeight="700" fontSize="sm" color={isSufficient ? "green.600" : "red.600"}>
                  {Number(item.current_stock).toFixed(1)} {item.material_unit}
                </Text>
              </Box>
              {!isSufficient ? (
                <Box>
                  <Text fontSize="xs" color={muted}>Shortfall</Text>
                  <Text fontWeight="700" fontSize="sm" color="red.600">
                    {Number(item.shortfall).toFixed(1)} {item.material_unit}
                  </Text>
                </Box>
              ) : (
                <Box>
                  <Text fontSize="xs" color={muted}>Surplus</Text>
                  <Text fontWeight="700" fontSize="sm" color="green.600">
                    {(Number(item.current_stock) - Number(item.required_qty)).toFixed(1)} {item.material_unit}
                  </Text>
                </Box>
              )}
            </SimpleGrid>

            <CoverageBar required={item.required_qty} current={item.current_stock} />
          </Box>

          {/* Right: supplier + action */}
          {!isSufficient && topSupplier && (
            <Box minW="220px" maxW="260px" bg={panelBg} borderRadius="xl" p={3}
              borderWidth="1px" borderColor={border}>
              <Text fontSize="xs" color={muted} fontWeight="700" textTransform="uppercase"
                letterSpacing="wide" mb={2}>Best Supplier</Text>
              <HStack justify="space-between" mb={2}>
                <Box>
                  <Text fontWeight="700" fontSize="sm">{topSupplier.supplier_name}</Text>
                  <HStack spacing={2} fontSize="xs" color={muted} flexWrap="wrap">
                    <Text>LKR {topSupplier.unit_price.toLocaleString()}/{item.material_unit}</Text>
                    <Text>·</Text>
                    <Text>{topSupplier.lead_time_days}d lead</Text>
                  </HStack>
                </Box>
                <Box textAlign="right">
                  <Text fontSize="xs" color={muted}>Score</Text>
                  <Text fontWeight="800" color="blue.500" fontSize="lg">{topSupplier.score}</Text>
                </Box>
              </HStack>
              <HStack spacing={2} mb={2} fontSize="xs" color={muted}>
                <Badge colorScheme={topSupplier.availability === "IN_STOCK" ? "green" : "orange"}
                  variant="subtle" fontSize="xs">
                  {topSupplier.availability.replace("_", " ")}
                </Badge>
                {topSupplier.lead_time_days <= 3 && (
                  <Badge colorScheme="blue" variant="subtle" fontSize="xs">Fast Delivery</Badge>
                )}
              </HStack>
              <Box mb={3} bg="orange.50" borderRadius="lg" px={3} py={2}
                borderWidth="1px" borderColor="orange.200">
                <Text fontSize="xs" color="orange.700">
                  Recommend ordering: <b>{safetyQty} {item.material_unit}</b> (+10% buffer)
                </Text>
              </Box>
              <Button size="sm" colorScheme="blue" leftIcon={<FiSend />} w="full"
                borderRadius="lg" onClick={() => onSendSms(topSupplier, item)}>
                Send Order SMS
              </Button>

              {item.ranked_suppliers.length > 1 && (
                <Box mt={3} pt={3} borderTopWidth="1px" borderColor={border}>
                  <Text fontSize="xs" color={muted} mb={1.5}>All ranked suppliers</Text>
                  {item.ranked_suppliers.slice(0, 3).map((s, i) => (
                    <Flex key={s.supplier_id} justify="space-between" align="center" mb={1.5}>
                      <HStack spacing={1}>
                        <Text fontSize="xs" color={muted}>#{i + 1}</Text>
                        <Text fontSize="xs" fontWeight={i === 0 ? "700" : "400"}>{s.supplier_name}</Text>
                      </HStack>
                      <HStack spacing={1}>
                        <Badge colorScheme={i === 0 ? "blue" : "gray"} variant="subtle" fontSize="xs">
                          {s.score}
                        </Badge>
                        {i > 0 && (
                          <IconButton icon={<FiSend />} size="xs" variant="ghost" colorScheme="blue"
                            borderRadius="md" onClick={() => onSendSms(s, item)} />
                        )}
                      </HStack>
                    </Flex>
                  ))}
                </Box>
              )}
            </Box>
          )}

          {isSufficient && (
            <Box bg="green.50" borderRadius="xl" p={4} borderWidth="1px" borderColor="green.200"
              textAlign="center" minW="140px">
              <Box as={FiCheckCircle} size="28px" color="#22C55E" mx="auto" mb={1} />
              <Text fontSize="sm" fontWeight="700" color="green.700">Well Stocked</Text>
              <Text fontSize="xs" color="green.600">No order needed</Text>
            </Box>
          )}
        </Flex>
      </Box>
    </Box>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
export default function PredictionsPage() {
  const today     = new Date();
  const nextMonth = today.getMonth() === 11 ? 1 : today.getMonth() + 2;
  const nextYear  = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();

  const [products, setProducts]   = useState([]);
  const [history, setHistory]     = useState([]);
  const [loadingHist, setLoadingHist] = useState(true);
  const [running, setRunning]     = useState(false);
  const [result, setResult]       = useState(null);
  const [mlStatus, setMlStatus]   = useState(null);

  const [selProduct, setSelProduct] = useState("");
  const [selYear, setSelYear]       = useState(String(nextYear));
  const [selMonth, setSelMonth]     = useState(String(nextMonth));

  const smsModal  = useDisclosure();
  const [smsTarget, setSmsTarget]   = useState(null);
  const [smsPhone, setSmsPhone]     = useState("");
  const [smsSending, setSmsSending] = useState(false);
  const [smsError, setSmsError]     = useState(null);
  const [smsSent, setSmsSent]       = useState(null);

  const toast = useToast();

  // ── Colors ──────────────────────────────────────────────────────────────
  const pageBg   = useColorModeValue("#F8FAFC","#0B1120");
  const cardBg   = useColorModeValue("white","#1E293B");
  const panelBg  = useColorModeValue("#F8FAFC","#0F172A");
  const border   = useColorModeValue("gray.100","gray.700");
  const muted    = useColorModeValue("gray.500","gray.400");
  const thColor  = useColorModeValue("gray.500","gray.400");
  const theadBg  = useColorModeValue("#F8FAFC","#0F172A");
  const rowHover = useColorModeValue("gray.50","#1a2744");

  // ── Load ────────────────────────────────────────────────────────────────
  const loadHistory = useCallback(async () => {
    try {
      const { data } = await predictionsApi.list();
      setHistory(data);
    } finally { setLoadingHist(false); }
  }, []);

  useEffect(() => {
    productsApi.list().then(r => {
      setProducts(r.data);
      if (r.data.length) setSelProduct(String(r.data[0].id));
    });
    loadHistory();
    predictionsApi.modelStatus().then(r => setMlStatus(r.data)).catch(() => {});
  }, [loadHistory]);

  // ── Run prediction ───────────────────────────────────────────────────────
  async function runPrediction() {
    setRunning(true); setResult(null);
    try {
      const { data } = await predictionsApi.run({
        product: Number(selProduct),
        year:    Number(selYear),
        month:   Number(selMonth),
      });
      setResult(data);
      loadHistory();
      toast({ title: "Prediction complete", status: "success", duration: 2000 });
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "Prediction failed", status: "error", duration: 4000 });
    } finally { setRunning(false); }
  }

  // ── SMS flow ─────────────────────────────────────────────────────────────
  function openSms(supplier, item) {
    setSmsTarget({ supplier, item });
    setSmsPhone(supplier.supplier_phone || "");
    setSmsError(null); setSmsSent(null);
    smsModal.onOpen();
  }

  async function sendSms() {
    if (!smsPhone.trim()) { setSmsError("Enter a phone number."); return; }
    setSmsSending(true); setSmsError(null);
    try {
      const { data } = await suppliersApi.sendSms(smsTarget.supplier.supplier_id, {
        material_id:   smsTarget.item.material,
        required_qty:  (Number(smsTarget.item.shortfall) * 1.1).toFixed(2),
        phone_override: smsPhone.trim(),
      });
      if (data.status === "SENT") {
        setSmsSent({ supplier: data.supplier_name, phone: data.phone, message: data.message });
      } else {
        setSmsError(data.error_message || "SMS delivery failed.");
      }
    } catch (err) {
      setSmsError(err?.response?.data?.detail || "Unexpected error sending SMS.");
    } finally { setSmsSending(false); }
  }

  // ── Derived result stats ─────────────────────────────────────────────────
  const historyArr  = result?.history_used || [];
  const nonZeroHist = historyArr.filter(v => v > 0);
  const avgMonthly  = nonZeroHist.length
    ? (nonZeroHist.reduce((a, b) => a + b, 0) / nonZeroHist.length).toFixed(0)
    : 0;
  const peakIdx     = historyArr.reduce((best, v, i) => v > historyArr[best] ? i : best, 0);
  const peakLabel   = MONTHS_SHORT[
    ((Number(selMonth) - 1 - (historyArr.length - peakIdx - 1)) % 12 + 12) % 12
  ];
  const peakVal     = historyArr[peakIdx] ? Math.round(historyArr[peakIdx]) : 0;
  const totalShortfalls = result?.supply_items?.filter(i => Number(i.shortfall) > 0).length || 0;
  const totalItems      = result?.supply_items?.length || 0;
  const readyItems      = totalItems - totalShortfalls;

  const years = [nextYear - 1, nextYear, nextYear + 1];

  return (
    <VStack align="stretch" spacing={6}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <Flex justify="space-between" align="flex-start" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg" fontWeight="700">Demand &amp; Supply Prediction</Heading>
          <Text color={muted} fontSize="sm" mt={0.5}>
            AI-powered forecast with supplier ranking and automated procurement alerts
          </Text>
        </Box>
        <HStack spacing={2} flexWrap="wrap">
          {mlStatus?.status === "trained" && (
            <Badge colorScheme="purple" variant="subtle" px={3} py={1} borderRadius="md" fontSize="xs">
              {mlStatus.best_model}
            </Badge>
          )}
          <Badge colorScheme="green" variant="subtle" px={3} py={1} borderRadius="md" fontSize="xs">
            AI-Enhanced
          </Badge>
        </HStack>
      </Flex>

      {/* ── ML Model Banner ─────────────────────────────────────────────── */}
      {mlStatus && (
        <Box bg={mlStatus.status === "trained" ? "#0F2D6B" : "#1E293B"}
          borderRadius="xl" p={4} color="white">
          <Flex align="center" justify="space-between" wrap="wrap" gap={3}>
            <HStack spacing={5} flexWrap="wrap">
              <Box>
                <Text fontSize="xs" color="whiteAlpha.600" textTransform="uppercase" letterSpacing="wide">Active Model</Text>
                <Text fontWeight="800" fontSize="md">{mlStatus.best_model}</Text>
              </Box>
              {mlStatus.status === "trained" && (
                <>
                  <Box borderLeftWidth="1px" borderColor="whiteAlpha.300" pl={4}>
                    <Text fontSize="xs" color="whiteAlpha.600">Accuracy (MAPE)</Text>
                    <Text fontWeight="700"
                      color={mlStatus.mape < 20 ? "#4ADE80" : mlStatus.mape < 35 ? "#FBBF24" : "#F87171"}>
                      {mlStatus.mape}% error
                    </Text>
                  </Box>
                  <Box borderLeftWidth="1px" borderColor="whiteAlpha.300" pl={4}>
                    <Text fontSize="xs" color="whiteAlpha.600">Training Data</Text>
                    <Text fontWeight="700">{mlStatus.n_products} products × {mlStatus.n_months} months</Text>
                  </Box>
                  <Box borderLeftWidth="1px" borderColor="whiteAlpha.300" pl={4}>
                    <Text fontSize="xs" color="whiteAlpha.600">Blend</Text>
                    <Text fontWeight="700">70% ML + 30% EWMA</Text>
                  </Box>
                </>
              )}
            </HStack>
            <HStack spacing={2}>
              <Badge colorScheme={mlStatus.status === "trained" ? "green" : "gray"} variant="solid" px={2}>
                {mlStatus.status === "trained" ? "ML Active" : "Fallback"}
              </Badge>
            </HStack>
          </Flex>
        </Box>
      )}

      {/* ── Run Prediction Panel ─────────────────────────────────────────── */}
      <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl" boxShadow="sm" p={5}>
        <Text fontWeight="700" fontSize="sm" mb={4} color={muted}
          textTransform="uppercase" letterSpacing="wide">
          Configure Prediction
        </Text>
        <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={4} alignItems="flex-end">
          <FormControl>
            <FormLabel fontSize="sm" fontWeight="600">Product</FormLabel>
            <Select value={selProduct} onChange={e => setSelProduct(e.target.value)}
              borderRadius="lg">
              {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm" fontWeight="600">Month</FormLabel>
            <Select value={selMonth} onChange={e => setSelMonth(e.target.value)} borderRadius="lg">
              {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm" fontWeight="600">Year</FormLabel>
            <Select value={selYear} onChange={e => setSelYear(e.target.value)} borderRadius="lg">
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </Select>
          </FormControl>
          <Button colorScheme="blue" leftIcon={<FiPlay />} isLoading={running}
            loadingText="Running…" onClick={runPrediction} isDisabled={!selProduct}
            borderRadius="lg" size="md">
            Run Prediction
          </Button>
        </SimpleGrid>
      </Box>

      {running && (
        <Flex justify="center" align="center" py={12} gap={4} direction="column">
          <Spinner size="xl" color="blue.500" thickness="3px" />
          <Text color={muted} fontSize="sm">Running prediction pipeline…</Text>
        </Flex>
      )}

      {/* ── Prediction Result ────────────────────────────────────────────── */}
      {result && !running && (
        <VStack align="stretch" spacing={5}>

          {/* Demand forecast card */}
          <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl"
            boxShadow="sm" overflow="hidden">
            {/* Top bar */}
            <Flex bg="blue.600" px={5} py={3} align="center" justify="space-between" wrap="wrap" gap={2}>
              <HStack spacing={3}>
                <Box as={FiBarChart2} size="18px" color="white" />
                <Text fontWeight="700" color="white" fontSize="md">
                  Demand Forecast — {result.product_name}
                </Text>
                <Badge colorScheme="whiteAlpha" variant="solid" fontSize="xs"
                  bg="whiteAlpha.300" borderRadius="md">
                  {MONTHS[result.month - 1]} {result.year}
                </Badge>
              </HStack>
              <HStack spacing={2}>
                <Badge px={2} py={0.5} borderRadius="md"
                  bg={result.model_used?.includes("AI") ? "purple.600" : "blue.800"}
                  color="white" fontSize="xs">
                  {result.model_used}
                </Badge>
              </HStack>
            </Flex>

            <Box p={5}>
              <Flex gap={6} wrap="wrap" align="flex-start">

                {/* Confidence ring + predicted qty */}
                <Flex direction="column" align="center" gap={2} minW="100px">
                  <ConfidenceRing value={result.confidence} />
                  <Text fontSize="xs" color={muted} textAlign="center" fontWeight="600">
                    Confidence
                  </Text>
                </Flex>

                {/* Main predicted number */}
                <Box flex={1} minW="160px">
                  <Text fontSize="xs" color={muted} fontWeight="600" textTransform="uppercase"
                    letterSpacing="wide">Predicted Demand</Text>
                  <HStack align="baseline" spacing={2} mt={1}>
                    <Text fontSize="3xl" fontWeight="800" color="blue.600">
                      {Number(result.predicted_qty).toFixed(0)}
                    </Text>
                    <Text fontSize="sm" color={muted}>units</Text>
                  </HStack>
                  <Box mt={2}>
                    <TrendBadge history={result.history_used} />
                  </Box>
                  {result.confidence < 40 && (
                    <Alert status="warning" borderRadius="lg" mt={3} py={2} fontSize="sm">
                      <AlertIcon />
                      <AlertDescription>
                        Low confidence — add more orders to improve accuracy.
                      </AlertDescription>
                    </Alert>
                  )}
                </Box>

                {/* Sparkline chart */}
                {historyArr.length > 0 && (
                  <Box minW="220px" flex={2}>
                    <Text fontSize="xs" color={muted} fontWeight="600" mb={1.5}>
                      12-Month Sales History &amp; Forecast
                    </Text>
                    <SparkLine
                      history={historyArr}
                      predicted={Number(result.predicted_qty)}
                    />
                    <Flex justify="space-between" mt={1}>
                      <Text fontSize="10px" color={muted}>12 months ago</Text>
                      <HStack spacing={3}>
                        <HStack spacing={1}>
                          <Box w="10px" h="2px" bg="blue.500" borderRadius="full" display="inline-block" />
                          <Text fontSize="10px" color={muted}>Actual</Text>
                        </HStack>
                        <HStack spacing={1}>
                          <Box w="10px" h="2px" borderRadius="full" display="inline-block"
                            style={{ background: "repeating-linear-gradient(90deg,#F97316 0,#F97316 4px,transparent 4px,transparent 7px)" }} />
                          <Text fontSize="10px" color={muted}>Forecast</Text>
                        </HStack>
                      </HStack>
                      <Text fontSize="10px" color="orange.500" fontWeight="600">← {MONTHS_SHORT[result.month - 1]}</Text>
                    </Flex>
                  </Box>
                )}
              </Flex>

              {/* Insight stats row */}
              <Divider my={4} />
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                <MiniStat label="Avg Monthly" value={`${avgMonthly}`} sub="units/month" accent="blue.600" />
                <MiniStat label="Peak Demand" value={peakVal} sub={peakLabel} accent="orange.500" />
                <MiniStat label="Data Points" value={nonZeroHist.length} sub="months with orders" accent="purple.500" />
                <MiniStat label="Forecast Month" value={MONTHS_SHORT[result.month - 1]}
                  sub={String(result.year)} accent="green.600" />
              </SimpleGrid>
            </Box>
          </Box>

          {/* Supply Analysis */}
          {result.supply_items.length > 0 && (
            <Box>
              {/* Supply readiness header */}
              <Flex align="center" justify="space-between" mb={4} wrap="wrap" gap={3}>
                <Box>
                  <Heading size="sm" fontWeight="700">Supply Analysis</Heading>
                  <Text fontSize="xs" color={muted} mt={0.5}>
                    Raw material requirements based on predicted demand × BOM recipe
                  </Text>
                </Box>
                <HStack spacing={3} flexWrap="wrap">
                  {/* Readiness badge */}
                  <Badge colorScheme={readyItems === totalItems ? "green" : totalShortfalls >= 2 ? "red" : "orange"}
                    variant="subtle" px={3} py={1} borderRadius="lg" fontSize="sm">
                    {readyItems}/{totalItems} materials ready
                  </Badge>
                  {totalShortfalls > 0 && (
                    <Badge colorScheme="red" variant="solid" px={3} py={1} borderRadius="lg" fontSize="sm">
                      {totalShortfalls} shortfall{totalShortfalls > 1 ? "s" : ""}
                    </Badge>
                  )}
                </HStack>
              </Flex>

              {/* Overall readiness bar */}
              {totalItems > 0 && (
                <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl"
                  p={4} mb={4}>
                  <Flex justify="space-between" mb={2}>
                    <Text fontSize="sm" fontWeight="600">Supply Readiness</Text>
                    <Text fontSize="sm" fontWeight="700"
                      color={readyItems === totalItems ? "green.500" : "orange.500"}>
                      {Math.round((readyItems / totalItems) * 100)}%
                    </Text>
                  </Flex>
                  <Progress value={(readyItems / totalItems) * 100}
                    colorScheme={readyItems === totalItems ? "green" : readyItems < totalItems / 2 ? "red" : "orange"}
                    size="md" borderRadius="full" />
                  <HStack spacing={4} mt={2} fontSize="xs" color={muted} flexWrap="wrap">
                    {["ok","medium","high","critical"].map(lvl => {
                      const cnt = result.supply_items.filter(i => getUrgency(i.shortfall, i.required_qty).level === lvl).length;
                      if (!cnt) return null;
                      const colors = { ok: "green", medium: "yellow", high: "orange", critical: "red" };
                      const labels = { ok: "Sufficient", medium: "Moderate", high: "High Urgency", critical: "Critical" };
                      return (
                        <HStack key={lvl} spacing={1}>
                          <Box w="8px" h="8px" borderRadius="full" bg={`${colors[lvl]}.400`} />
                          <Text>{cnt} {labels[lvl]}</Text>
                        </HStack>
                      );
                    })}
                  </HStack>
                </Box>
              )}

              {/* Sort: critical first */}
              <VStack align="stretch" spacing={4}>
                {[...result.supply_items]
                  .sort((a, b) => {
                    const urgOrder = { critical: 0, high: 1, medium: 2, ok: 3 };
                    return urgOrder[getUrgency(a.shortfall, a.required_qty).level] -
                           urgOrder[getUrgency(b.shortfall, b.required_qty).level];
                  })
                  .map(item => (
                    <SupplyCard key={item.id} item={item} onSendSms={openSms}
                      cardBg={cardBg} panelBg={panelBg} border={border} muted={muted} />
                  ))
                }
              </VStack>

              {readyItems === totalItems && (
                <Alert status="success" borderRadius="xl" mt={4}>
                  <AlertIcon />
                  <Box>
                    <AlertTitle fontSize="sm">All Materials Stocked</AlertTitle>
                    <AlertDescription fontSize="sm">
                      No procurement action needed for this forecast period.
                    </AlertDescription>
                  </Box>
                </Alert>
              )}
            </Box>
          )}

          {result.supply_items.length === 0 && (
            <Alert status="info" borderRadius="xl">
              <AlertIcon />
              <Box>
                <AlertTitle fontSize="sm">No Recipe Defined</AlertTitle>
                <AlertDescription fontSize="sm">
                  Add ingredients (BOM) in the Products page to enable supply analysis.
                </AlertDescription>
              </Box>
            </Alert>
          )}
        </VStack>
      )}

      {/* ── Prediction History ───────────────────────────────────────────── */}
      <Box bg={cardBg} borderWidth="1px" borderColor={border} borderRadius="xl" boxShadow="sm">
        <Flex px={5} py={3} borderBottomWidth="1px" borderColor={border}
          justify="space-between" align="center">
          <HStack spacing={2}>
            <Box as={FiCalendar} size="16px" color={muted} />
            <Text fontWeight="700" fontSize="sm">Prediction History</Text>
          </HStack>
          <Badge colorScheme="gray" variant="subtle">{history.length} records</Badge>
        </Flex>
        {loadingHist ? (
          <Flex justify="center" py={8}><Spinner color="blue.500" /></Flex>
        ) : (
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg={theadBg}>
                <Tr>
                  <Th color={thColor}>Product</Th>
                  <Th color={thColor}>Month</Th>
                  <Th color={thColor} isNumeric>Predicted</Th>
                  <Th color={thColor} isNumeric>Actual</Th>
                  <Th color={thColor}>MAPE Error</Th>
                  <Th color={thColor}>Confidence</Th>
                  <Th color={thColor}>Model</Th>
                </Tr>
              </Thead>
              <Tbody>
                {history.map(p => (
                  <Tr key={p.id} _hover={{ bg: rowHover }}>
                    <Td fontWeight="600" fontSize="sm">{p.product_name}</Td>
                    <Td color={muted} fontSize="sm">{p.month_label}</Td>
                    <Td isNumeric fontWeight="600">{Number(p.predicted_qty).toFixed(0)}</Td>
                    <Td isNumeric color={muted}>
                      {p.actual_qty != null ? Number(p.actual_qty).toFixed(0) : "—"}
                    </Td>
                    <Td>
                      {p.mape != null
                        ? <Badge colorScheme={p.mape < 10 ? "green" : p.mape < 25 ? "orange" : "red"}
                            variant="subtle" borderRadius="md">
                            {p.mape}%
                          </Badge>
                        : <Text color={muted} fontSize="xs">Pending</Text>}
                    </Td>
                    <Td>
                      <HStack spacing={2}>
                        <Progress value={p.confidence}
                          colorScheme={p.confidence >= 70 ? "green" : p.confidence >= 40 ? "orange" : "red"}
                          size="xs" w="60px" borderRadius="full" />
                        <Text fontSize="xs" fontWeight="600">{p.confidence}%</Text>
                      </HStack>
                    </Td>
                    <Td>
                      <Badge variant="outline" borderRadius="md" fontSize="xs"
                        colorScheme={p.model_used?.includes("LightGBM") || p.model_used?.includes("XGBoost") ? "purple" : "gray"}>
                        {p.model_used}
                      </Badge>
                    </Td>
                  </Tr>
                ))}
                {history.length === 0 && (
                  <Tr>
                    <Td colSpan={7} textAlign="center" py={10} color={muted}>
                      No predictions yet. Configure above and click Run Prediction.
                    </Td>
                  </Tr>
                )}
              </Tbody>
            </Table>
          </TableContainer>
        )}
      </Box>

      {/* ══ SMS Modal ════════════════════════════════════════════════════ */}
      <Modal isOpen={smsModal.isOpen} onClose={smsModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700" pb={1}>
            <HStack spacing={2}>
              <Box as={FiSend} color="blue.500" />
              <Text>Send Supply Order SMS</Text>
            </HStack>
            {smsTarget && (
              <Text fontSize="sm" fontWeight="normal" color={muted} mt={1}>
                To: <b>{smsTarget.supplier.supplier_name}</b> · Material: <b>{smsTarget.item.material_name}</b>
              </Text>
            )}
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            {smsSent ? (
              <VStack spacing={4} align="stretch">
                <Alert status="success" borderRadius="xl" variant="left-accent">
                  <AlertIcon />
                  <Box>
                    <AlertTitle>SMS Sent Successfully!</AlertTitle>
                    <AlertDescription fontSize="sm" display="block" mt={1}>
                      Delivered to <b>{smsSent.supplier}</b> at <b>{smsSent.phone}</b>
                    </AlertDescription>
                  </Box>
                </Alert>
                {smsSent.message && (
                  <Box bg={panelBg} borderRadius="lg" p={4} borderWidth="1px" borderColor={border}>
                    <Text fontSize="xs" fontWeight="700" color={muted} mb={2}
                      textTransform="uppercase" letterSpacing="wide">Message Delivered</Text>
                    <Text fontSize="sm" whiteSpace="pre-line">{smsSent.message}</Text>
                  </Box>
                )}
              </VStack>
            ) : (
              <VStack spacing={4} align="stretch">
                {smsTarget && (
                  <Box bg="blue.50" borderRadius="xl" p={4} borderWidth="1px" borderColor="blue.100">
                    <Text fontSize="xs" fontWeight="700" color="blue.600" mb={2}
                      textTransform="uppercase" letterSpacing="wide">Order Details</Text>
                    <SimpleGrid columns={2} spacing={3} fontSize="sm">
                      <Box>
                        <Text color="blue.500" fontSize="xs">Material</Text>
                        <Text fontWeight="700" color="blue.800">{smsTarget.item.material_name}</Text>
                      </Box>
                      <Box>
                        <Text color="blue.500" fontSize="xs">Order Qty (shortfall +10%)</Text>
                        <Text fontWeight="700" color="blue.800">
                          {(Number(smsTarget.item.shortfall) * 1.1).toFixed(1)} {smsTarget.item.material_unit}
                        </Text>
                      </Box>
                      <Box>
                        <Text color="blue.500" fontSize="xs">Supplier Score</Text>
                        <Text fontWeight="700" color="blue.800">{smsTarget.supplier.score}/100</Text>
                      </Box>
                      <Box>
                        <Text color="blue.500" fontSize="xs">Lead Time</Text>
                        <Text fontWeight="700" color="blue.800">{smsTarget.supplier.lead_time_days} days</Text>
                      </Box>
                    </SimpleGrid>
                  </Box>
                )}

                {smsError && (
                  <Alert status="error" borderRadius="xl" variant="left-accent">
                    <AlertIcon as={FiAlertCircle} />
                    <Box>
                      <AlertTitle fontSize="sm">Cannot Send</AlertTitle>
                      <AlertDescription fontSize="sm">{smsError}</AlertDescription>
                    </Box>
                  </Alert>
                )}

                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Phone Number</FormLabel>
                  <Input value={smsPhone}
                    onChange={e => { setSmsPhone(e.target.value); setSmsError(null); }}
                    placeholder="+94711234567 or 0711234567"
                    borderRadius="lg" fontFamily="mono" />
                  <Text fontSize="xs" color={muted} mt={1}>
                    Pre-filled from supplier record. Edit if needed.
                  </Text>
                </FormControl>
              </VStack>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            {smsSent ? (
              <Button colorScheme="blue" onClick={smsModal.onClose} borderRadius="lg" w="full">Done</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={smsModal.onClose} borderRadius="lg">Cancel</Button>
                <Button colorScheme="blue" leftIcon={<FiSend />}
                  isLoading={smsSending} loadingText="Sending…"
                  isDisabled={!smsPhone.trim()}
                  onClick={sendSms} borderRadius="lg">
                  Send SMS
                </Button>
              </>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
