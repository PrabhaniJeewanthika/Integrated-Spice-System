import { useEffect, useState, useRef } from "react";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  VStack, HStack, Text, Badge, Spinner, Flex, Divider, Progress,
  Select, FormControl, FormLabel, NumberInput, NumberInputField,
  Alert, AlertIcon, AlertDescription, AlertTitle, IconButton,
  Input, SimpleGrid, Tooltip, useColorModeValue, Center, Tabs, TabList,
  Tab, TabPanels, TabPanel, Modal, ModalOverlay,
  ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton,
  AlertDialog, AlertDialogBody, AlertDialogFooter,
  AlertDialogHeader, AlertDialogContent, AlertDialogOverlay,
  useDisclosure, CircularProgress, CircularProgressLabel,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiPlay, FiSend, FiTrendingUp, FiTrendingDown, FiMinus,
  FiAlertCircle, FiAlertTriangle, FiCheckCircle,
  FiBarChart2, FiCalendar, FiAward, FiCpu, FiActivity,
  FiTarget, FiEdit2, FiRefreshCw, FiDownload,
  FiTrash2, FiLayers, FiZap,
} from "react-icons/fi";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip,
  CartesianGrid, Cell, Area, AreaChart, ReferenceLine,
  Legend, LabelList,
} from "recharts";
import { predictionsApi } from "../../api/predictions";
import { productsApi } from "../../api/products";
import { suppliersApi } from "../../api/suppliers";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";

// ── Constants ──────────────────────────────────────────────────────────────────
const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1];

const FESTIVAL_INFO = [
  { month: 4,  name: "Sinhala/Tamil New Year", boost: +35, icon: "🎊", color: "orange" },
  { month: 12, name: "Christmas / New Year",   boost: +30, icon: "🎄", color: "green"  },
  { month: 11, name: "Deepavali",               boost: +18, icon: "🪔", color: "yellow" },
  { month: 8,  name: "Esala Perahera",          boost: +10, icon: "🐘", color: "blue"   },
  { month: 2,  name: "Post-holiday low",        boost:  -8, icon: "📉", color: "red"    },
];

const SL_CLIMATE_SEASONS = [
  { months: [12,1,2,3],  name: "Maha / Northeast Monsoon", desc: "Drier in north; spice demand stable → slight uptick Dec", color: "#06B6D4" },
  { months: [4,5,6,7],   name: "Inter-Monsoon I / Yala",   desc: "Southwest rains; export spices peak; April festive spike",  color: "#22C55E" },
  { months: [8,9,10,11], name: "Southwest Monsoon",         desc: "High humidity affects storage; reliability score critical", color: "#F97316" },
];

const MODEL_DESCRIPTIONS = {
  "Prophet":       { desc: "Additive time-series model with holiday effects, best for long seasonality", color: "#8B5CF6" },
  "XGBoost":       { desc: "Gradient-boosted trees on engineered lag/seasonal features, robust ensemble", color: "#F97316" },
  "Random Forest": { desc: "Bagged decision trees, stable predictions, lower variance on sparse data", color: "#22C55E" },
  "LightGBM":      { desc: "Faster gradient boosting with leaf-wise growth, ideal for many products", color: "#06B6D4" },
  "Ridge":         { desc: "Regularised linear baseline; useful when data is limited", color: "#6B7280" },
  "SARIMA":        { desc: "Statistical seasonal ARIMA, explicit lag-12 season modelling per product", color: "#EC4899" },
};

const CATEGORY_COLORS = {
  curry_powder: "#F97316", whole_spice: "#8B5CF6", chilli: "#DC2626",
  herb: "#22C55E", seed: "#06B6D4", blend: "#06B6D4", other: "#6B7280",
};

// ── Helpers ────────────────────────────────────────────────────────────────────
function calcTrend(history) {
  const nonZero = history.filter(v => v > 0);
  if (nonZero.length < 4) return { pct: 0, dir: "stable" };
  const last3 = history.slice(-3).reduce((a, b) => a + b, 0) / 3;
  const prev3 = history.slice(-6, -3).reduce((a, b) => a + b, 0) / 3;
  if (prev3 === 0) return { pct: 0, dir: "stable" };
  const pct = ((last3 - prev3) / prev3) * 100;
  return { pct: Math.abs(pct).toFixed(1), dir: pct > 5 ? "up" : pct < -5 ? "down" : "stable" };
}

function getUrgency(shortfall, required) {
  const s = Number(shortfall), r = Number(required);
  if (r === 0 || s <= 0) return { level: "ok",       color: "green",  label: "Sufficient",   icon: FiCheckCircle };
  const pct = s / r;
  if (pct > 0.6)         return { level: "critical", color: "red",    label: "Critical",     icon: FiAlertCircle };
  if (pct > 0.3)         return { level: "high",     color: "orange", label: "High Urgency", icon: FiAlertTriangle };
  return                        { level: "medium",   color: "yellow", label: "Moderate",     icon: FiAlertTriangle };
}

function mapeColor(mape) {
  if (mape === null) return "gray";
  if (mape < 10) return "green";
  if (mape < 20) return "blue";
  if (mape < 35) return "orange";
  return "red";
}

function mapeGrade(mape) {
  if (mape === null) return "—";
  if (mape < 10)  return "Excellent";
  if (mape < 20)  return "Good";
  if (mape < 35)  return "Acceptable";
  return "Needs Data";
}

// ── Sub-components ─────────────────────────────────────────────────────────────
function TrendBadge({ history }) {
  const { pct, dir } = calcTrend(history);
  const props = {
    up:     { color: "green",  icon: FiTrendingUp,   label: `+${pct}%` },
    down:   { color: "red",    icon: FiTrendingDown, label: `-${pct}%` },
    stable: { color: "gray",   icon: FiMinus,        label: "Stable"   },
  }[dir];
  return (
    <Badge colorScheme={props.color} variant="subtle" borderRadius="md" px={2} py={0.5}>
      <HStack spacing={1}>
        <Box as={props.icon} size="11px" />
        <Text fontSize="xs">{props.label}</Text>
      </HStack>
    </Badge>
  );
}

function SparkLine({ history = [], predicted, w = 260, h = 60 }) {
  const vals = [...history.map(Number), Number(predicted)].filter(Number.isFinite);
  if (vals.length < 2) return null;
  const maxVal = Math.max(...vals, 1);
  const pad = 4;
  const iw = w - pad * 2, ih = h - pad * 2;
  const step = iw / (vals.length - 1);
  const toX = i => pad + i * step;
  const toY = v => pad + ih - (v / maxVal) * ih;

  const histPts = history.map((v, i) => `${toX(i)},${toY(Number(v))}`).join(" ");
  const lastHX = toX(history.length - 1), lastHY = toY(Number(history[history.length - 1]));
  const predX = toX(history.length), predY = toY(Number(predicted));
  const areaPath = `M ${pad} ${toY(Number(history[0]))} ${history.map((v, i) => `L ${toX(i)} ${toY(Number(v))}`).join(" ")} L ${lastHX} ${h - pad} L ${pad} ${h - pad} Z`;

  return (
    <svg width={w} height={h} style={{ overflow: "visible", display: "block" }}>
      <path d={areaPath} fill="rgba(59,130,246,0.08)" />
      <polyline points={histPts} fill="none" stroke="#06B6D4" strokeWidth="1.8" strokeLinejoin="round" />
      <line x1={lastHX} y1={lastHY} x2={predX} y2={predY}
        stroke="#F97316" strokeWidth="1.5" strokeDasharray="4 3" />
      <circle cx={predX} cy={predY} r="4" fill="#F97316" stroke="white" strokeWidth="1.5" />
    </svg>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
export default function PredictionsPage() {
  const [products,        setProducts]        = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [modelInfo, setModelInfo] = useState(null);

  // Forecast tab
  const [form,        setForm]        = useState({ product: "", year: CURRENT_YEAR, month: new Date().getMonth() + 1 });
  const [result,      setResult]      = useState(null);
  const [weeklyData,  setWeeklyData]  = useState(null);
  const [running,     setRunning]     = useState(false);
  const [loadingWeek, setLoadingWeek] = useState(false);

  // Ranking tab
  const [rankForm,    setRankForm]    = useState({ year: CURRENT_YEAR, month: new Date().getMonth() + 1 });
  const [rankData,    setRankData]    = useState([]);
  const [catFilter,   setCatFilter]   = useState("all");
  const [rankLoading, setRankLoading] = useState(false);

  // Analysis tab
  const [analysisProd,  setAnalysisProd]  = useState("");
  const [seasonal,      setSeasonal]      = useState(null);
  const [loadingSeason, setLoadingSeason] = useState(false);

  // Accuracy tab
  const [accuracy,      setAccuracy]      = useState(null);
  const [loadingAcc,    setLoadingAcc]    = useState(false);
  const [recordModal,   setRecordModal]   = useState(null);
  const [actualQty,     setActualQty]     = useState("");
  const [savingActual,  setSavingActual]  = useState(false);

  // SMS
  const [smsMat,   setSmsMat]   = useState(null);
  const [smsPhone, setSmsPhone] = useState("");
  const [smsSending, setSmsSending] = useState(false);
  const [smsSent,  setSmsSent]  = useState(null);

  const [tabIndex, setTabIndex] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const smsDisc    = useDisclosure();
  const recordDisc = useDisclosure();
  const deleteDlg  = useDisclosure();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() {
    confirmDisc.onClose();
    confirmState?.action();
  }
  const deleteRef  = useRef();
  const toast      = useToast();

  // Colors
  const bg        = useColorModeValue("white", "#1E293B");
  const panelBg   = useColorModeValue("gray.50", "#0F172A");
  const border    = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const theadBg   = useColorModeValue("#F8FAFC", "#0F172A");
  const rowHover  = useColorModeValue("gray.50", "#1a2744");
  const nameColor = useColorModeValue("#1A2535", "rgba(200,215,235,0.9)");
  const muted     = useColorModeValue("gray.500", "gray.400");
  const thColor   = useColorModeValue("gray.500", "gray.400");
  const axisColor = useColorModeValue("#6B7280", "#94A3B8");
  const gridColor = useColorModeValue("#D1D5DB", "#1E293B");
  const tooltipBg  = useColorModeValue("#ffffff", "#1E293B");
  const circleTrack = useColorModeValue("blue.50", "#1a2744");
  const tooltipBdr = useColorModeValue("#D1D5DB", "#334155");

  // ── Load ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    productsApi.list()
      .then(({ data }) => setProducts(data))
      .catch(() => {})
      .finally(() => setLoadingProducts(false));
    predictionsApi.modelStatus().then(({ data }) => setModelInfo(data)).catch(() => {});
  }, []);

  // Load accuracy when tab opened
  useEffect(() => {
    if (tabIndex === 3 && !accuracy) {
      setLoadingAcc(true);
      predictionsApi.accuracySummary()
        .then(({ data }) => setAccuracy(data))
        .catch(() => toast({ title: "Failed to load accuracy data", status: "error", duration: 3000 }))
        .finally(() => setLoadingAcc(false));
    }
  }, [tabIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Forecast ──────────────────────────────────────────────────────────────
  async function runPrediction() {
    if (!form.product) { toast({ title: "Select a product", status: "warning", duration: 2000 }); return; }
    setRunning(true); setResult(null); setWeeklyData(null);
    try {
      const { data } = await predictionsApi.run({ product: parseInt(form.product), year: form.year, month: form.month });
      setResult(data);
      // Auto-load weekly breakdown
      setLoadingWeek(true);
      predictionsApi.weekly(form.product, form.year, form.month)
        .then(({ data: wd }) => setWeeklyData(wd))
        .catch(() => {})
        .finally(() => setLoadingWeek(false));
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "Prediction failed", status: "error", duration: 4000 });
    } finally { setRunning(false); }
  }

  // ── Ranking ───────────────────────────────────────────────────────────────
  async function runRanking() {
    setRankLoading(true); setRankData([]);
    try {
      const { data } = await predictionsApi.ranking(rankForm.year, rankForm.month);
      setRankData(data);
    } catch {
      toast({ title: "Ranking failed", status: "error", duration: 3000 });
    } finally { setRankLoading(false); }
  }

  function exportRankingCSV() {
    const header = "Rank,Product,Category,Predicted Qty,Unit,Confidence,Model";
    const rows = rankData.map((r, i) =>
      `${i + 1},"${r.product_name}",${r.category},${r.predicted_qty},${r.unit},${r.confidence}%,"${r.model_used}"`
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `demand-ranking-${rankForm.year}-${rankForm.month}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  // ── Analysis ──────────────────────────────────────────────────────────────
  async function loadSeasonalAnalysis() {
    setLoadingSeason(true); setSeasonal(null);
    try {
      const { data } = await predictionsApi.seasonalAnalysis(analysisProd || null);
      setSeasonal(data);
    } catch {
      toast({ title: "Failed to load seasonal data", status: "error", duration: 3000 });
    } finally { setLoadingSeason(false); }
  }

  useEffect(() => {
    if (tabIndex === 2) loadSeasonalAnalysis();
  }, [tabIndex, analysisProd]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Record actual ─────────────────────────────────────────────────────────
  function openRecord(pred) { setRecordModal(pred); setActualQty(""); recordDisc.onOpen(); }
  async function saveActual() {
    if (!actualQty || isNaN(Number(actualQty))) {
      toast({ title: "Enter a valid quantity", status: "warning", duration: 2000 }); return;
    }
    setSavingActual(true);
    try {
      await predictionsApi.recordActual(recordModal.id, Number(actualQty));
      const { data } = await predictionsApi.accuracySummary();
      setAccuracy(data);
      toast({ title: "Actual recorded", status: "success", duration: 2000 });
      recordDisc.onClose();
    } catch {
      toast({ title: "Save failed", status: "error", duration: 3000 });
    } finally { setSavingActual(false); }
  }

  async function confirmDeletePrediction() {
    if (!deleteTarget) return;
    try {
      await predictionsApi.remove(deleteTarget.id);
      const { data } = await predictionsApi.accuracySummary();
      setAccuracy(data);
      toast({ title: "Prediction deleted", status: "success", duration: 2000 });
      deleteDlg.onClose();
    } catch (err) {
      toast({ title: "Delete failed", status: "error", duration: 3000 });
    }
  }

  // ── SMS ───────────────────────────────────────────────────────────────────
  function openSms(item) {
    setSmsMat(item); setSmsPhone(""); setSmsSent(null); smsDisc.onOpen();
  }
  async function sendSms() {
    if (!smsPhone.trim()) { toast({ title: "Enter phone number", status: "warning", duration: 2000 }); return; }
    setSmsSending(true);
    try {
      const { data } = await suppliersApi.sendSms(smsMat.recommended_supplier, {
        material_id: smsMat.material,
        required_qty: Number(smsMat.required_qty),
        phone_override: smsPhone.trim(),
      });
      setSmsSent(data);
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "SMS failed", status: "error", duration: 3000 });
    } finally { setSmsSending(false); }
  }

  // ── Derived ───────────────────────────────────────────────────────────────
  const filteredRank = catFilter === "all"
    ? rankData
    : rankData.filter(r => r.category === catFilter);

  const uniqueCategories = [...new Set(rankData.map(r => r.category))];

  if (loadingProducts) return (
    <Flex justify="center" align="center" minH="300px">
      <Spinner size="xl" color="blue.500" thickness="3px" />
    </Flex>
  );

  if (!products.length) return (
    <Flex justify="center" align="center" minH="400px" direction="column" gap={3}>
      <Box as={FiTarget} size="48px" color="gray.300" />
      <Text fontWeight="700" fontSize="lg" color="gray.500">No Products Found</Text>
      <Text fontSize="sm" color="gray.400" textAlign="center">
        Add products in the Products module first, then return here to run demand predictions.
      </Text>
    </Flex>
  );

  const tooltipStyle = {
    contentStyle: { background: tooltipBg, border: `1px solid ${tooltipBdr}`, borderRadius: "10px", fontSize: "12px" }
  };

  return (
    <VStack align="stretch" spacing={0}>
      <PageHeader
        title="Demand Prediction"
        description="3-layer AI pipeline: auto-selected ML model (LightGBM · XGBoost · Prophet) + EWMA seasonal intelligence + Gemini AI fine-tuning — built for Sri Lanka's spice market"
      >
        {modelInfo && (
          <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
            px={4} py={2.5} boxShadow="sm">
            <HStack spacing={2}>
              <Box as={FiCpu} color="blue.400" />
              <Box>
                <Text fontSize="xs" color={muted}>Active Model</Text>
                <Text fontSize="sm" fontWeight="700" color="blue.500">
                  {modelInfo.best_model || "EWMA+Seasonal (fallback)"}
                </Text>
              </Box>
              {modelInfo.mape && (
                <>
                  <Divider orientation="vertical" h="28px" />
                  <Tooltip label="MAPE = Mean Absolute Percentage Error. Lower is better. Under 10% = Excellent, 10–20% = Good, 20–35% = Acceptable." hasArrow fontSize="xs" maxW="220px">
                  <Box cursor="help">
                    <Text fontSize="xs" color={muted}>Forecast Error (MAPE)</Text>
                    <Badge colorScheme={mapeColor(modelInfo.mape)} borderRadius="md" px={2}>
                      {modelInfo.mape}% — {mapeGrade(modelInfo.mape)}
                    </Badge>
                  </Box>
                  </Tooltip>
                </>
              )}
              {modelInfo.trained_on && (
                <>
                  <Divider orientation="vertical" h="28px" />
                  <Box>
                    <Text fontSize="xs" color={muted}>Trained</Text>
                    <Text fontSize="xs" fontWeight="600">{modelInfo.trained_on}</Text>
                  </Box>
                </>
              )}
            </HStack>
          </Box>
        )}
      </PageHeader>

      {/* ── Tabs ──────────────────────────────────────────────────────────── */}
      <Tabs index={tabIndex} onChange={setTabIndex} colorScheme="blue" variant="line">
        <TabList borderBottomColor={border} mb={5}>
          {[
            { label: "Forecast",       icon: FiTarget },
            { label: "Product Ranking", icon: FiBarChart2 },
            { label: "How It Works",   icon: FiLayers },
            { label: "Accuracy",       icon: FiAward },
          ].map((t, i) => (
            <Tab key={t.label} fontSize="sm" fontWeight="600">
              <HStack spacing={2}><Box as={t.icon} /><Text>{t.label}</Text></HStack>
            </Tab>
          ))}
        </TabList>

        <TabPanels>
          {/* ══ FORECAST TAB ═══════════════════════════════════════════════ */}
          <TabPanel p={0}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={5} mb={5}>
              {/* Controls */}
              <SectionCard title="Run Demand Prediction">
                <VStack spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600">Product</FormLabel>
                    <Select value={form.product} onChange={e => setForm(f => ({ ...f, product: e.target.value }))}
                      placeholder="Select product…" borderRadius="lg" bg={panelBg}>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>
                      ))}
                    </Select>
                  </FormControl>
                  <HStack spacing={3} w="full">
                    <FormControl flex={1}>
                      <FormLabel fontSize="xs" fontWeight="600">Month</FormLabel>
                      <Select value={form.month} onChange={e => setForm(f => ({ ...f, month: parseInt(e.target.value) }))}
                        borderRadius="lg" bg={panelBg}>
                        {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
                      </Select>
                    </FormControl>
                    <FormControl flex={1}>
                      <FormLabel fontSize="xs" fontWeight="600">Year</FormLabel>
                      <Select value={form.year} onChange={e => setForm(f => ({ ...f, year: parseInt(e.target.value) }))}
                        borderRadius="lg" bg={panelBg}>
                        {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                      </Select>
                    </FormControl>
                  </HStack>
                  <Button w="full" colorScheme="blue" leftIcon={<FiPlay />} borderRadius="lg"
                    onClick={() => askConfirm("Run Demand Prediction", `Run AI demand prediction for ${form.month}/${form.year}?`, runPrediction, "Run Prediction", "blue")}>
                    Run Prediction
                  </Button>
                </VStack>
              </SectionCard>

              {/* Result card */}
              {result ? (
                <SectionCard>
                  <Flex justify="space-between" align="flex-start" mb={3}>
                    <Box>
                      <Text fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase" letterSpacing="wide">
                        {result.product_name} · {MONTHS[result.month - 1]} {result.year}
                      </Text>
                      <HStack mt={1} spacing={2} align="baseline">
                        <Text fontSize="4xl" fontWeight="800" color="blue.500" lineHeight={1}>
                          {Number(result.predicted_qty).toLocaleString()}
                        </Text>
                        <Text fontSize="sm" color={muted} fontWeight="500">units</Text>
                      </HStack>
                      <HStack mt={2} spacing={2} flexWrap="wrap">
                        <TrendBadge history={result.history_used || []} />
                        <Tooltip label={`AI layers active: ${result.model_used}. Each layer refines the forecast — ML provides the base, EWMA adds seasonal intelligence, Gemini AI fine-tunes with market context.`} hasArrow fontSize="xs" maxW="260px">
                          <Badge colorScheme="purple" variant="subtle" borderRadius="md" px={2} cursor="help">
                            {result.model_used}
                          </Badge>
                        </Tooltip>
                      </HStack>
                    </Box>
                    <Tooltip label={`Confidence ${result.confidence}%: estimated reliability based on months of historical data and model accuracy. 80%+ is reliable; below 50% means limited history.`} hasArrow placement="left" fontSize="xs" maxW="220px">
                    <CircularProgress value={result.confidence} color="blue.400"
                      trackColor={circleTrack} size="72px" thickness="8px">
                      <CircularProgressLabel fontSize="xs" fontWeight="700" color="blue.500">
                        {result.confidence}%
                      </CircularProgressLabel>
                    </CircularProgress>
                    </Tooltip>
                  </Flex>
                  <Text fontSize="10px" fontWeight="700" color={muted} textTransform="uppercase" mb={1}>
                    12-Month History + Forecast
                  </Text>
                  <SparkLine history={result.history_used || []} predicted={result.predicted_qty} w={320} h={64} />
                  <HStack spacing={4} mt={1.5}>
                    <HStack spacing={1}><Box w="16px" h="2px" bg="#06B6D4" borderRadius="full" /><Text fontSize="10px" color={muted}>Historical sales</Text></HStack>
                    <HStack spacing={1}><Box w="12px" borderTopWidth="1.5px" borderStyle="dashed" borderColor="#F97316" /><Text fontSize="10px" color={muted}>Projected</Text></HStack>
                    <HStack spacing={1}><Box w="8px" h="8px" borderRadius="full" bg="#F97316" /><Text fontSize="10px" color={muted}>This month</Text></HStack>
                  </HStack>
                </SectionCard>
              ) : (
                <Flex bg={panelBg} borderRadius="xl" borderWidth="1px" borderColor={border}
                  align="center" justify="center" direction="column" gap={3} minH="180px" p={6}>
                  <Box as={FiTarget} size="32px" color="gray.300" />
                  <Text color={muted} fontSize="sm">Select a product and click Run Prediction</Text>
                </Flex>
              )}
            </SimpleGrid>

            {/* Weekly breakdown */}
            {(weeklyData || loadingWeek) && result && (
              <SectionCard title={`Weekly Demand Breakdown — ${MONTHS[result.month - 1]} ${result.year}`} mb={5}>
                {loadingWeek ? (
                  <Flex justify="center" py={6}><Spinner color="blue.500" /></Flex>
                ) : (
                  <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={4}>
                    {weeklyData.weeks.map(w => (
                      <Box key={w.week} bg={panelBg} borderRadius="xl" p={4} borderWidth="1px"
                        borderColor={border} textAlign="center">
                        <Text fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase">{w.label}</Text>
                        <Text fontSize="2xl" fontWeight="800" color="blue.500" mt={1}>
                          {w.predicted_qty.toLocaleString()}
                        </Text>
                        <Text fontSize="xs" color={muted}>{weeklyData.unit}</Text>
                        <Badge colorScheme="blue" variant="subtle" mt={1} borderRadius="full" px={2}>
                          {w.weight_pct}%
                        </Badge>
                      </Box>
                    ))}
                  </SimpleGrid>
                )}
                {weeklyData && (
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={weeklyData.weeks} barSize={48}>
                      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                      <RTooltip {...tooltipStyle} formatter={(v) => [v.toLocaleString(), "Predicted"]} />
                      <Bar dataKey="predicted_qty" fill="#06B6D4" radius={[6, 6, 0, 0]}>
                        <LabelList dataKey="predicted_qty" position="top"
                          style={{ fontSize: "11px", fill: axisColor, fontWeight: 600 }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </SectionCard>
            )}

            {/* Supply impact */}
            {result && result.supply_items && result.supply_items.length > 0 && (
              <SectionCard
                title={`Supply Impact — ${result.supply_items.length} Materials Required`}
                action={(() => {
                  const ok = result.supply_items.filter(s => Number(s.shortfall) <= 0).length;
                  const total = result.supply_items.length;
                  const pct = Math.round((ok / total) * 100);
                  return (
                    <Badge colorScheme={pct === 100 ? "green" : pct >= 60 ? "orange" : "red"}
                      borderRadius="full" px={3}>
                      {pct}% Ready
                    </Badge>
                  );
                })()}
              >
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
                  {result.supply_items.map(item => {
                    const u = getUrgency(item.shortfall, item.required_qty);
                    const coverage = item.required_qty > 0
                      ? Math.min(100, Math.round((item.current_stock / item.required_qty) * 100))
                      : 100;
                    return (
                      <Box key={item.id} borderWidth="1px" borderColor={border} borderRadius="xl" p={4}
                        borderLeftWidth="3px" borderLeftColor={`${u.color}.400`}>
                        <Flex justify="space-between" align="center" mb={2}>
                          <HStack spacing={2}>
                            <Box as={u.icon} color={`${u.color}.500`} size="14px" />
                            <Text fontWeight="700" fontSize="sm" color={nameColor}>{item.material_name}</Text>
                          </HStack>
                          <Badge colorScheme={u.color} variant="subtle" borderRadius="md" fontSize="xs">
                            {u.label}
                          </Badge>
                        </Flex>
                        <SimpleGrid columns={3} spacing={2} fontSize="xs" color={muted} mb={2}>
                          <Box>
                            <Text fontWeight="600">Required</Text>
                            <Text color={nameColor} fontWeight="700">{Number(item.required_qty).toFixed(2)} {item.material_unit}</Text>
                          </Box>
                          <Box>
                            <Text fontWeight="600">In Stock</Text>
                            <Text color={nameColor} fontWeight="700">{Number(item.current_stock).toFixed(2)}</Text>
                          </Box>
                          <Box>
                            <Text fontWeight="600">Shortfall</Text>
                            <Text color={Number(item.shortfall) > 0 ? "red.400" : "green.500"} fontWeight="700">
                              {Number(item.shortfall) > 0 ? `−${Number(item.shortfall).toFixed(2)}` : "None"}
                            </Text>
                          </Box>
                        </SimpleGrid>
                        <Progress value={coverage} colorScheme={u.color} size="xs" borderRadius="full" mb={2} />
                        {item.recommended_supplier_name && (
                          <Flex justify="space-between" align="center" mt={1}>
                            <Text fontSize="xs" color={muted}>
                              Best: <Text as="span" fontWeight="600" color={nameColor}>{item.recommended_supplier_name}</Text>
                            </Text>
                            {item.recommended_supplier && (
                              <IconButton icon={<FiSend />} size="xs" colorScheme="blue" variant="ghost"
                                borderRadius="md" onClick={() => openSms(item)} />
                            )}
                          </Flex>
                        )}
                      </Box>
                    );
                  })}
                </SimpleGrid>
              </SectionCard>
            )}
          </TabPanel>

          {/* ══ PRODUCT RANKING TAB ════════════════════════════════════════ */}
          <TabPanel p={0}>
            <SectionCard title="Rank All Products by Demand" mb={5}>
              <Flex gap={3} wrap="wrap" align="flex-end">
                <FormControl maxW="160px">
                  <FormLabel fontSize="xs" fontWeight="600">Month</FormLabel>
                  <Select size="sm" value={rankForm.month} borderRadius="lg" bg={panelBg}
                    onChange={e => setRankForm(f => ({ ...f, month: parseInt(e.target.value) }))}>
                    {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
                  </Select>
                </FormControl>
                <FormControl maxW="120px">
                  <FormLabel fontSize="xs" fontWeight="600">Year</FormLabel>
                  <Select size="sm" value={rankForm.year} borderRadius="lg" bg={panelBg}
                    onChange={e => setRankForm(f => ({ ...f, year: parseInt(e.target.value) }))}>
                    {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                  </Select>
                </FormControl>
                <Button size="sm" colorScheme="blue" leftIcon={<FiBarChart2 />} borderRadius="lg"
                  isLoading={rankLoading} loadingText="Ranking…" onClick={runRanking}>
                  Rank Products
                </Button>
                {rankData.length > 0 && (
                  <Button size="sm" variant="outline" leftIcon={<FiDownload />} borderRadius="lg"
                    onClick={exportRankingCSV}>Export CSV</Button>
                )}
              </Flex>
            </SectionCard>

            {rankLoading && <Flex justify="center" py={10}><Spinner color="blue.500" size="lg" /></Flex>}

            {rankData.length > 0 && (
              <VStack align="stretch" spacing={5}>
                {/* Category filter */}
                <HStack spacing={2} flexWrap="wrap">
                  <Button size="xs" borderRadius="lg"
                    variant={catFilter === "all" ? "solid" : "ghost"}
                    colorScheme={catFilter === "all" ? "blue" : "gray"}
                    onClick={() => setCatFilter("all")}>All</Button>
                  {uniqueCategories.map(cat => (
                    <Button key={cat} size="xs" borderRadius="lg"
                      variant={catFilter === cat ? "solid" : "ghost"}
                      colorScheme={catFilter === cat ? "blue" : "gray"}
                      onClick={() => setCatFilter(cat)}>
                      {cat.replace("_", " ")}
                    </Button>
                  ))}
                </HStack>

                {/* Horizontal bar chart */}
                <SectionCard title={`Demand Ranking — ${MONTHS[rankForm.month - 1]} ${rankForm.year}`}>
                  <ResponsiveContainer width="100%" height={Math.max(200, filteredRank.length * 36)}>
                    <BarChart data={filteredRank} layout="vertical"
                      margin={{ top: 4, right: 60, bottom: 4, left: 120 }}>
                      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="product_name"
                        tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false}
                        width={115} />
                      <RTooltip {...tooltipStyle}
                        formatter={(v, n, p) => [
                          `${v.toLocaleString()} ${p.payload.unit}`,
                          p.payload.product_name,
                        ]} />
                      <Bar dataKey="predicted_qty" radius={[0, 4, 4, 0]} maxBarSize={22}>
                        {filteredRank.map((entry, i) => (
                          <Cell key={i} fill={CATEGORY_COLORS[entry.category] || "#06B6D4"} />
                        ))}
                        <LabelList dataKey="predicted_qty" position="right"
                          style={{ fontSize: "10px", fill: axisColor, fontWeight: 600 }}
                          formatter={v => v.toLocaleString()} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </SectionCard>

                {/* Ranking table */}
                <SectionCard noPadding>
                  <TableContainer maxH="420px" overflowY="auto">
                    <Table size="sm">
                      <Thead bg={theadBg} position="sticky" top={0} zIndex={1}>
                        <Tr>
                          <Th color={thColor} pl={5} w="60px">Rank</Th>
                          <Th color={thColor}>Product</Th>
                          <Th color={thColor}>Category</Th>
                          <Th color={thColor} isNumeric>Predicted Demand</Th>
                          <Th color={thColor} isNumeric>Confidence</Th>
                          <Th color={thColor}>Model</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredRank.map((r, i) => (
                          <Tr key={r.product_id} _hover={{ bg: rowHover }}>
                            <Td pl={5}>
                              <Badge
                                colorScheme={i === 0 ? "yellow" : i === 1 ? "gray" : i === 2 ? "orange" : "blue"}
                                variant={i < 3 ? "solid" : "subtle"} borderRadius="full" px={2}>
                                #{i + 1}
                              </Badge>
                            </Td>
                            <Td>
                              <HStack spacing={2}>
                                <Box w="8px" h="8px" borderRadius="full"
                                  bg={CATEGORY_COLORS[r.category] || "#06B6D4"} flexShrink={0} />
                                <Text fontWeight="600" fontSize="sm">{r.product_name}</Text>
                              </HStack>
                            </Td>
                            <Td>
                              <Badge colorScheme="gray" variant="subtle" borderRadius="md" fontSize="xs">
                                {r.category.replace("_", " ")}
                              </Badge>
                            </Td>
                            <Td isNumeric>
                              <Text fontWeight="700" fontSize="sm">
                                {r.predicted_qty.toLocaleString()} <Text as="span" fontWeight="normal" color={muted}>{r.unit}</Text>
                              </Text>
                            </Td>
                            <Td isNumeric>
                              <HStack spacing={2} justify="flex-end">
                                <Progress value={r.confidence} size="xs" colorScheme="blue"
                                  w="60px" borderRadius="full" />
                                <Text fontSize="xs" fontWeight="600">{r.confidence}%</Text>
                              </HStack>
                            </Td>
                            <Td>
                              <Badge colorScheme="purple" variant="subtle" borderRadius="md" fontSize="xs">
                                {r.model_used.split(" + ")[0]}
                              </Badge>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </SectionCard>
              </VStack>
            )}
          </TabPanel>

          {/* ══ HOW IT WORKS TAB ═══════════════════════════════════════════ */}
          <TabPanel p={0}>
            <VStack align="stretch" spacing={5}>

              {/* ── 3-Layer Pipeline Architecture ──────────────────────────── */}
              <Box>
                <HStack spacing={2} mb={4}>
                  <Box as={FiLayers} color="blue.500" size="18px" />
                  <Text fontWeight="700" fontSize="sm" color={nameColor}>How the Prediction Engine Works</Text>
                  <Badge colorScheme="blue" borderRadius="full" fontSize="10px" px={2}>3-Layer Hybrid AI</Badge>
                </HStack>
                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                  {[
                    {
                      num: 1, label: "ML Model Tournament", color: "blue", icon: FiCpu,
                      desc: "6 models compete: Ridge, Random Forest, XGBoost, LightGBM, Prophet, and SARIMA. Each is trained on your order history and evaluated on a 3-month holdout. The model with the lowest MAPE (forecast error) is automatically selected.",
                      weight: "70% weight in the final blend",
                    },
                    {
                      num: 2, label: "EWMA + Seasonal Intelligence", color: "green", icon: FiActivity,
                      desc: "Exponential Weighted Moving Average (α=0.3) smooths the 12-month history. It also blends in 3-year same-month averages, applies Sri Lankan festival demand boosts (April +35%, Dec +30%, Nov +18%), and adjusts for short-term sales trends.",
                      weight: "30% blend — 100% if no ML model trained yet",
                    },
                    {
                      num: 3, label: "Gemini AI Fine-Tuning", color: "purple", icon: FiZap,
                      desc: "Google Gemini 1.5 Flash reads the sales time series and Sri Lankan cultural calendar, then reasons about market context to produce an additional forecast that fine-tunes the result. Gracefully skipped if no API key is set.",
                      weight: "+5% confidence boost when active",
                    },
                  ].map(layer => (
                    <Box key={layer.num} bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
                      p={4} boxShadow="sm" borderTopWidth="3px" borderTopColor={`${layer.color}.400`}>
                      <HStack spacing={2} mb={2}>
                        <Center w="22px" h="22px" borderRadius="md" bg={`${layer.color}.100`} flexShrink={0}>
                          <Text fontSize="10px" fontWeight="800" color={`${layer.color}.600`}>{layer.num}</Text>
                        </Center>
                        <Box as={layer.icon} color={`${layer.color}.500`} size="14px" />
                        <Text fontWeight="700" fontSize="xs" color={nameColor}>{layer.label}</Text>
                      </HStack>
                      <Text fontSize="xs" color={muted} lineHeight={1.6} mb={2}>{layer.desc}</Text>
                      <Badge colorScheme={layer.color} variant="subtle" borderRadius="full" fontSize="9px" px={2}>
                        {layer.weight}
                      </Badge>
                    </Box>
                  ))}
                </SimpleGrid>
                <Box mt={4} bg={panelBg} borderRadius="lg" p={4} borderWidth="1px" borderColor={border}>
                  <Text fontSize="xs" fontWeight="700" color={muted} textTransform="uppercase" mb={2}>Final Prediction Formula</Text>
                  <HStack spacing={2} flexWrap="wrap" align="center">
                    <Text fontFamily="mono" fontSize="xs" fontWeight="700" color="blue.500">Final = 70% × ML</Text>
                    <Text color={muted} fontSize="sm">+</Text>
                    <Text fontFamily="mono" fontSize="xs" fontWeight="700" color="green.500">30% × EWMA</Text>
                    <Text color={muted} fontSize="xs">→ optionally refined by</Text>
                    <Text fontFamily="mono" fontSize="xs" fontWeight="700" color="purple.500">80% × above + 20% × Gemini</Text>
                  </HStack>
                  <Text fontSize="10px" color={muted} mt={1.5}>
                    If no ML model has been trained yet, EWMA+Seasonal provides the full forecast as a reliable domain-aware baseline.
                  </Text>
                </Box>
              </Box>

              {/* ── Novelty Callout ─────────────────────────────────────────── */}
              <Alert status="info" borderRadius="xl" borderWidth="1px" borderColor="blue.200" alignItems="flex-start">
                <Box as={FiAward} color="blue.500" mt={1} mr={3} flexShrink={0} size="18px" />
                <Box>
                  <Text fontWeight="700" fontSize="sm" color={nameColor} mb={2}>What Makes This System Novel</Text>
                  <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2}>
                    {[
                      { icon: "🏆", text: "Auto-model tournament — no manual model selection; the best algorithm wins automatically every time you retrain" },
                      { icon: "🌏", text: "Sri Lanka-specific domain encoding — Sinhala/Tamil New Year, Deepavali, Esala Perahera, and monsoon seasons are mathematically baked into the seasonal layer" },
                      { icon: "🤖", text: "LLM augmentation — Gemini AI reasons over cultural context, not just numbers; it's a language model that understands spice market narratives" },
                      { icon: "📦", text: "BOM-linked supply planning — forecast instantly computes material requirements via Bill of Materials and flags critical stock shortfalls with recommended suppliers" },
                    ].map(item => (
                      <HStack key={item.text} align="flex-start" spacing={2}>
                        <Text fontSize="sm" flexShrink={0}>{item.icon}</Text>
                        <Text fontSize="xs" color={muted} lineHeight={1.5}>{item.text}</Text>
                      </HStack>
                    ))}
                  </SimpleGrid>
                </Box>
              </Alert>

              {/* Section: Model Descriptions */}
              <Box>
                <Text fontWeight="700" fontSize="sm" color={nameColor} mb={3}>
                  The 6 Competing Models
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                  {Object.entries(MODEL_DESCRIPTIONS).map(([name, info]) => (
                    <Box key={name} bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
                      p={4} boxShadow="sm" borderLeftWidth="3px" borderLeftColor={info.color}>
                      <HStack spacing={2} mb={1}>
                        <Box w="10px" h="10px" borderRadius="full" bg={info.color} />
                        <Text fontWeight="700" fontSize="sm">{name}</Text>
                        {modelInfo?.best_model?.includes(name) && (
                          <Badge colorScheme="blue" fontSize="9px" borderRadius="full">Active</Badge>
                        )}
                      </HStack>
                      <Text fontSize="xs" color={muted} lineHeight={1.5}>{info.desc}</Text>
                    </Box>
                  ))}
                </SimpleGrid>
              </Box>

              {/* Section 2: Climate & Festival Factors */}
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
                <SectionCard title="Festival & Economic Demand Boosts">
                  <VStack align="stretch" spacing={2}>
                    {FESTIVAL_INFO.map(f => (
                      <Flex key={f.month} align="center" gap={3} p={2.5} borderRadius="lg"
                        bg={panelBg} borderWidth="1px" borderColor={border}>
                        <Text fontSize="xl">{f.icon}</Text>
                        <Box flex={1}>
                          <Text fontSize="xs" fontWeight="700">{f.name}</Text>
                          <Text fontSize="10px" color={muted}>{MONTHS[f.month - 1]}</Text>
                        </Box>
                        <Badge colorScheme={f.boost > 0 ? f.color : "red"}
                          borderRadius="full" px={2} fontWeight="700">
                          {f.boost > 0 ? `+${f.boost}%` : `${f.boost}%`}
                        </Badge>
                      </Flex>
                    ))}
                  </VStack>
                </SectionCard>

                <SectionCard title="Sri Lankan Climate Seasons">
                  <VStack align="stretch" spacing={3}>
                    {SL_CLIMATE_SEASONS.map(s => (
                      <Box key={s.name} p={3} borderRadius="lg" bg={panelBg}
                        borderWidth="1px" borderColor={border} borderLeftWidth="3px" borderLeftColor={s.color}>
                        <Text fontSize="xs" fontWeight="700" color={nameColor}>{s.name}</Text>
                        <Text fontSize="10px" color={muted} mb={1}>
                          {s.months.map(m => MONTHS_SHORT[m - 1]).join(" · ")}
                        </Text>
                        <Text fontSize="xs" color={muted} lineHeight={1.4}>{s.desc}</Text>
                      </Box>
                    ))}
                  </VStack>
                </SectionCard>
              </SimpleGrid>

              {/* Section 3: Historical Sales + Seasonal Pattern */}
              <SectionCard title="Historical Sales Analysis (24 months)" action={
                <HStack spacing={2}>
                  <Select size="sm" maxW="200px" borderRadius="lg" bg={panelBg}
                    value={analysisProd}
                    onChange={e => setAnalysisProd(e.target.value)}
                    placeholder="All products">
                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </Select>
                  <IconButton icon={<FiRefreshCw />} size="sm" borderRadius="lg"
                    isLoading={loadingSeason} onClick={loadSeasonalAnalysis} />
                </HStack>
              }>
                {loadingSeason ? (
                  <Flex justify="center" py={8}><Spinner color="blue.500" /></Flex>
                ) : seasonal ? (
                  <>
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={seasonal.history} margin={{ top: 5, right: 20, bottom: 0, left: 0 }}>
                        <defs>
                          <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.3} />
                            <stop offset="100%" stopColor="#06B6D4" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month_label" tick={{ fill: axisColor, fontSize: 9 }}
                          axisLine={false} tickLine={false} interval={3} />
                        <YAxis tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <RTooltip {...tooltipStyle} formatter={(v) => [v.toLocaleString(), "Units Sold"]} />
                        <Area type="monotone" dataKey="qty" stroke="#06B6D4" strokeWidth={2}
                          fill="url(#salesGrad)" dot={false} />
                      </AreaChart>
                    </ResponsiveContainer>

                    <Divider my={4} />
                    <Text fontWeight="700" fontSize="sm" color={nameColor} mb={3}>Seasonal Pattern (Monthly Average)</Text>
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={seasonal.seasonal_avg}>
                        <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month_name" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <RTooltip {...tooltipStyle}
                          formatter={(v, n, p) => [
                            `${v} units avg${p.payload.boost_pct !== 0 ? ` (${p.payload.boost_pct > 0 ? "+" : ""}${p.payload.boost_pct}% festival)` : ""}`,
                            "Monthly Avg",
                          ]} />
                        <Bar dataKey="avg_qty" radius={[4, 4, 0, 0]} maxBarSize={36}>
                          {seasonal.seasonal_avg.map((entry, i) => (
                            <Cell
                              key={i}
                              fill={
                                entry.is_festival ? "#F97316"
                                : entry.is_low ? "#DC2626"
                                : "#06B6D4"
                              }
                              opacity={entry.is_festival || entry.is_low ? 1 : 0.75}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    <HStack spacing={4} mt={2} flexWrap="wrap">
                      {[["#F97316","Festival month (+demand)"],["#DC2626","Low season (−demand)"],["#06B6D4","Normal month"]].map(([color, label]) => (
                        <HStack key={label} spacing={1.5}>
                          <Box w="10px" h="10px" borderRadius="full" bg={color} />
                          <Text fontSize="xs" color={muted}>{label}</Text>
                        </HStack>
                      ))}
                    </HStack>
                  </>
                ) : null}
              </SectionCard>
            </VStack>
          </TabPanel>

          {/* ══ ACCURACY DASHBOARD TAB ═════════════════════════════════════ */}
          <TabPanel p={0}>
            {loadingAcc ? (
              <Flex justify="center" py={10}><Spinner color="blue.500" size="lg" /></Flex>
            ) : accuracy ? (
              <VStack align="stretch" spacing={5}>
                {/* Summary cards */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                  {[
                    { label: "Overall MAPE",       value: accuracy.overall_mape !== null ? `${accuracy.overall_mape}%` : "—", color: mapeColor(accuracy.overall_mape), icon: FiTarget },
                    { label: "Predictions Tracked", value: accuracy.total_with_actuals, color: "blue",   icon: FiCalendar },
                    { label: "Models Evaluated",    value: accuracy.model_summary.length, color: "purple", icon: FiCpu },
                    {
                      label: "Best Grade",
                      value: accuracy.model_summary.length ? mapeGrade(accuracy.model_summary[0].avg_mape) : "—",
                      color: accuracy.model_summary.length ? mapeColor(accuracy.model_summary[0].avg_mape) : "gray",
                      icon: FiAward,
                    },
                  ].map(stat => (
                    <Box key={stat.label} bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
                      p={4} boxShadow="sm">
                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="xs" color={muted} fontWeight="600" textTransform="uppercase">{stat.label}</Text>
                          <Text fontSize="2xl" fontWeight="800" mt={1} color={`${stat.color}.500`}>{stat.value}</Text>
                        </Box>
                        <Center w="36px" h="36px" borderRadius="lg" bg={`${stat.color}.50`}>
                          <Box as={stat.icon} color={`${stat.color}.500`} size="18px" />
                        </Center>
                      </HStack>
                    </Box>
                  ))}
                </SimpleGrid>

                {/* Model performance chart */}
                {accuracy.model_summary.length > 0 && (
                  <SectionCard title="Model MAPE Comparison (lower = better)">
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart data={accuracy.model_summary}>
                        <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="model" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false}
                          tickFormatter={v => `${v}%`} />
                        <RTooltip {...tooltipStyle}
                          formatter={(v, n, p) => [`${v}% MAPE — ${p.payload.grade}`, p.payload.model]} />
                        <ReferenceLine y={10} stroke="#22C55E" strokeDasharray="4 2" strokeWidth={1.5}
                          label={{ value: "Excellent", position: "right", fontSize: 9, fill: "#22C55E" }} />
                        <ReferenceLine y={20} stroke="#F97316" strokeDasharray="4 2" strokeWidth={1.5}
                          label={{ value: "Good", position: "right", fontSize: 9, fill: "#F97316" }} />
                        <Bar dataKey="avg_mape" radius={[4, 4, 0, 0]} maxBarSize={40}>
                          {accuracy.model_summary.map((entry, i) => (
                            <Cell key={i} fill={
                              entry.avg_mape < 10 ? "#22C55E"
                              : entry.avg_mape < 20 ? "#06B6D4"
                              : entry.avg_mape < 35 ? "#F97316"
                              : "#DC2626"
                            } />
                          ))}
                          <LabelList dataKey="avg_mape" position="top"
                            formatter={v => `${v}%`}
                            style={{ fontSize: "10px", fill: axisColor, fontWeight: 600 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </SectionCard>
                )}

                {/* Actual vs Predicted chart */}
                {accuracy.predictions.length > 0 && (
                  <SectionCard title="Actual vs Predicted">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={accuracy.predictions.slice(0, 20)}
                        margin={{ top: 5, right: 10, bottom: 30, left: 0 }}>
                        <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month_label" tick={{ fill: axisColor, fontSize: 9 }}
                          angle={-35} textAnchor="end" axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                        <RTooltip {...tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="predicted_qty" name="Predicted" fill="#06B6D4" radius={[3, 3, 0, 0]} maxBarSize={20} />
                        <Bar dataKey="actual_qty"    name="Actual"    fill="#22C55E" radius={[3, 3, 0, 0]} maxBarSize={20} />
                      </BarChart>
                    </ResponsiveContainer>
                  </SectionCard>
                )}

                {/* Predictions table with record-actual */}
                <SectionCard title="Prediction History" action={<Text fontSize="xs" color={muted}>{accuracy.total_with_actuals} with actuals recorded</Text>} noPadding>
                  <TableContainer maxH="400px" overflowY="auto">
                    <Table size="sm">
                      <Thead bg={theadBg} position="sticky" top={0} zIndex={1}>
                        <Tr>
                          <Th color={thColor} pl={5}>Product</Th>
                          <Th color={thColor}>Period</Th>
                          <Th color={thColor} isNumeric>Predicted</Th>
                          <Th color={thColor} isNumeric>Actual</Th>
                          <Th color={thColor} isNumeric>MAPE</Th>
                          <Th color={thColor} isNumeric>Confidence</Th>
                          <Th color={thColor}>Model</Th>
                          <Th color={thColor}></Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {accuracy.predictions.map(pred => (
                          <Tr key={pred.id} _hover={{ bg: rowHover }}>
                            <Td pl={5} fontWeight="600" fontSize="sm">{pred.product_name}</Td>
                            <Td fontSize="sm" color={muted}>{pred.month_label}</Td>
                            <Td isNumeric fontWeight="600">{pred.predicted_qty.toLocaleString()}</Td>
                            <Td isNumeric fontWeight="600" color="green.500">{pred.actual_qty.toLocaleString()}</Td>
                            <Td isNumeric>
                              {pred.mape !== null ? (
                                <Badge colorScheme={mapeColor(pred.mape)} borderRadius="full" px={2}>
                                  {pred.mape}%
                                </Badge>
                              ) : <Text color={muted} fontSize="xs">—</Text>}
                            </Td>
                            <Td isNumeric>
                              <Text fontSize="sm">{pred.confidence}%</Text>
                            </Td>
                            <Td>
                              <Badge colorScheme="purple" variant="subtle" borderRadius="md" fontSize="xs">
                                {pred.model_used.split(" + ")[0]}
                              </Badge>
                            </Td>
                            <Td>
                              <HStack spacing={1}>
                                <Tooltip label="Update actual" hasArrow>
                                  <IconButton icon={<FiEdit2 />} size="xs" variant="ghost"
                                    borderRadius="md" onClick={() => openRecord(pred)} />
                                </Tooltip>
                                <Tooltip label="Delete prediction" hasArrow>
                                  <IconButton icon={<FiTrash2 />} size="xs" variant="ghost"
                                    colorScheme="red" borderRadius="md"
                                    onClick={() => { setDeleteTarget(pred); deleteDlg.onOpen(); }} />
                                </Tooltip>
                              </HStack>
                            </Td>
                          </Tr>
                        ))}
                        {accuracy.predictions.length === 0 && (
                          <Tr>
                            <Td colSpan={8} py={10} textAlign="center">
                              <VStack spacing={2} color="gray.400">
                                <Box as={FiBarChart2} size="28px" />
                                <Text fontSize="sm">No actuals recorded yet.</Text>
                                <Text fontSize="xs">
                                  Run predictions and record actual sales after each month closes.
                                </Text>
                              </VStack>
                            </Td>
                          </Tr>
                        )}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </SectionCard>

                {/* All predictions with missing actuals */}
                <MissingActualsPanel onRecord={openRecord} toast={toast}
                  panelBg={panelBg} bg={bg} border={border} theadBg={theadBg}
                  rowHover={rowHover} thColor={thColor} muted={muted} nameColor={nameColor} />
              </VStack>
            ) : (
              <Flex justify="center" align="center" py={10} direction="column" gap={3} color={muted}>
                <Box as={FiAward} size="32px" />
                <Text>No accuracy data — record actual demand after each month closes.</Text>
              </Flex>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* ══ RECORD ACTUAL MODAL ════════════════════════════════════════════ */}
      <Modal isOpen={recordDisc.isOpen} onClose={recordDisc.onClose} size="sm" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700" fontSize="md">Record Actual Demand</ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            {recordModal && (
              <VStack spacing={3} onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  askConfirm("Save Actual Quantity", "Save the actual quantity for this prediction period?", saveActual, "Save Actual", "blue");
                }
              }}>
                <Flex gap={2} p={3} bg={panelBg} borderRadius="lg" w="full" justify="space-between">
                  <Box>
                    <Text fontSize="xs" color={muted}>Product</Text>
                    <Text fontWeight="600" fontSize="sm">{recordModal.product_name}</Text>
                  </Box>
                  <Box textAlign="right">
                    <Text fontSize="xs" color={muted}>Period</Text>
                    <Text fontWeight="600" fontSize="sm">{recordModal.month_label}</Text>
                  </Box>
                  <Box textAlign="right">
                    <Text fontSize="xs" color={muted}>Predicted</Text>
                    <Text fontWeight="600" fontSize="sm" color="blue.500">
                      {recordModal.predicted_qty.toLocaleString()}
                    </Text>
                  </Box>
                </Flex>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Actual Quantity Sold</FormLabel>
                  <NumberInput value={actualQty} onChange={setActualQty} min={0}>
                    <NumberInputField borderRadius="lg" placeholder="Enter actual units sold…" />
                  </NumberInput>
                </FormControl>
              </VStack>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={recordDisc.onClose} borderRadius="lg">Cancel</Button>
            <Button colorScheme="blue" borderRadius="lg"
              onClick={() => askConfirm("Save Actual Quantity", "Save the actual quantity for this prediction period?", saveActual, "Save Actual", "blue")}>
              Save Actual
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ SMS MODAL ══════════════════════════════════════════════════════ */}
      <Modal isOpen={smsDisc.isOpen} onClose={smsDisc.onClose} size="sm" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700" fontSize="md">
            <HStack spacing={2}><Box as={FiSend} color="blue.500" /><Text>Send Supply SMS</Text></HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            {smsSent ? (
              <Alert status="success" borderRadius="xl">
                <AlertIcon />
                <Box>
                  <AlertTitle fontSize="sm">SMS Sent</AlertTitle>
                  <AlertDescription fontSize="xs">{smsSent.message}</AlertDescription>
                </Box>
              </Alert>
            ) : smsMat && (
              <VStack spacing={3} onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  askConfirm("Send Supply SMS", "Send an SMS notification to the supplier for this material shortfall?", sendSms, "Send SMS", "blue");
                }
              }}>
                <Box bg={panelBg} p={3} borderRadius="lg" w="full">
                  <Text fontSize="xs" color={muted}>Material</Text>
                  <Text fontWeight="700" fontSize="sm">{smsMat.material_name}</Text>
                  <Text fontSize="xs" color={muted} mt={1}>
                    Shortfall: <Text as="span" fontWeight="700" color="red.400">
                      {Number(smsMat.shortfall).toFixed(2)} {smsMat.material_unit}
                    </Text>
                  </Text>
                </Box>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Supplier Phone</FormLabel>
                  <Input value={smsPhone} onChange={e => setSmsPhone(e.target.value)}
                    placeholder="+94711234567" borderRadius="lg" fontFamily="mono" />
                </FormControl>
              </VStack>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            {smsSent ? (
              <Button colorScheme="blue" onClick={smsDisc.onClose} borderRadius="lg" w="full">Done</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={smsDisc.onClose} borderRadius="lg">Cancel</Button>
                <Button colorScheme="blue" leftIcon={<FiSend />}
                  isLoading={smsSending} borderRadius="lg"
                  onClick={() => askConfirm("Send Supply SMS", "Send an SMS notification to the supplier for this material shortfall?", sendSms, "Send SMS", "blue")}>Send SMS</Button>
              </>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Delete Prediction Confirmation ──────────────────────────────────── */}
      <AlertDialog isOpen={deleteDlg.isOpen} onClose={deleteDlg.onClose}
        leastDestructiveRef={deleteRef} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="16px">
            <AlertDialogHeader fontSize="md" fontWeight="700">Delete Prediction</AlertDialogHeader>
            <AlertDialogBody fontSize="sm">
              Permanently delete the <strong>{deleteTarget?.product_name}</strong> prediction for{" "}
              <strong>{deleteTarget?.month_label}</strong>? This cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={deleteRef} onClick={deleteDlg.onClose} size="sm">Keep</Button>
              <Button colorScheme="red" onClick={confirmDeletePrediction} size="sm">
                Yes, Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* ── Confirm Dialog ───────────────────────────────────────────────────── */}
      <ConfirmDialog
        isOpen={confirmDisc.isOpen}
        onClose={confirmDisc.onClose}
        onConfirm={runConfirm}
        title={confirmState?.title}
        body={confirmState?.body}
        confirmLabel={confirmState?.label}
        colorScheme={confirmState?.scheme}
        isLoading={running || savingActual || smsSending}
      />
    </VStack>
  );
}

// ── Missing Actuals Panel ──────────────────────────────────────────────────────
function MissingActualsPanel({ onRecord, toast, panelBg, bg, border, theadBg, rowHover, thColor, muted, nameColor }) {
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const muted2 = useColorModeValue("gray.500", "gray.400");

  useEffect(() => {
    predictionsApi.list()
      .then(({ data }) => {
        const today = new Date();
        const past = data.filter(p => {
          const d = new Date(p.year, p.month - 1, 1);
          return d < today && p.actual_qty === null;
        });
        setPending(past.slice(0, 20));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading || pending.length === 0) return null;

  return (
    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} overflow="hidden" boxShadow="sm">
      <Flex px={5} py={3} bg={theadBg} borderBottomWidth="1px" borderColor={border}
        justify="space-between" align="center">
        <HStack spacing={2}>
          <Box as={FiAlertTriangle} color="orange.400" />
          <Text fontWeight="700" fontSize="sm" color={nameColor}>Awaiting Actual Records</Text>
        </HStack>
        <Badge colorScheme="orange" borderRadius="full">{pending.length}</Badge>
      </Flex>
      <TableContainer>
        <Table size="sm">
          <Thead bg={theadBg}>
            <Tr>
              <Th color={thColor} pl={5}>Product</Th>
              <Th color={thColor}>Period</Th>
              <Th color={thColor} isNumeric>Predicted</Th>
              <Th color={thColor}>Confidence</Th>
              <Th color={thColor}></Th>
            </Tr>
          </Thead>
          <Tbody>
            {pending.map(p => (
              <Tr key={p.id} _hover={{ bg: rowHover }}>
                <Td pl={5} fontWeight="600" fontSize="sm">{p.product_name}</Td>
                <Td fontSize="sm" color={muted2}>{p.month_label}</Td>
                <Td isNumeric fontWeight="600">{Number(p.predicted_qty).toLocaleString()}</Td>
                <Td>
                  <HStack spacing={1}>
                    <Progress value={p.confidence} size="xs" colorScheme="blue" w="50px" borderRadius="full" />
                    <Text fontSize="xs">{p.confidence}%</Text>
                  </HStack>
                </Td>
                <Td>
                  <Button size="xs" colorScheme="blue" variant="outline" borderRadius="lg"
                    leftIcon={<FiEdit2 />} onClick={() => onRecord(p)}>
                    Record
                  </Button>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </TableContainer>
    </Box>
  );
}
