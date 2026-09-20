import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  Box, Flex, HStack, VStack, Text, Button, Input,
  Icon, IconButton, Badge, Spinner, Checkbox,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Select, Textarea,
  NumberInput, NumberInputField,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  SimpleGrid, Tooltip, useDisclosure, useColorModeValue,
  Alert, AlertIcon, AlertDescription,
  AlertDialog, AlertDialogBody, AlertDialogFooter,
  AlertDialogHeader, AlertDialogContent, AlertDialogOverlay,
  Divider, Progress, Grid,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  Tag, TagLabel,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiPlus, FiCheck, FiX, FiClock, FiPackage, FiBarChart2,
  FiActivity, FiShield, FiCheckCircle, FiCalendar,
  FiChevronRight, FiChevronLeft, FiList, FiAlertTriangle,
  FiAlertCircle, FiDroplet, FiTrash2,
} from "react-icons/fi";
import { GiFactory, GiHerbsBundle } from "react-icons/gi";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Cell,
} from "recharts";
import { productionApi } from "../../api/production";
import { productsApi } from "../../api/products";
import { rawMaterialsApi } from "../../api/rawMaterials";
import { useAuth } from "../../context/AuthContext";

function drfError(err, fallback = "Something went wrong.") {
  const d = err?.response?.data;
  if (!d) return fallback;
  if (typeof d === "string") return d;
  if (d.detail) return Array.isArray(d.detail) ? d.detail[0] : d.detail;
  if (Array.isArray(d)) return d[0];
  const first = Object.values(d)[0];
  return Array.isArray(first) ? first[0] : first || fallback;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const STAGES = [
  { key: "MIXING",        label: "Mixing",        short: "Mix",  icon: FiDroplet,      color: "#3F51B5", light: "#E8EAF6", bar: "blue"   },
  { key: "PACKAGING",     label: "Packaging",     short: "Pack", icon: FiPackage,      color: "#7B1FA2", light: "#F3E5F5", bar: "purple" },
  { key: "QUALITY_CHECK", label: "Quality Check", short: "QC",  icon: FiShield,       color: "#E65100", light: "#FBE9E7", bar: "orange" },
  { key: "COMPLETED",     label: "Completed",     short: "Done", icon: FiCheckCircle,  color: "#75B841", light: "#E8F5E9", bar: "green"  },
];
const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.key, s]));

const QC_RESULT_CONFIG = {
  PENDING:  { label: "Pending Review",       color: "orange", scheme: "orange" },
  PASS:     { label: "Passed",               color: "green",  scheme: "green"  },
  FAIL:     { label: "Failed — Rework",      color: "yellow", scheme: "yellow" },
  REJECTED: { label: "Rejected — Dispose",   color: "red",    scheme: "red"    },
};

const GRADES = ["A", "B", "C", "D"];
const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

const EMPTY_FORM = { product: "", planned_qty: "", schedule_date: "", notes: "" };
const EMPTY_QC   = { result: "PENDING", color_grade: "", aroma_grade: "", texture_grade: "",
                     moisture_pct: "", foreign_matter: false, notes: "" };

const BAR_COLORS = ["#3F51B5","#7B1FA2","#E65100","#6E3710","#C62828","#F57F17","#1565C0","#75B841"];

// ── Stage pipeline ────────────────────────────────────────────────────────────
function StagePipeline({ stage }) {
  const activeIdx = STAGES.findIndex((s) => s.key === stage);
  return (
    <Flex align="flex-start" w="full">
      {STAGES.map((s, idx) => {
        const isDone   = idx < activeIdx;
        const isActive = idx === activeIdx;
        const dot = isDone ? "#75B841" : isActive ? s.color : "#D1D5DB";
        const txt = isDone ? "green.600" : isActive ? s.color : "gray.300";
        return (
          <Flex key={s.key} align="flex-start" flex={idx < STAGES.length - 1 ? "1" : "0"}>
            <Flex direction="column" align="center" minW="52px">
              <Box w="36px" h="36px" borderRadius="full" bg={dot}
                display="flex" alignItems="center" justifyContent="center"
                border="2px solid" borderColor={dot}
                boxShadow={isActive ? `0 0 0 5px ${s.color}22` : "none"} transition="all .3s">
                <Icon as={isDone ? FiCheck : s.icon} color={isDone || isActive ? "white" : "gray.300"} fontSize="15px" />
              </Box>
              <Text fontSize="10px" fontWeight={isActive ? "700" : "500"} color={txt}
                mt="5px" textAlign="center" lineHeight="1.2" whiteSpace="nowrap">{s.short}</Text>
              {isActive && <Text fontSize="9px" color={s.color} fontWeight="600" mt="2px">Active</Text>}
            </Flex>
            {idx < STAGES.length - 1 && (
              <Box flex="1" h="2px" bg={isDone ? "#75B841" : "#D1D5DB"} mt="17px" mx="2px" transition="background .3s" />
            )}
          </Flex>
        );
      })}
    </Flex>
  );
}

// ── Stage badge ───────────────────────────────────────────────────────────────
function StageBadge({ stage }) {
  if (stage === "CANCELLED") return <Badge colorScheme="red" borderRadius="full" px={2}>Cancelled</Badge>;
  const s = STAGE_MAP[stage];
  if (!s) return <Badge>{stage}</Badge>;
  return <Badge px={2} borderRadius="full" fontSize="11px" bg={s.light} color={s.color} fontWeight="700">{s.label}</Badge>;
}

// ── KPI card ──────────────────────────────────────────────────────────────────
function KpiCard({ label, value, icon, color, sub, cardBg, borderColor }) {
  return (
    <Box bg={cardBg} borderRadius="14px" p={4} border="1px solid" borderColor={borderColor}
      boxShadow="0 1px 6px rgba(0,0,0,.05)">
      <HStack spacing={3} align="flex-start">
        <Flex w="40px" h="40px" borderRadius="12px" bg={`${color}18`} align="center" justify="center" flexShrink={0}>
          <Icon as={icon} color={color} fontSize="18px" />
        </Flex>
        <Box>
          <Text fontSize="22px" fontWeight="800" lineHeight="1">{value}</Text>
          <Text fontSize="12px" fontWeight="600" color="gray.500" mt="3px">{label}</Text>
          {sub && <Text fontSize="11px" color="gray.400" mt="1px">{sub}</Text>}
        </Box>
      </HStack>
    </Box>
  );
}

// ── Batch card ────────────────────────────────────────────────────────────────
function BatchCard({ batch, onAdvance, onCancel, onQC, saving, cardBg, borderColor, isAdmin }) {
  const s = STAGE_MAP[batch.stage] || {};
  const started  = new Date(batch.started_at);
  const hoursAgo = Math.round((Date.now() - started) / 36e5);
  const timeLabel = hoursAgo < 1 ? "Just started" : hoursAgo < 24 ? `${hoursAgo}h ago` : `${Math.floor(hoursAgo / 24)}d ago`;
  const nextMeta  = batch.next_stage ? STAGE_MAP[batch.next_stage] : null;
  const qc        = batch.quality_check;
  const isAtQC    = batch.stage === "QUALITY_CHECK";

  return (
    <Box bg={cardBg} borderRadius="16px" border="1px solid" borderColor={borderColor}
      overflow="hidden" boxShadow="0 2px 12px rgba(0,0,0,.06)"
      transition="box-shadow .2s" _hover={{ boxShadow: "0 4px 20px rgba(0,0,0,.1)" }}>
      <Flex px={5} py={3} align="center" justify="space-between"
        bg={s.light || "gray.50"} borderBottom="1px solid" borderColor="gray.100">
        <HStack spacing={3}>
          <Flex w="32px" h="32px" borderRadius="9px" bg={s.color || "#999"} align="center" justify="center">
            <Icon as={s.icon || FiActivity} color="white" fontSize="15px" />
          </Flex>
          <Box>
            <Text fontSize="13px" fontWeight="800" color="#1E293B" lineHeight="1.2">{batch.product_name}</Text>
            <Text fontSize="11px" color="gray.400">Batch #{batch.id}</Text>
          </Box>
        </HStack>
        <HStack spacing={2}>
          {qc && (
            <Badge colorScheme={QC_RESULT_CONFIG[qc.result]?.scheme || "gray"} borderRadius="full" fontSize="10px" px={2}>
              QC: {QC_RESULT_CONFIG[qc.result]?.label || qc.result}
            </Badge>
          )}
          <Badge bg={s.color} color="white" borderRadius="full" px={2} fontSize="10px">{s.label || batch.stage}</Badge>
          <Tooltip label="Cancel batch" placement="top">
            <IconButton icon={<FiX />} size="xs" variant="ghost" colorScheme="red"
              borderRadius="full" onClick={() => onCancel(batch)} aria-label="Cancel" />
          </Tooltip>
        </HStack>
      </Flex>

      <Box px={5} pt={5} pb={3}><StagePipeline stage={batch.stage} /></Box>
      <Divider />

      <Flex px={5} py={3} justify="space-between" align="center" wrap="wrap" gap={2}>
        <HStack spacing={4} fontSize="12px" color="gray.500">
          <HStack spacing={1}><Icon as={FiClock} fontSize="11px" /><Text>{timeLabel}</Text></HStack>
          <HStack spacing={1}>
            <Icon as={FiPackage} fontSize="11px" />
            <Text fontWeight="600" color="#1E293B">{Number(batch.planned_qty).toFixed(0)} units planned</Text>
          </HStack>
          {batch.schedule_date && (
            <HStack spacing={1}>
              <Icon as={FiCalendar} fontSize="11px" />
              <Text>{new Date(batch.schedule_date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</Text>
            </HStack>
          )}
        </HStack>
        <HStack spacing={2}>
          {isAtQC && (
            <Button size="sm" borderRadius="10px" fontWeight="700" fontSize="12px"
              colorScheme="orange" variant="outline" leftIcon={<FiShield />}
              onClick={() => onQC(batch)}>
              {qc ? "Update QC" : "Submit QC"}
            </Button>
          )}
          {batch.next_stage && batch.next_stage !== "COMPLETED" && (
            <Button size="sm" borderRadius="10px" fontWeight="700" fontSize="12px"
              bg={nextMeta?.color || "blue.500"}
              color="white" _hover={{ opacity: 0.88 }}
              leftIcon={<FiChevronRight />}
              onClick={() => onAdvance(batch)} isLoading={saving}>
              {`Advance to ${STAGE_MAP[batch.next_stage]?.label || batch.next_stage}`}
            </Button>
          )}
          {batch.next_stage === "COMPLETED" && (
            isAdmin ? (
              <Button size="sm" borderRadius="10px" fontWeight="700" fontSize="12px"
                bg="#75B841" color="white" _hover={{ opacity: 0.88 }}
                leftIcon={<FiCheck />}
                onClick={() => onAdvance(batch)} isLoading={saving}>
                Mark Complete
              </Button>
            ) : (
              <Tooltip label="Only Admin can complete a batch" placement="top">
                <Button size="sm" borderRadius="10px" fontWeight="700" fontSize="12px"
                  bg="gray.300" color="gray.500" cursor="not-allowed" leftIcon={<FiCheck />} isDisabled>
                  Mark Complete
                </Button>
              </Tooltip>
            )
          )}
        </HStack>
      </Flex>
      {batch.notes && (
        <Box px={5} pb={3}>
          <Text fontSize="11px" color="gray.400" fontStyle="italic">Note: {batch.notes}</Text>
        </Box>
      )}
    </Box>
  );
}

// ── Production requirements panel ─────────────────────────────────────────────
function ProductionRequirements({ product, plannedQty, stockMap }) {
  const qty = parseFloat(plannedQty) || 0;
  if (!product || !qty) return null;

  const items = (product.recipe || []).map((r) => {
    const needed  = r.quantity_per_unit * qty;
    const inStock = stockMap[r.material] ?? 0;
    const pct     = inStock > 0 ? Math.min((inStock / needed) * 100, 100) : 0;
    const st      = inStock >= needed ? "ok" : inStock > 0 ? "low" : "out";
    return { ...r, needed, inStock, pct, status: st };
  });

  const insufficient = items.filter((i) => i.status !== "ok").length;
  const canProduce   = insufficient === 0;
  const maxUnits     = items.length === 0 ? 0 :
    Math.floor(Math.min(...items.map((i) => i.quantity_per_unit > 0 ? i.inStock / i.quantity_per_unit : Infinity)));

  const CFG = {
    ok:  { color: "green.600",  bg: "#E8F5E9", bar: "green",  icon: FiCheckCircle,   label: "OK"           },
    low: { color: "orange.600", bg: "#FFF7ED", bar: "orange", icon: FiAlertTriangle, label: "Insufficient" },
    out: { color: "red.600",    bg: "#FFF5F5", bar: "red",    icon: FiAlertCircle,   label: "No Stock"     },
  };

  return (
    <Box border="1px solid" borderColor={canProduce ? "green.200" : "orange.200"}
      borderRadius="14px" overflow="hidden" mt={1}>
      <Flex align="center" justify="space-between" px={4} py={3}
        bg={canProduce ? "green.50" : "orange.50"} borderBottom="1px solid"
        borderColor={canProduce ? "green.100" : "orange.100"}>
        <HStack spacing={2}>
          <Icon as={GiHerbsBundle} color={canProduce ? "green.600" : "orange.600"} fontSize="16px" />
          <Text fontSize="12px" fontWeight="700" color={canProduce ? "green.700" : "orange.700"}>
            Raw Material Requirements
          </Text>
        </HStack>
        <HStack spacing={2}>
          {!canProduce && <Badge colorScheme="orange" borderRadius="full" fontSize="10px">{insufficient} shortage{insufficient > 1 ? "s" : ""}</Badge>}
          <Badge colorScheme={canProduce ? "green" : "gray"} borderRadius="full" fontSize="10px">Max: {maxUnits.toLocaleString()} units</Badge>
        </HStack>
      </Flex>
      <Box bg="white">
        {items.length === 0
          ? <Flex align="center" justify="center" py={5} color="gray.400"><Text fontSize="sm">No recipe defined.</Text></Flex>
          : items.map((item, idx) => {
              const cfg = CFG[item.status];
              return (
                <Box key={item.id} px={4} py={3} bg={item.status !== "ok" ? cfg.bg : "white"}
                  borderBottom={idx < items.length - 1 ? "1px solid" : "none"} borderColor="gray.100">
                  <Flex align="center" justify="space-between" mb="6px">
                    <HStack spacing={2}>
                      <Icon as={cfg.icon} color={cfg.color} fontSize="13px" />
                      <Text fontSize="13px" fontWeight="700" color="#1E293B">{item.material_name}</Text>
                      <Badge fontSize="9px" bg={cfg.bg} color={cfg.color}
                        border="1px solid" borderColor={item.status === "ok" ? "green.200" : item.status === "low" ? "orange.200" : "red.200"}
                        borderRadius="full" px={2}>{cfg.label}</Badge>
                    </HStack>
                    <HStack spacing={3} fontSize="12px">
                      <Box textAlign="right">
                        <Text fontWeight="700" color={cfg.color}>
                          {item.needed % 1 === 0 ? item.needed.toFixed(0) : item.needed.toFixed(2)} {item.material_unit}
                        </Text>
                        <Text color="gray.400" fontSize="10px">needed</Text>
                      </Box>
                      <Box textAlign="right">
                        <Text fontWeight="600" color={item.status === "ok" ? "gray.600" : cfg.color}>
                          {item.inStock % 1 === 0 ? item.inStock.toFixed(0) : item.inStock.toFixed(2)} {item.material_unit}
                        </Text>
                        <Text color="gray.400" fontSize="10px">in stock</Text>
                      </Box>
                    </HStack>
                  </Flex>
                  <Progress value={item.pct} size="xs" colorScheme={cfg.bar} borderRadius="full" bg="gray.100" />
                  <Text fontSize="9px" color="gray.400" mt="2px">
                    {item.pct.toFixed(0)}% available · {item.quantity_per_unit} {item.material_unit} per unit
                  </Text>
                </Box>
              );
            })
        }
      </Box>
      {items.length > 0 && (
        <Flex px={4} py={3} bg={canProduce ? "green.50" : "red.50"}
          borderTop="1px solid" borderColor={canProduce ? "green.100" : "red.100"}
          align="center" gap={2}>
          <Icon as={canProduce ? FiCheckCircle : FiAlertTriangle}
            color={canProduce ? "green.600" : "red.600"} fontSize="14px" />
          <Text fontSize="12px" fontWeight="700" color={canProduce ? "green.700" : "red.700"}>
            {canProduce
              ? `Sufficient stock to produce all ${qty.toLocaleString()} units.`
              : `Not enough stock. Max producible: ${maxUnits.toLocaleString()} units.`}
          </Text>
        </Flex>
      )}
    </Box>
  );
}

// ── Custom Recharts tooltip ────────────────────────────────────────────────────
function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <Box bg="white" border="1px solid" borderColor="gray.200" borderRadius="10px" px={3} py={2} shadow="md" fontSize="12px">
      <Text fontWeight="700" color="#1E293B" mb={1}>{label}</Text>
      {payload.map((p) => (
        <Text key={p.dataKey} color={p.color || "#1E293B"}>
          {p.name}: <strong>{p.value != null ? p.value : "—"}</strong>
        </Text>
      ))}
    </Box>
  );
}

// ── Calendar day cell ─────────────────────────────────────────────────────────
function CalendarCell({ day, batchesForDay, isToday, isEmpty, cellBg, todayBg, borderColor }) {
  if (isEmpty) return <Box borderRadius="10px" bg="transparent" minH="80px" />;
  return (
    <Box borderRadius="10px" border="1px solid" borderColor={isToday ? "blue.400" : borderColor}
      bg={isToday ? todayBg : cellBg} minH="80px" p={2} overflow="hidden">
      <Text fontSize="13px" fontWeight={isToday ? "800" : "600"}
        color={isToday ? "blue.600" : undefined} mb={1}>{day}</Text>
      <VStack spacing={1} align="stretch">
        {batchesForDay.slice(0, 3).map((b) => {
          const st = STAGE_MAP[b.stage];
          return (
            <Box key={b.id} px={2} py="2px" borderRadius="5px"
              bg={st?.light || "gray.100"} border="1px solid" borderColor={st?.color + "44" || "gray.200"}>
              <Text fontSize="10px" fontWeight="700" color={st?.color || "gray.600"} noOfLines={1}>
                #{b.id} {b.product_name}
              </Text>
            </Box>
          );
        })}
        {batchesForDay.length > 3 && (
          <Text fontSize="9px" color="gray.400" px={1}>+{batchesForDay.length - 3} more</Text>
        )}
      </VStack>
    </Box>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ProductionPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";

  // ── Color mode values (ALL pre-declared — never inside map/ternary) ─────────
  const cardBg      = useColorModeValue("white", "#1E293B");
  const borderColor = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg   = useColorModeValue("gray.50", "#0F172A");
  const hoverBg     = useColorModeValue("gray.50", "gray.750");
  const calCellBg   = useColorModeValue("white", "#1E293B");
  const calTodayBg  = useColorModeValue("blue.50", "#1a2744");
  const calHeaderBg = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const textMuted   = useColorModeValue("gray.500", "gray.400");
  const tabBorderColor = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");

  // ── State ────────────────────────────────────────────────────────────────────
  const [batches,       setBatches]      = useState([]);
  const [products,      setProducts]     = useState([]);
  const [rawMaterials,  setRawMaterials] = useState([]);
  const [stats,         setStats]        = useState(null);
  const [consumption,   setConsumption]  = useState(null);
  const [scheduleData,  setScheduleData] = useState(null);
  const today = useMemo(() => new Date(), []);
  const [calDate, setCalDate] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const [loading,      setLoading]      = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [schLoading,   setSchLoading]   = useState(false);
  const [saving,       setSaving]       = useState(false);
  const [activeTab,    setActiveTab]    = useState(0);
  const [form,         setForm]         = useState(EMPTY_FORM);
  const [completingBatch, setCompletingBatch] = useState(null);
  const [actualQty,    setActualQty]    = useState("");
  const [qcBatch,      setQcBatch]      = useState(null);
  const [qcForm,       setQcForm]       = useState(EMPTY_QC);

  const batchModal    = useDisclosure();
  const completeModal = useDisclosure();
  const qcModal       = useDisclosure();
  const deleteDlg     = useDisclosure();
  const confirmDisc   = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const toast         = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() {
    confirmDisc.onClose();
    confirmState?.action();
  }
  const cancelRef     = useRef();
  const [deleteTarget, setDeleteTarget] = useState(null);

  // ── Data loading ─────────────────────────────────────────────────────────────
  const loadBatches = useCallback(async () => {
    try {
      const [bRes, pRes, mRes] = await Promise.all([
        productionApi.list(),
        productsApi.list(),
        rawMaterialsApi.list(),
      ]);
      setBatches(bRes.data);
      setProducts(pRes.data);
      setRawMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load production data", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadStats = useCallback(async () => {
    if (stats) return;
    setStatsLoading(true);
    try {
      const [sRes, cRes] = await Promise.all([
        productionApi.stats(),
        productionApi.consumption(30),
      ]);
      setStats(sRes.data);
      setConsumption(cRes.data);
    } catch {
      toast({ title: "Failed to load monitoring data", status: "error", duration: 3000 });
    } finally {
      setStatsLoading(false);
    }
  }, [stats, toast]);

  const loadSchedule = useCallback(async () => {
    setSchLoading(true);
    try {
      const res = await productionApi.schedule(calDate.year, calDate.month);
      setScheduleData(res.data);
    } catch {
      toast({ title: "Failed to load schedule", status: "error", duration: 3000 });
    } finally {
      setSchLoading(false);
    }
  }, [calDate, toast]);

  useEffect(() => { loadBatches(); }, [loadBatches]);
  useEffect(() => { if (activeTab === 2) loadStats(); }, [activeTab, loadStats]);
  useEffect(() => { if (activeTab === 1) loadSchedule(); }, [activeTab, loadSchedule]);

  // ── Derived data ──────────────────────────────────────────────────────────────
  const stockMap = useMemo(() => {
    const m = {};
    for (const mat of rawMaterials) m[mat.id] = parseFloat(mat.current_stock) || 0;
    return m;
  }, [rawMaterials]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(form.product)) || null,
    [products, form.product],
  );

  const activeBatches = useMemo(() =>
    batches.filter((b) => b.stage !== "COMPLETED" && b.stage !== "CANCELLED"),
    [batches]);

  const doneBatches = useMemo(() =>
    batches.filter((b) => b.stage === "COMPLETED" || b.stage === "CANCELLED"),
    [batches]);

  const completedToday = useMemo(() =>
    doneBatches.filter((b) => {
      if (!b.completed_at) return false;
      return new Date(b.completed_at).toDateString() === today.toDateString();
    }).length,
    [doneBatches, today]);

  const byStage = useMemo(() =>
    STAGES.slice(0, 3).map((s) => ({
      ...s, count: activeBatches.filter((b) => b.stage === s.key).length,
    })), [activeBatches]);

  // Calendar grid
  const calendarCells = useMemo(() => {
    if (!calDate) return [];
    const firstDay = new Date(calDate.year, calDate.month - 1, 1).getDay();
    const daysInMonth = new Date(calDate.year, calDate.month, 0).getDate();
    const startPad = (firstDay + 6) % 7; // Monday-first
    const cells = [];
    for (let i = 0; i < startPad; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calDate]);

  // Efficiency trend chart data — only non-null yield days
  const trendData = useMemo(() => {
    if (!stats?.efficiency_trend) return [];
    return stats.efficiency_trend.filter((d) => d.avg_yield != null).map((d) => ({
      date: d.date.slice(5),
      yield: d.avg_yield,
      batches: d.batches,
    }));
  }, [stats]);

  // Consumption bar chart data
  const consumptionData = useMemo(() => {
    if (!consumption?.materials) return [];
    return consumption.materials.slice(0, 8).map((m) => ({
      name: m.material_name.length > 16 ? m.material_name.slice(0, 14) + "…" : m.material_name,
      total: m.total_used,
      unit: m.unit,
    }));
  }, [consumption]);

  // ── Actions ───────────────────────────────────────────────────────────────────
  async function createBatch() {
    setSaving(true);
    try {
      await productionApi.create(form);
      toast({ title: "Batch started — now in Mixing stage", status: "success", duration: 3000, isClosable: true });
      batchModal.onClose();
      setForm(EMPTY_FORM);
      loadBatches();
    } catch (err) {
      toast({ title: drfError(err, "Failed to create batch"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  async function advance(batch) {
    if (batch.next_stage === "COMPLETED") {
      setCompletingBatch(batch);
      setActualQty(String(batch.planned_qty));
      completeModal.onOpen();
      return;
    }
    setSaving(true);
    try {
      await productionApi.advanceStage(batch.id, {});
      toast({ title: `Advanced to ${STAGE_MAP[batch.next_stage]?.label || batch.next_stage}`, status: "success", duration: 2000 });
      loadBatches();
    } catch (err) {
      toast({ title: drfError(err, "Failed to advance stage"), status: "error", duration: 5000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  async function completeBatch() {
    setSaving(true);
    try {
      await productionApi.advanceStage(completingBatch.id, { actual_qty: actualQty });
      toast({ title: "Batch completed — materials deducted from inventory", status: "success", duration: 4000, isClosable: true });
      completeModal.onClose();
      setStats(null); // reset stats so monitoring refreshes
      loadBatches();
    } catch (err) {
      toast({ title: "Completion failed", description: drfError(err, "Check raw material stock levels."),
        status: "error", duration: 8000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  async function cancelBatch(batch) {
    if (!window.confirm(`Cancel Batch #${batch.id} — ${batch.product_name}?`)) return;
    try {
      await productionApi.cancel(batch.id);
      toast({ title: `Batch #${batch.id} cancelled`, status: "info", duration: 2000 });
      loadBatches();
    } catch {
      toast({ title: "Failed to cancel batch", status: "error", duration: 3000 });
    }
  }

  async function confirmDeleteBatch() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await productionApi.remove(deleteTarget.id);
      toast({ title: `Batch #${deleteTarget.id} deleted`, status: "success", duration: 2000 });
      deleteDlg.onClose();
      loadBatches();
    } catch (err) {
      toast({ title: drfError(err, "Delete failed"), status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  function openQC(batch) {
    setQcBatch(batch);
    const existing = batch.quality_check;
    setQcForm(existing ? {
      result:        existing.result        || "PENDING",
      color_grade:   existing.color_grade   || "",
      aroma_grade:   existing.aroma_grade   || "",
      texture_grade: existing.texture_grade || "",
      moisture_pct:  existing.moisture_pct  != null ? String(existing.moisture_pct) : "",
      foreign_matter: existing.foreign_matter || false,
      notes:         existing.notes         || "",
    } : EMPTY_QC);
    qcModal.onOpen();
  }

  async function submitQC() {
    setSaving(true);
    try {
      const payload = {
        ...qcForm,
        moisture_pct: qcForm.moisture_pct !== "" ? parseFloat(qcForm.moisture_pct) : null,
      };
      await productionApi.qualityCheck(qcBatch.id, payload);
      toast({ title: `QC record saved for Batch #${qcBatch.id}`, status: "success", duration: 3000 });
      qcModal.onClose();
      loadBatches();
    } catch (err) {
      toast({ title: drfError(err, "Failed to save QC record"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  function prevMonth() {
    setCalDate((d) => {
      const m = d.month === 1 ? 12 : d.month - 1;
      const y = d.month === 1 ? d.year - 1 : d.year;
      return { year: y, month: m };
    });
    setScheduleData(null);
  }

  function nextMonth() {
    setCalDate((d) => {
      const m = d.month === 12 ? 1 : d.month + 1;
      const y = d.month === 12 ? d.year + 1 : d.year;
      return { year: y, month: m };
    });
    setScheduleData(null);
  }

  // ── Loading ───────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Flex justify="center" align="center" minH="300px" direction="column" gap={3}>
        <Spinner size="xl" color="blue.500" thickness="3px" />
        <Text color="gray.400" fontSize="sm">Loading production data…</Text>
      </Flex>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <VStack align="stretch" spacing={6}>

      <PageHeader
        title="Production Management"
        description="Schedule and monitor production batches and quality control"
      >
        <Button leftIcon={<FiPlus />} colorScheme="blue" borderRadius="10px" fontWeight="700"
          onClick={batchModal.onOpen}>
          Start New Batch
        </Button>
      </PageHeader>

      {/* KPI Row */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <KpiCard label="Active Batches"  value={activeBatches.length}      icon={GiFactory}      color="#1E293B" sub="In pipeline now"     cardBg={cardBg} borderColor={borderColor} />
        <KpiCard label="Completed Today" value={completedToday}             icon={FiCheckCircle}  color="#75B841" sub="Finished this session" cardBg={cardBg} borderColor={borderColor} />
        <KpiCard label="Total Batches"   value={batches.length}             icon={FiList}         color="#7B1FA2" sub="All time"              cardBg={cardBg} borderColor={borderColor} />
        <KpiCard label="At Quality Check" value={byStage[2]?.count || 0}   icon={FiShield}       color="#E65100" sub="Awaiting inspection"   cardBg={cardBg} borderColor={borderColor} />
      </SimpleGrid>

      {/* Tabs */}
      <Tabs index={activeTab} onChange={setActiveTab} isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorderColor}>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiActivity} mr={2} />Active Tracking</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiCalendar} mr={2} />Schedule &amp; Calendar</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiBarChart2} mr={2} />Monitoring</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiList} mr={2} />Batch History</Tab>
        </TabList>

        <TabPanels>

          {/* ── Tab 1: Active Tracking ──────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            {/* Stage summary strip */}
            {activeBatches.length > 0 && (
              <Box bg={cardBg} borderRadius="14px" border="1px solid" borderColor={borderColor}
                px={5} py={4} mb={5} boxShadow="0 1px 6px rgba(0,0,0,.05)">
                <Text fontSize="11px" fontWeight="700" color={textMuted} textTransform="uppercase"
                  letterSpacing="1px" mb={3}>Stage Overview</Text>
                <Flex gap={5} wrap="wrap" align="center">
                  {byStage.map((s) => (
                    <HStack key={s.key} spacing={2}>
                      <Flex w="28px" h="28px" borderRadius="8px" bg={s.light} align="center" justify="center">
                        <Icon as={s.icon} color={s.color} fontSize="13px" />
                      </Flex>
                      <Box>
                        <Text fontSize="16px" fontWeight="800" lineHeight="1">{s.count}</Text>
                        <Text fontSize="11px" color={textMuted}>{s.label}</Text>
                      </Box>
                    </HStack>
                  ))}
                  <Divider orientation="vertical" h="36px" />
                  <Alert status="info" py={2} px={3} borderRadius="10px" fontSize="12px" flex="1" minW="220px">
                    <AlertIcon boxSize="14px" />
                    <AlertDescription>Materials auto-deducted when batch completes.</AlertDescription>
                  </Alert>
                </Flex>
              </Box>
            )}

            {/* Active batch cards */}
            {activeBatches.length > 0 ? (
              <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
                {activeBatches.map((batch) => (
                  <BatchCard key={batch.id} batch={batch}
                    onAdvance={advance} onCancel={cancelBatch} onQC={openQC}
                    saving={saving} cardBg={cardBg} borderColor={borderColor} isAdmin={isAdmin} />
                ))}
              </SimpleGrid>
            ) : (
              <Flex direction="column" align="center" justify="center" bg={cardBg}
                borderRadius="16px" border="2px dashed" borderColor={borderColor} py={16} gap={4}>
                <Flex w="64px" h="64px" borderRadius="18px" bg={subduedBg} align="center" justify="center">
                  <Icon as={GiFactory} fontSize="28px" color="gray.300" />
                </Flex>
                <Box textAlign="center">
                  <Text fontWeight="700" color="gray.500" fontSize="lg">No active batches</Text>
                  <Text color="gray.400" fontSize="sm" mt={1}>Click "Start New Batch" to begin the pipeline</Text>
                </Box>
                <Button leftIcon={<FiPlus />} colorScheme="blue" onClick={batchModal.onOpen}>Start First Batch</Button>
              </Flex>
            )}
          </TabPanel>

          {/* ── Tab 2: Schedule & Calendar ──────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Box bg={cardBg} borderRadius="16px" border="1px solid" borderColor={borderColor}
              overflow="hidden" boxShadow="0 1px 8px rgba(0,0,0,.06)">
              {/* Month navigation header */}
              <Flex px={5} py={4} align="center" justify="space-between"
                borderBottom="1px solid" borderColor={borderColor}>
                <IconButton icon={<FiChevronLeft />} variant="ghost" size="sm"
                  onClick={prevMonth} aria-label="Previous month" />
                <Text fontWeight="700" fontSize="md">
                  {MONTH_NAMES[calDate.month - 1]} {calDate.year}
                </Text>
                <IconButton icon={<FiChevronRight />} variant="ghost" size="sm"
                  onClick={nextMonth} aria-label="Next month" />
              </Flex>

              {schLoading ? (
                <Flex justify="center" py={12}><Spinner color="blue.400" /></Flex>
              ) : (
                <Box p={4}>
                  {/* Week header */}
                  <Grid templateColumns="repeat(7,1fr)" gap={2} mb={2}>
                    {WEEK_DAYS.map((d) => (
                      <Box key={d} bg={calHeaderBg} borderRadius="8px" py={2} textAlign="center">
                        <Text fontSize="11px" fontWeight="700" color={textMuted}>{d}</Text>
                      </Box>
                    ))}
                  </Grid>

                  {/* Calendar grid */}
                  <Grid templateColumns="repeat(7,1fr)" gap={2}>
                    {calendarCells.map((day, idx) => {
                      const dateKey = day
                        ? `${calDate.year}-${String(calDate.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
                        : null;
                      const batchesForDay = (dateKey && scheduleData?.schedule?.[dateKey]) || [];
                      const isToday = day === today.getDate()
                        && calDate.month === today.getMonth() + 1
                        && calDate.year  === today.getFullYear();
                      return (
                        <CalendarCell key={idx}
                          day={day} batchesForDay={batchesForDay}
                          isToday={isToday} isEmpty={!day}
                          cellBg={calCellBg} todayBg={calTodayBg} borderColor={borderColor}
                        />
                      );
                    })}
                  </Grid>
                </Box>
              )}

              {/* Legend */}
              <Flex px={5} py={3} borderTop="1px solid" borderColor={borderColor}
                gap={4} wrap="wrap" align="center">
                {STAGES.slice(0, 3).map((s) => (
                  <HStack key={s.key} spacing={1}>
                    <Box w="10px" h="10px" borderRadius="3px" bg={s.light} border="1px solid" borderColor={s.color + "66"} />
                    <Text fontSize="11px" color={textMuted}>{s.label}</Text>
                  </HStack>
                ))}
                <Box w="10px" h="10px" borderRadius="3px" bg="blue.50" border="1px solid" borderColor="blue.400" />
                <Text fontSize="11px" color={textMuted}>Today</Text>
              </Flex>
            </Box>

            {/* Unscheduled active batches */}
            {scheduleData?.unscheduled?.length > 0 && (
              <Box mt={5}>
                <Text fontSize="13px" fontWeight="700" color={textMuted} textTransform="uppercase"
                  letterSpacing="0.8px" mb={3}>
                  Unscheduled Active Batches ({scheduleData.unscheduled.length})
                </Text>
                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={3}>
                  {scheduleData.unscheduled.map((b) => {
                    const s = STAGE_MAP[b.stage];
                    return (
                      <HStack key={b.id} bg={cardBg} borderRadius="12px" border="1px solid"
                        borderColor={borderColor} p={3} spacing={3}>
                        <Flex w="32px" h="32px" borderRadius="8px" bg={s?.light || "gray.100"}
                          align="center" justify="center" flexShrink={0}>
                          <Icon as={s?.icon || FiActivity} color={s?.color} fontSize="14px" />
                        </Flex>
                        <Box flex="1" minW={0}>
                          <Text fontWeight="700" fontSize="13px" noOfLines={1}>{b.product_name}</Text>
                          <Text fontSize="11px" color={textMuted}>Batch #{b.id} · {Number(b.planned_qty).toFixed(0)} units</Text>
                        </Box>
                        <StageBadge stage={b.stage} />
                      </HStack>
                    );
                  })}
                </SimpleGrid>
              </Box>
            )}
          </TabPanel>

          {/* ── Tab 3: Monitoring ───────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            {statsLoading ? (
              <Flex justify="center" py={16} direction="column" align="center" gap={3}>
                <Spinner size="lg" color="blue.400" />
                <Text color="gray.400" fontSize="sm">Loading monitoring data…</Text>
              </Flex>
            ) : !stats ? (
              <Flex justify="center" py={12}>
                <Text color="gray.400">No monitoring data available yet.</Text>
              </Flex>
            ) : (
              <VStack align="stretch" spacing={6}>

                {/* Monitoring KPIs */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                  <Box bg={cardBg} borderRadius="14px" p={4} border="1px solid" borderColor={borderColor}>
                    <Text fontSize="11px" fontWeight="700" color={textMuted} textTransform="uppercase" letterSpacing="0.8px" mb={2}>Avg Yield</Text>
                    <Text fontSize="28px" fontWeight="800" color={stats.avg_yield_pct >= 95 ? "green.500" : stats.avg_yield_pct >= 80 ? "orange.500" : "red.500"} lineHeight="1">
                      {stats.avg_yield_pct}%
                    </Text>
                    <Text fontSize="11px" color={textMuted} mt={1}>of planned qty produced</Text>
                  </Box>
                  <Box bg={cardBg} borderRadius="14px" p={4} border="1px solid" borderColor={borderColor}>
                    <Text fontSize="11px" fontWeight="700" color={textMuted} textTransform="uppercase" letterSpacing="0.8px" mb={2}>QC Pass Rate</Text>
                    <Text fontSize="28px" fontWeight="800" color={stats.qc_pass_rate >= 90 ? "green.500" : "orange.500"} lineHeight="1">
                      {stats.qc_pass_rate}%
                    </Text>
                    <Text fontSize="11px" color={textMuted} mt={1}>of inspected batches</Text>
                  </Box>
                  <Box bg={cardBg} borderRadius="14px" p={4} border="1px solid" borderColor={borderColor}>
                    <Text fontSize="11px" fontWeight="700" color={textMuted} textTransform="uppercase" letterSpacing="0.8px" mb={2}>Total Completed</Text>
                    <Text fontSize="28px" fontWeight="800" lineHeight="1">{stats.total_completed}</Text>
                    <Text fontSize="11px" color={textMuted} mt={1}>batches all time</Text>
                  </Box>
                  <Box bg={cardBg} borderRadius="14px" p={4} border="1px solid" borderColor={borderColor}>
                    <Text fontSize="11px" fontWeight="700" color={textMuted} textTransform="uppercase" letterSpacing="0.8px" mb={2}>Completed Today</Text>
                    <Text fontSize="28px" fontWeight="800" color="blue.500" lineHeight="1">{stats.completed_today}</Text>
                    <Text fontSize="11px" color={textMuted} mt={1}>this session</Text>
                  </Box>
                </SimpleGrid>

                {/* Efficiency trend chart */}
                <SectionCard title="Production Efficiency Trend" subtitle="Yield % over last 30 days (days with completed batches)" action={<Tag colorScheme="green" size="sm" borderRadius="full"><TagLabel>Target: 95%</TagLabel></Tag>}>

                  {trendData.length === 0 ? (
                    <Flex justify="center" py={8} color={textMuted}>
                      <Text fontSize="sm">No completed batches in the last 30 days.</Text>
                    </Flex>
                  ) : (
                    <ResponsiveContainer width="100%" height={220}>
                      <AreaChart data={trendData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                        <defs>
                          <linearGradient id="yieldGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor="#75B841" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#75B841" stopOpacity={0}   />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#D1D5DB" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                        <ReTooltip content={<ChartTip />} />
                        <Area type="monotone" dataKey="yield" name="Yield %" stroke="#75B841"
                          fill="url(#yieldGrad)" strokeWidth={2} dot={{ r: 3, fill: "#75B841" }}
                          activeDot={{ r: 5 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </SectionCard>

                {/* Material consumption chart */}
                <SectionCard title="Material Consumption (Last 30 Days)" subtitle="Top materials consumed in production">

                  {consumptionData.length === 0 ? (
                    <Flex justify="center" py={8} color={textMuted}>
                      <Text fontSize="sm">No material consumption data yet.</Text>
                    </Flex>
                  ) : (
                    <ResponsiveContainer width="100%" height={Math.max(240, consumptionData.length * 38)}>
                      <BarChart data={consumptionData} layout="vertical"
                        margin={{ top: 5, right: 20, left: 80, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#D1D5DB" />
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} />
                        <ReTooltip content={<ChartTip />} />
                        <Bar dataKey="total" name="Qty Used" radius={[0, 4, 4, 0]}>
                          {consumptionData.map((_, i) => (
                            <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </SectionCard>

                {/* Top products table */}
                {stats.top_products?.length > 0 && (
                  <SectionCard title="Top Produced Products" noPadding>
                    <TableContainer>
                      <Table variant="simple" size="sm">
                        <Thead>
                          <Tr bg={subduedBg}>
                            <Th>Product</Th>
                            <Th isNumeric>Completed Batches</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {stats.top_products.map((p, i) => (
                            <Tr key={i} _hover={{ bg: hoverBg }}>
                              <Td fontWeight="600" fontSize="13px">{p.product__name}</Td>
                              <Td isNumeric fontSize="13px">{p.count}</Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  </SectionCard>
                )}
              </VStack>
            )}
          </TabPanel>

          {/* ── Tab 4: Batch History ─────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            {doneBatches.length === 0 ? (
              <Flex direction="column" align="center" justify="center" bg={cardBg}
                borderRadius="16px" border="2px dashed" borderColor={borderColor} py={14} gap={3}>
                <Icon as={FiList} fontSize="32px" color="gray.300" />
                <Text fontWeight="600" color="gray.400">No completed or cancelled batches yet</Text>
              </Flex>
            ) : (
              <SectionCard title="Batch History" action={<Badge colorScheme="gray" borderRadius="full" px={3}>{doneBatches.length} batches</Badge>} noPadding>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead>
                      <Tr bg={subduedBg}>
                        <Th>#</Th>
                        <Th>Product</Th>
                        <Th isNumeric>Planned</Th>
                        <Th isNumeric>Actual</Th>
                        <Th isNumeric>Yield %</Th>
                        <Th>Status</Th>
                        <Th>QC Result</Th>
                        <Th>Scheduled</Th>
                        <Th>Completed</Th>
                        <Th></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {doneBatches.slice(0, 50).map((batch) => {
                        const planned = Number(batch.planned_qty);
                        const actual  = batch.actual_qty != null ? Number(batch.actual_qty) : null;
                        const yld     = actual != null && planned > 0 ? Math.round((actual / planned) * 100) : null;
                        const yldClr  = yld == null ? "gray.400" : yld >= 95 ? "green.600" : yld >= 80 ? "orange.500" : "red.500";
                        const qc      = batch.quality_check;
                        return (
                          <Tr key={batch.id} opacity={batch.stage === "CANCELLED" ? 0.6 : 1} _hover={{ bg: hoverBg }}>
                            <Td><Text fontSize="12px" fontFamily="mono" color="gray.400">#{batch.id}</Text></Td>
                            <Td><Text fontSize="13px" fontWeight="600">{batch.product_name}</Text></Td>
                            <Td isNumeric fontSize="sm">{planned.toFixed(0)}</Td>
                            <Td isNumeric fontSize="sm" fontWeight="600">{actual != null ? actual.toFixed(0) : "—"}</Td>
                            <Td isNumeric>
                              {yld != null
                                ? <Text fontSize="sm" fontWeight="700" color={yldClr}>{yld}%</Text>
                                : <Text color="gray.400">—</Text>}
                            </Td>
                            <Td><StageBadge stage={batch.stage} /></Td>
                            <Td>
                              {qc
                                ? <Badge colorScheme={QC_RESULT_CONFIG[qc.result]?.scheme || "gray"}
                                    borderRadius="full" fontSize="10px" px={2}>
                                    {QC_RESULT_CONFIG[qc.result]?.label || qc.result}
                                  </Badge>
                                : <Text color="gray.400" fontSize="12px">—</Text>}
                            </Td>
                            <Td>
                              <Text fontSize="11px" color={textMuted}>
                                {batch.schedule_date
                                  ? new Date(batch.schedule_date + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })
                                  : "—"}
                              </Text>
                            </Td>
                            <Td>
                              <Text fontSize="11px" color={textMuted}>
                                {batch.completed_at
                                  ? new Date(batch.completed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                                  : "—"}
                              </Text>
                            </Td>
                            <Td>
                              <Tooltip label="Delete batch">
                                <IconButton icon={<FiTrash2 />} size="xs" variant="ghost"
                                  colorScheme="red"
                                  onClick={() => { setDeleteTarget(batch); deleteDlg.onOpen(); }}
                                  aria-label="Delete batch" />
                              </Tooltip>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </TableContainer>
              </SectionCard>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* ── Start Batch Modal ────────────────────────────────────────────────── */}
      {(() => {
        const qty = parseFloat(form.planned_qty) || 0;
        const hasStartShortage = selectedProduct?.recipe?.some(r => {
          const needed = parseFloat(r.quantity_per_unit) * qty;
          const inStock = stockMap[r.material] ?? 0;
          return inStock < needed;
        }) || false;

        return (
          <Modal isOpen={batchModal.isOpen} onClose={batchModal.onClose}
            size={selectedProduct ? "xl" : "md"} isCentered scrollBehavior="inside">
            <ModalOverlay backdropFilter="blur(4px)" />
            <ModalContent borderRadius="16px" overflow="hidden" maxH="90vh">
              <ModalHeader bg="linear-gradient(135deg,#001840,#204491)" color="white" fontSize="md" fontWeight="700" py={4}>
                <HStack spacing={2}><Icon as={GiFactory} /><Text>Start Production Batch</Text></HStack>
              </ModalHeader>
              <ModalCloseButton color="white" />
              <ModalBody py={5} overflowY="auto">
                <Flex gap={5} direction={{ base: "column", md: selectedProduct ? "row" : "column" }}>
                  {/* Form */}
                  <VStack spacing={4} flex="1" minW={0} onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
                      e.preventDefault();
                      if (!form.product || !form.planned_qty || hasStartShortage) return;
                      askConfirm("Start Production Batch", `Start a new production batch for ${form.planned_qty} units?`, createBatch, "Start Batch", "blue");
                    }
                  }}>
                    <Box w="full" p={4} bg={subduedBg} borderRadius="12px">
                      <Text fontSize="11px" fontWeight="700" color={textMuted} textTransform="uppercase" letterSpacing="1px" mb={3}>Production Pipeline</Text>
                      <StagePipeline stage="MIXING" />
                      <Text fontSize="11px" color={textMuted} mt={3} textAlign="center">Batch starts in Mixing stage</Text>
                    </Box>

                    <FormControl isRequired>
                      <FormLabel fontSize="sm" fontWeight="600">Product</FormLabel>
                      <Select value={form.product} onChange={(e) => setForm((f) => ({ ...f, product: e.target.value }))}
                        placeholder="Select product…" borderRadius="10px" fontSize="sm">
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.recipe.length} ingredient{p.recipe.length !== 1 ? "s" : ""})
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl isRequired>
                      <FormLabel fontSize="sm" fontWeight="600">Planned Quantity (units)</FormLabel>
                      <NumberInput value={form.planned_qty} onChange={(val) => setForm((f) => ({ ...f, planned_qty: val }))} min={1}>
                        <NumberInputField placeholder="e.g. 500" borderRadius="10px" fontSize="sm" />
                      </NumberInput>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="600">Schedule Date (optional)</FormLabel>
                      <Input type="date" value={form.schedule_date}
                        onChange={(e) => setForm((f) => ({ ...f, schedule_date: e.target.value }))}
                        borderRadius="10px" fontSize="sm" />
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="600">Notes</FormLabel>
                      <Textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                        rows={2} placeholder="Any batch-specific instructions…" borderRadius="10px" fontSize="sm" />
                    </FormControl>
                  </VStack>

                  {/* Requirements panel */}
                  {selectedProduct && (
                    <Box flex="1" minW={0}>
                      <Text fontSize="12px" fontWeight="700" color={textMuted} textTransform="uppercase" letterSpacing="0.8px" mb={3}>
                        Production Details
                      </Text>
                      <Box bg={subduedBg} borderRadius="12px" p={3} mb={3} border="1px solid" borderColor={borderColor}>
                        <Text fontSize="14px" fontWeight="800">{selectedProduct.name}</Text>
                        <Text fontSize="12px" color={textMuted} mt={1}>
                          {selectedProduct.recipe.length} ingredient{selectedProduct.recipe.length !== 1 ? "s" : ""}
                        </Text>
                      </Box>
                      <ProductionRequirements product={selectedProduct} plannedQty={form.planned_qty} stockMap={stockMap} />
                      {!form.planned_qty && (
                        <Box p={4} bg="blue.50" borderRadius="12px" mt={3} border="1px solid" borderColor="blue.100">
                          <Text fontSize="12px" color="blue.600">Enter a planned quantity to see material requirements.</Text>
                        </Box>
                      )}
                    </Box>
                  )}
                </Flex>
              </ModalBody>
              <ModalFooter gap={3} borderTop="1px solid" borderColor={borderColor}>
                <Button variant="ghost" onClick={batchModal.onClose} size="sm">Cancel</Button>
                <Button colorScheme="blue" isDisabled={!form.product || !form.planned_qty || hasStartShortage} leftIcon={<FiPlus />}
                  onClick={() => askConfirm("Start Production Batch", `Start a new production batch for ${form.planned_qty} units?`, createBatch, "Start Batch", "blue")}>
                  Start Batch
                </Button>
              </ModalFooter>
            </ModalContent>
          </Modal>
        );
      })()}

      {/* ── Complete Batch Modal ──────────────────────────────────────────────── */}
      {(() => {
        const completingProduct = completingBatch
          ? products.find(p => String(p.id) === String(completingBatch.product)) : null;
        const qty = parseFloat(actualQty) || 0;
        const deductions = (completingProduct?.recipe || []).map(r => {
          const needed   = parseFloat(r.quantity_per_unit) * qty;
          const inStock  = stockMap[r.material] ?? 0;
          const after    = inStock - needed;
          return { ...r, needed, inStock, after, ok: inStock >= needed };
        });
        const hasShortage = deductions.some(d => !d.ok);
        return (
          <Modal isOpen={completeModal.isOpen} onClose={completeModal.onClose}
            size={deductions.length > 0 ? "md" : "sm"} isCentered scrollBehavior="inside">
            <ModalOverlay backdropFilter="blur(4px)" />
            <ModalContent borderRadius="16px" overflow="hidden" maxH="90vh">
              <ModalHeader bg="linear-gradient(135deg,#75B841,#75B841)" color="white" fontSize="md" fontWeight="700" py={4}>
                <HStack spacing={2}><Icon as={FiCheckCircle} /><Text>Complete Batch #{completingBatch?.id}</Text></HStack>
              </ModalHeader>
              <ModalCloseButton color="white" />
              <ModalBody py={5} overflowY="auto">
                <VStack spacing={4} onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
                    e.preventDefault();
                    if (!qty || isNaN(qty) || qty <= 0 || hasShortage) return;
                    askConfirm("Complete Batch", `Mark batch #${completingBatch?.id} as complete with ${qty} units?`, completeBatch, "Complete Batch", "green");
                  }
                }}>
                  <Box w="full" p={4} bg={subduedBg} borderRadius="12px">
                    <Flex justify="space-between" fontSize="sm">
                      <Text color={textMuted}>Product</Text>
                      <Text fontWeight="700">{completingBatch?.product_name}</Text>
                    </Flex>
                    <Flex justify="space-between" fontSize="sm" mt={2}>
                      <Text color={textMuted}>Planned Qty</Text>
                      <Text fontWeight="600">{completingBatch?.planned_qty} units</Text>
                    </Flex>
                  </Box>
                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="600">Actual Quantity Produced</FormLabel>
                    <NumberInput value={actualQty} onChange={setActualQty} min={0.001}>
                      <NumberInputField borderRadius="10px" fontSize="sm" />
                    </NumberInput>
                  </FormControl>
                  {deductions.length > 0 && qty > 0 && (
                    <Box w="full" border="1px solid" borderColor={hasShortage ? "red.200" : "green.200"}
                      borderRadius="12px" overflow="hidden">
                      <Flex px={3} py={2} bg={hasShortage ? "red.50" : "green.50"}
                        borderBottom="1px solid" borderColor={hasShortage ? "red.100" : "green.100"}
                        align="center" justify="space-between">
                        <HStack spacing={2}>
                          <Icon as={GiHerbsBundle} color={hasShortage ? "red.600" : "green.600"} fontSize="14px" />
                          <Text fontSize="12px" fontWeight="700" color={hasShortage ? "red.700" : "green.700"}>
                            Raw Material Deductions
                          </Text>
                        </HStack>
                        {hasShortage && (
                          <Badge colorScheme="red" borderRadius="full" fontSize="9px">Insufficient Stock</Badge>
                        )}
                      </Flex>
                      {deductions.map((d, i) => (
                        <Box key={d.id} px={3} py={2}
                          bg={!d.ok ? "red.50" : "white"}
                          borderBottom={i < deductions.length - 1 ? "1px solid" : "none"}
                          borderColor="gray.100">
                          <Flex justify="space-between" align="center">
                            <Text fontSize="12px" fontWeight="700" color="#1E293B">{d.material_name}</Text>
                            <Badge colorScheme={!d.ok ? "red" : "green"} borderRadius="full" fontSize="9px">
                              {!d.ok ? "SHORTAGE" : "OK"}
                            </Badge>
                          </Flex>
                          <Flex justify="space-between" mt={1} fontSize="11px" color={textMuted}>
                            <Text>Needed: <Text as="span" fontWeight="700" color="#1E293B">{d.needed.toFixed(3)} {d.material_unit}</Text></Text>
                            <Text>In stock: <Text as="span" fontWeight="700"
                              color={!d.ok ? "red.600" : "green.600"}>{d.inStock.toFixed(3)}</Text></Text>
                          </Flex>
                          {d.ok && (
                            <Text fontSize="11px" color="gray.400" mt={0.5}>
                              After: {d.after.toFixed(3)} {d.material_unit}
                            </Text>
                          )}
                        </Box>
                      ))}
                    </Box>
                  )}
                  {deductions.length === 0 && qty > 0 && (
                    <Alert status="warning" borderRadius="10px" fontSize="sm">
                      <AlertIcon />
                      <AlertDescription>No recipe defined for this product. No materials will be deducted.</AlertDescription>
                    </Alert>
                  )}
                  {qty === 0 && (
                    <Alert status="warning" borderRadius="10px" fontSize="sm">
                      <AlertIcon />
                      <AlertDescription>
                        Raw materials will be <strong>permanently deducted</strong> based on the recipe.
                      </AlertDescription>
                    </Alert>
                  )}
                </VStack>
              </ModalBody>
              <ModalFooter gap={3} borderTop="1px solid" borderColor={borderColor}>
                <Button variant="ghost" onClick={completeModal.onClose} size="sm">Cancel</Button>
                <Button colorScheme="green" leftIcon={<FiCheck />} isDisabled={hasShortage && qty > 0}
                  onClick={() => askConfirm(
                    "Complete Batch",
                    `Mark Batch #${completingBatch?.id} complete with ${actualQty} units? Raw materials will be deducted from inventory.`,
                    completeBatch, "Confirm & Complete", "green"
                  )}>
                  Confirm &amp; Complete
                </Button>
              </ModalFooter>
            </ModalContent>
          </Modal>
        );
      })()}

      {/* ── Quality Check Modal ───────────────────────────────────────────────── */}
      <Modal isOpen={qcModal.isOpen} onClose={qcModal.onClose} size="md" isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" overflow="hidden" maxH="90vh">
          <ModalHeader bg="linear-gradient(135deg,#E65100,#FF6D00)" color="white" fontSize="md" fontWeight="700" py={4}>
            <HStack spacing={2}><Icon as={FiShield} /><Text>Quality Inspection — Batch #{qcBatch?.id}</Text></HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={5} overflowY="auto">
            <VStack spacing={5}>
              {/* Product info */}
              <Box w="full" bg={subduedBg} borderRadius="12px" p={4} border="1px solid" borderColor={borderColor}>
                <Text fontWeight="700">{qcBatch?.product_name}</Text>
                <Text fontSize="12px" color={textMuted}>Planned: {qcBatch?.planned_qty} units · Batch #{qcBatch?.id}</Text>
              </Box>

              {/* Result */}
              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Inspection Result</FormLabel>
                <Select value={qcForm.result} onChange={(e) => setQcForm((f) => ({ ...f, result: e.target.value }))}
                  borderRadius="10px" fontSize="sm">
                  <option value="PENDING">Pending Review</option>
                  <option value="PASS">Passed</option>
                  <option value="FAIL">Failed — Rework Needed</option>
                  <option value="REJECTED">Rejected — Dispose</option>
                </Select>
              </FormControl>

              {/* Grading */}
              <Box w="full">
                <Text fontSize="sm" fontWeight="600" mb={3}>Quality Grades</Text>
                <SimpleGrid columns={3} spacing={3}>
                  {[
                    { key: "color_grade", label: "Color" },
                    { key: "aroma_grade", label: "Aroma" },
                    { key: "texture_grade", label: "Texture" },
                  ].map((g) => (
                    <FormControl key={g.key}>
                      <FormLabel fontSize="12px" fontWeight="600" color={textMuted}>{g.label}</FormLabel>
                      <Select value={qcForm[g.key]}
                        onChange={(e) => setQcForm((f) => ({ ...f, [g.key]: e.target.value }))}
                        borderRadius="10px" fontSize="sm">
                        <option value="">—</option>
                        {GRADES.map((gr) => <option key={gr} value={gr}>{gr}</option>)}
                      </Select>
                    </FormControl>
                  ))}
                </SimpleGrid>
              </Box>

              {/* Measurements */}
              <SimpleGrid columns={2} spacing={3} w="full">
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600">Moisture %</FormLabel>
                  <NumberInput value={qcForm.moisture_pct} min={0} max={100}
                    onChange={(val) => setQcForm((f) => ({ ...f, moisture_pct: val }))}>
                    <NumberInputField borderRadius="10px" fontSize="sm" placeholder="0–100" />
                  </NumberInput>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600">Foreign Matter</FormLabel>
                  <Flex align="center" h="40px">
                    <Checkbox isChecked={qcForm.foreign_matter}
                      onChange={(e) => setQcForm((f) => ({ ...f, foreign_matter: e.target.checked }))}
                      colorScheme="red">
                      <Text fontSize="sm">Detected</Text>
                    </Checkbox>
                  </Flex>
                </FormControl>
              </SimpleGrid>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Inspector Notes</FormLabel>
                <Textarea value={qcForm.notes} onChange={(e) => setQcForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={3} placeholder="Observations, concerns, recommendations…"
                  borderRadius="10px" fontSize="sm" />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor={borderColor}>
            <Button variant="ghost" onClick={qcModal.onClose} size="sm">Cancel</Button>
            <Button colorScheme="orange" leftIcon={<FiCheck />}
              onClick={() => askConfirm("Save QC Record", `Save quality inspection record for Batch #${qcBatch?.id} with result "${qcForm.result}"?`, submitQC, "Save QC Record", "orange")}>
              Save QC Record
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Delete Batch Confirmation ──────────────────────────────────────── */}
      <AlertDialog isOpen={deleteDlg.isOpen} onClose={deleteDlg.onClose}
        leastDestructiveRef={cancelRef} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="16px">
            <AlertDialogHeader fontSize="md" fontWeight="700">Delete Batch</AlertDialogHeader>
            <AlertDialogBody fontSize="sm">
              Permanently delete <strong>Batch #{deleteTarget?.id}</strong> —{" "}
              <strong>{deleteTarget?.product_name}</strong>? This cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={cancelRef} onClick={deleteDlg.onClose} size="sm">Keep Batch</Button>
              <Button colorScheme="red" onClick={confirmDeleteBatch} isLoading={saving} size="sm">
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
        isLoading={saving}
      />
    </VStack>
  );
}
