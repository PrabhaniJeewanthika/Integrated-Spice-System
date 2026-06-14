import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  IconButton, HStack, VStack, Text, Badge, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton, FormControl, FormLabel,
  Input, Textarea, Select, NumberInput, NumberInputField, useDisclosure,
  useToast, Spinner, Flex, Divider, Progress, Tooltip, SimpleGrid,
  useColorModeValue, Center, Alert, AlertIcon, AlertDescription, AlertTitle,
  InputGroup, InputLeftElement, Tag, TagLabel, Tabs, TabList, Tab, TabPanels,
  TabPanel, AlertDialog, AlertDialogOverlay, AlertDialogContent,
  AlertDialogHeader, AlertDialogBody, AlertDialogFooter,
  Slider, SliderTrack, SliderFilledTrack, SliderThumb,
  Drawer, DrawerOverlay, DrawerContent, DrawerHeader, DrawerBody,
  DrawerCloseButton,
} from "@chakra-ui/react";
import {
  FiPlus, FiEdit2, FiDollarSign, FiMessageSquare, FiTrash2,
  FiSearch, FiSend, FiUsers, FiAward, FiCheckCircle, FiPhone,
  FiBarChart2, FiAlertCircle, FiToggleLeft, FiToggleRight, FiEye,
  FiTrendingUp, FiPackage, FiClock, FiCalendar, FiFilter, FiDownload,
} from "react-icons/fi";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip,
  CartesianGrid, Cell,
} from "recharts";
import { suppliersApi } from "../../api/suppliers";
import { rawMaterialsApi } from "../../api/rawMaterials";

// ── Constants ─────────────────────────────────────────────────────────────────
const AVAIL_OPTIONS = [
  { value: "IN_STOCK",     label: "In Stock"     },
  { value: "LIMITED",      label: "Limited"      },
  { value: "OUT_OF_STOCK", label: "Out of Stock" },
];
const AVAIL_COLORS  = { IN_STOCK: "green", LIMITED: "orange", OUT_OF_STOCK: "red" };
const PO_STATUS_COLORS = {
  DRAFT: "gray", SENT: "blue", CONFIRMED: "purple",
  RECEIVED: "green", CANCELLED: "red",
};
const CHART_COLORS = ["#3B82F6", "#22C55E", "#F97316", "#8B5CF6", "#EF4444", "#06B6D4", "#F59E0B"];

const AVATAR_PALETTE = [
  "#E74C3C","#3498DB","#2ECC71","#F39C12","#9B59B6","#1ABC9C","#E67E22","#2980B9",
];
function avatarColor(name) {
  return AVATAR_PALETTE[(name || "?").charCodeAt(0) % AVATAR_PALETTE.length];
}

const EMPTY_FORM  = { name: "", phone: "", email: "", address: "", reliability_score: "8.0", notes: "" };
const EMPTY_PRICE = { material: "", unit_price: "", availability: "IN_STOCK", lead_time_days: "3" };
const DEFAULT_WEIGHTS = { price: 35, availability: 25, reliability: 25, lead_time: 15 };

function formatLKR(val) {
  if (!val && val !== 0) return "—";
  if (val >= 1_000_000) return `LKR ${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `LKR ${(val / 1_000).toFixed(0)}K`;
  return `LKR ${Math.round(val).toLocaleString()}`;
}
function formatDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-LK", { day: "numeric", month: "short", year: "numeric" });
}

// ── Sub-components ────────────────────────────────────────────────────────────
function SupAvatar({ name, size = "44px" }) {
  return (
    <Center w={size} h={size} borderRadius="10px" bg={avatarColor(name)}
      color="white" fontWeight="bold" fontSize="lg" flexShrink={0}>
      {(name || "?")[0].toUpperCase()}
    </Center>
  );
}

function ReliabilityBar({ score }) {
  const val   = Number(score);
  const color = val >= 8 ? "green" : val >= 5 ? "orange" : "red";
  return (
    <HStack spacing={2} minW="120px">
      <Progress value={val * 10} colorScheme={color} size="sm" flex={1} borderRadius="full" />
      <Text fontSize="xs" fontWeight="bold" color={`${color}.600`}>{val}/10</Text>
    </HStack>
  );
}

function SummaryCard({ label, value, icon: Icon, accent, sub, onClick }) {
  const bg     = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("gray.100", "gray.700");
  return (
    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm"
      cursor={onClick ? "pointer" : "default"} onClick={onClick}
      transition="all .2s" _hover={onClick ? { boxShadow: "md", borderColor: accent } : {}}>
      <Flex justify="space-between" align="flex-start">
        <Box>
          <Text fontSize="xs" fontWeight="semibold" color="gray.500" textTransform="uppercase" letterSpacing="wide">{label}</Text>
          <Text fontSize="2xl" fontWeight="bold" mt={1} color={accent}>{value}</Text>
          {sub && <Text fontSize="xs" color="gray.400" mt={0.5}>{sub}</Text>}
        </Box>
        <Center w="40px" h="40px" borderRadius="lg" bg={`${accent}18`}>
          <Box as={Icon} size="20px" color={accent} />
        </Center>
      </Flex>
    </Box>
  );
}

function WeightSlider({ label, value, onChange, color }) {
  const textColor = useColorModeValue("gray.700", "gray.200");
  return (
    <Box>
      <Flex justify="space-between" mb={2}>
        <Text fontSize="sm" fontWeight="600" color={textColor}>{label}</Text>
        <Badge colorScheme={color} borderRadius="full" px={2}>{value}%</Badge>
      </Flex>
      <Slider value={value} min={0} max={60} step={5} onChange={onChange} colorScheme={color}>
        <SliderTrack><SliderFilledTrack /></SliderTrack>
        <SliderThumb boxSize={4} />
      </Slider>
    </Box>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function SuppliersPage() {
  // Core data
  const [suppliers,   setSuppliers]   = useState([]);
  const [materials,   setMaterials]   = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [saving,      setSaving]      = useState(false);

  // Supplier CRUD
  const [editing,     setEditing]     = useState(null);
  const [form,        setForm]        = useState(EMPTY_FORM);
  const [toDelete,    setToDelete]    = useState(null);

  // Prices
  const [priceTarget, setPriceTarget] = useState(null);
  const [prices,      setPrices]      = useState([]);
  const [newPrice,    setNewPrice]    = useState(EMPTY_PRICE);

  // Supplier detail drawer
  const [detailSup,   setDetailSup]   = useState(null);
  const [detailPerf,  setDetailPerf]  = useState(null);
  const [detailPOs,   setDetailPOs]   = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Ranking
  const [rankMaterial, setRankMaterial] = useState("");
  const [rankResult,   setRankResult]   = useState(null);
  const [loadingRank,  setLoadingRank]  = useState(false);
  const [weights,      setWeights]      = useState({ ...DEFAULT_WEIGHTS });

  // Performance overview
  const [perfData,     setPerfData]     = useState([]);
  const [loadingPerf,  setLoadingPerf]  = useState(false);

  // History tab
  const [allPOs,        setAllPOs]       = useState([]);
  const [loadingHist,   setLoadingHist]  = useState(false);
  const [histFilter,    setHistFilter]   = useState({ supplier: "", status: "" });

  // SMS
  const [smsLogs,   setSmsLogs]   = useState([]);
  const [smsSup,    setSmsSup]    = useState(null);
  const [smsQty,    setSmsQty]    = useState("50");
  const [smsPhone,  setSmsPhone]  = useState("");
  const [smsSending,setSmsSending]= useState(false);
  const [smsError,  setSmsError]  = useState(null);
  const [smsSent,   setSmsSent]   = useState(null);

  // UI
  const [search,     setSearch]     = useState("");
  const [filterActive, setFilterActive] = useState("all");
  const [tabIndex,   setTabIndex]   = useState(0);

  // Disclosures
  const supModal   = useDisclosure();
  const priceModal = useDisclosure();
  const smsLogMod  = useDisclosure();
  const smsModal   = useDisclosure();
  const deleteDisc = useDisclosure();
  const detailDisc = useDisclosure();
  const cancelRef  = useRef();
  const toast      = useToast();

  // Colors
  const tableBg   = useColorModeValue("white", "#1E293B");
  const theadBg   = useColorModeValue("#F8FAFC", "#0F172A");
  const border    = useColorModeValue("gray.100", "gray.700");
  const rowHover  = useColorModeValue("gray.50", "#1a2744");
  const muted     = useColorModeValue("gray.500", "gray.400");
  const thColor   = useColorModeValue("gray.500", "gray.400");
  const nameColor = useColorModeValue("gray.800", "gray.100");
  const panelBg   = useColorModeValue("gray.50", "#0F172A");
  const cardBg    = useColorModeValue("white", "#1E293B");
  const axisColor     = useColorModeValue("#94A3B8", "#475569");
  const gridColor     = useColorModeValue("#E2E8F0", "#1E293B");
  const tooltipBg     = useColorModeValue("#ffffff", "#1e293b");
  const tooltipBorder = useColorModeValue("#e2e8f0", "#334155");
  const topCardBg     = useColorModeValue("blue.50", "#1a2744");

  // ── Load ──────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const [sRes, mRes] = await Promise.all([suppliersApi.list(), rawMaterialsApi.list()]);
      setSuppliers(sRes.data);
      setMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // Load performance overview when Performance tab opens
  useEffect(() => {
    if (tabIndex === 2 && perfData.length === 0) {
      setLoadingPerf(true);
      suppliersApi.performanceOverview()
        .then(({ data }) => setPerfData(data))
        .catch(() => toast({ title: "Failed to load performance data", status: "error", duration: 3000 }))
        .finally(() => setLoadingPerf(false));
    }
  }, [tabIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load all purchase orders when History tab opens
  useEffect(() => {
    if (tabIndex === 3 && allPOs.length === 0) {
      setLoadingHist(true);
      import("../../api/purchases").then(({ purchasesApi }) =>
        purchasesApi.list()
          .then(({ data }) => setAllPOs(data))
          .catch(() => toast({ title: "Failed to load history", status: "error", duration: 3000 }))
          .finally(() => setLoadingHist(false))
      );
    }
  }, [tabIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived ───────────────────────────────────────────────────────────────
  const activeCount = suppliers.filter(s => s.is_active).length;
  const avgReliability = suppliers.length
    ? (suppliers.reduce((a, s) => a + Number(s.reliability_score), 0) / suppliers.length).toFixed(1)
    : "—";

  const filteredSups = suppliers.filter(s => {
    const matchSearch = (
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.phone.includes(search) ||
      (s.email || "").toLowerCase().includes(search.toLowerCase())
    );
    const matchStatus = filterActive === "all"
      ? true
      : filterActive === "active" ? s.is_active : !s.is_active;
    return matchSearch && matchStatus;
  });

  const filteredPOs = allPOs.filter(po => {
    const matchSup    = !histFilter.supplier || po.supplier?.toString() === histFilter.supplier;
    const matchStatus = !histFilter.status   || po.status === histFilter.status;
    return matchSup && matchStatus;
  });

  // ── Supplier CRUD ─────────────────────────────────────────────────────────
  function openAdd() { setEditing(null); setForm(EMPTY_FORM); supModal.onOpen(); }
  function openEdit(s) {
    setEditing(s);
    setForm({ name: s.name, phone: s.phone, email: s.email, address: s.address,
              reliability_score: String(s.reliability_score), notes: s.notes });
    supModal.onOpen();
  }
  async function saveSupplier() {
    if (!form.name.trim() || !form.phone.trim()) {
      toast({ title: "Name and phone are required", status: "warning", duration: 2000 });
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const { data } = await suppliersApi.update(editing.id, form);
        setSuppliers(prev => prev.map(s => s.id === editing.id ? data : s));
        toast({ title: "Supplier updated", status: "success", duration: 2000 });
      } else {
        const { data } = await suppliersApi.create(form);
        setSuppliers(prev => [...prev, data]);
        toast({ title: "Supplier created", status: "success", duration: 2000 });
      }
      supModal.onClose();
    } catch (err) {
      toast({ title: err?.response?.data?.name?.[0] || "Save failed", status: "error", duration: 3000 });
    } finally { setSaving(false); }
  }

  function confirmDelete(s) { setToDelete(s); deleteDisc.onOpen(); }
  async function doDelete() {
    if (!toDelete) return;
    setSaving(true);
    try {
      await suppliersApi.remove(toDelete.id);
      setSuppliers(prev => prev.filter(s => s.id !== toDelete.id));
      toast({ title: `"${toDelete.name}" deleted`, status: "success", duration: 2000 });
    } catch {
      toast({ title: "Delete failed — supplier may have linked orders", status: "error", duration: 4000 });
    } finally { setSaving(false); deleteDisc.onClose(); setToDelete(null); }
  }

  async function toggleActive(s) {
    try {
      const { data } = await suppliersApi.toggleActive(s.id);
      setSuppliers(prev => prev.map(x => x.id === s.id ? data : x));
      toast({ title: `${data.name} ${data.is_active ? "activated" : "deactivated"}`, status: "info", duration: 2000 });
    } catch {
      toast({ title: "Update failed", status: "error", duration: 3000 });
    }
  }

  // ── Prices ────────────────────────────────────────────────────────────────
  async function openPrices(sup) {
    setPriceTarget(sup); setNewPrice(EMPTY_PRICE); priceModal.onOpen();
    const { data } = await suppliersApi.getPrices(sup.id);
    setPrices(data);
  }
  async function addPrice() {
    setSaving(true);
    try {
      await suppliersApi.addPrice(priceTarget.id, newPrice);
      const { data } = await suppliersApi.getPrices(priceTarget.id);
      setPrices(data); setNewPrice(EMPTY_PRICE);
      toast({ title: "Price added", status: "success", duration: 2000 });
      load();
    } catch (err) {
      toast({ title: err?.response?.data?.non_field_errors?.[0] || "Failed", status: "error", duration: 3000 });
    } finally { setSaving(false); }
  }
  async function deletePrice(priceId) {
    await suppliersApi.deletePrice(priceTarget.id, priceId);
    const { data } = await suppliersApi.getPrices(priceTarget.id);
    setPrices(data); load();
  }

  // ── Supplier detail drawer ────────────────────────────────────────────────
  async function openDetail(s) {
    setDetailSup(s);
    setDetailPerf(null);
    setDetailPOs([]);
    detailDisc.onOpen();
    setLoadingDetail(true);
    try {
      const [perfRes, poRes] = await Promise.all([
        suppliersApi.performance(s.id),
        suppliersApi.purchaseHistory(s.id),
      ]);
      setDetailPerf(perfRes.data);
      setDetailPOs(poRes.data);
    } catch {
      toast({ title: "Failed to load supplier details", status: "error", duration: 3000 });
    } finally { setLoadingDetail(false); }
  }

  // ── Ranking ───────────────────────────────────────────────────────────────
  async function runRanking() {
    if (!rankMaterial) return;
    setLoadingRank(true); setRankResult(null);
    try {
      const w = {
        weight_price: weights.price / 100,
        weight_availability: weights.availability / 100,
        weight_reliability: weights.reliability / 100,
        weight_lead_time: weights.lead_time / 100,
      };
      const { data } = await suppliersApi.ranking(rankMaterial, w);
      setRankResult(data);
    } catch {
      toast({ title: "Ranking failed", status: "error", duration: 3000 });
    } finally { setLoadingRank(false); }
  }

  function downloadRankingCSV() {
    if (!rankResult) return;
    const header = "Rank,Supplier,Price/unit,Availability,Lead Time (days),Reliability,Score";
    const rows = rankResult.ranked_suppliers.map((s, i) =>
      `${i + 1},"${s.supplier_name}",${s.unit_price},${s.availability},${s.lead_time_days},${s.reliability_score},${s.score}`
    );
    const csv = [header, ...rows].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `supplier-ranking-${rankResult.material.name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── SMS ───────────────────────────────────────────────────────────────────
  function openSmsSup(sup) {
    setSmsSup(sup); setSmsQty("50"); setSmsPhone(sup.supplier_phone || "");
    setSmsError(null); setSmsSent(null); smsModal.onOpen();
  }
  async function sendRankingSms() {
    if (!smsPhone.trim()) { setSmsError("Enter a phone number."); return; }
    setSmsSending(true); setSmsError(null);
    try {
      const { data } = await suppliersApi.sendSms(smsSup.supplier_id, {
        material_id: rankResult.material.id,
        required_qty: parseFloat(smsQty),
        phone_override: smsPhone.trim(),
      });
      setSmsSent({ supplier: data.supplier_name || smsSup.supplier_name, phone: data.phone, message: data.message });
    } catch (err) {
      setSmsError(err?.response?.data?.detail || err?.response?.data?.error || "Unexpected error.");
    } finally { setSmsSending(false); }
  }
  async function openSmsLogs() {
    const { data } = await suppliersApi.smsLogs();
    setSmsLogs(data); smsLogMod.onOpen();
  }

  if (loading) return (
    <Flex justify="center" align="center" minH="300px">
      <Spinner size="xl" color="blue.500" thickness="3px" />
    </Flex>
  );

  // Weight total for validation display
  const weightTotal = weights.price + weights.availability + weights.reliability + weights.lead_time;

  return (
    <VStack align="stretch" spacing={0}>
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <Flex justify="space-between" align="flex-end" wrap="wrap" gap={3} mb={6}>
        <Box>
          <Text fontSize="2xl" fontWeight="800" color={nameColor}>Suppliers</Text>
          <Text color={muted} fontSize="sm" mt={0.5}>
            {activeCount} active · {suppliers.length} total
          </Text>
        </Box>
        <HStack spacing={2}>
          <Button variant="outline" colorScheme="gray" leftIcon={<FiMessageSquare />}
            size="sm" onClick={openSmsLogs}>SMS History</Button>
          <Button colorScheme="blue" leftIcon={<FiPlus />} size="sm" onClick={openAdd}>
            Add Supplier
          </Button>
        </HStack>
      </Flex>

      {/* ── Summary cards ─────────────────────────────────────────────── */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
        <SummaryCard label="Total Suppliers"  value={suppliers.length}  icon={FiUsers}       accent="#3B82F6" sub="registered" />
        <SummaryCard label="Active"           value={activeCount}       icon={FiCheckCircle} accent="#22C55E" sub="supplying now" />
        <SummaryCard label="Avg Reliability"  value={`${avgReliability}/10`} icon={FiAward} accent="#F97316" sub="across all suppliers" />
        <SummaryCard label="Materials Listed" value={materials.length}  icon={FiPackage}     accent="#8B5CF6" sub="raw materials" />
      </SimpleGrid>

      {/* ── Tabs ──────────────────────────────────────────────────────── */}
      <Tabs index={tabIndex} onChange={setTabIndex} colorScheme="blue" variant="line">
        <TabList borderBottomColor={border} mb={5}>
          {[
            { label: "Suppliers", icon: FiUsers,     count: suppliers.length },
            { label: "Ranking",   icon: FiBarChart2, count: null },
            { label: "Performance", icon: FiTrendingUp, count: null },
            { label: "History",   icon: FiCalendar,  count: null },
          ].map((t, i) => (
            <Tab key={t.label} fontSize="sm" fontWeight="600">
              <HStack spacing={2}>
                <Box as={t.icon} />
                <Text>{t.label}</Text>
                {t.count !== null && (
                  <Tag size="sm" borderRadius="full" colorScheme={tabIndex === i ? "blue" : "gray"} variant="subtle">
                    <TagLabel>{t.count}</TagLabel>
                  </Tag>
                )}
              </HStack>
            </Tab>
          ))}
        </TabList>

        <TabPanels>
          {/* ══ SUPPLIERS TAB ════════════════════════════════════════════ */}
          <TabPanel p={0}>
            <Flex gap={3} wrap="wrap" align="center" mb={4}>
              <InputGroup maxW="300px" flex={1}>
                <InputLeftElement pointerEvents="none">
                  <Box as={FiSearch} color="gray.400" />
                </InputLeftElement>
                <Input placeholder="Search name, phone, email…" value={search}
                  onChange={e => setSearch(e.target.value)} borderRadius="xl" bg={tableBg} size="sm" />
              </InputGroup>
              <HStack spacing={1}>
                {[
                  { id: "all",      label: "All",      count: suppliers.length },
                  { id: "active",   label: "Active",   count: activeCount },
                  { id: "inactive", label: "Inactive", count: suppliers.length - activeCount },
                ].map(tab => (
                  <Button key={tab.id} size="sm" borderRadius="lg"
                    variant={filterActive === tab.id ? "solid" : "ghost"}
                    colorScheme={filterActive === tab.id ? "blue" : "gray"}
                    onClick={() => setFilterActive(tab.id)}
                    rightIcon={
                      <Tag size="sm" borderRadius="full"
                        colorScheme={filterActive === tab.id ? "whiteAlpha" : "gray"} variant="subtle">
                        <TagLabel>{tab.count}</TagLabel>
                      </Tag>
                    }>
                    {tab.label}
                  </Button>
                ))}
              </HStack>
            </Flex>

            <Box bg={tableBg} borderRadius="xl" borderWidth="1px" borderColor={border}
              boxShadow="sm" overflow="hidden">
              <TableContainer>
                <Table variant="simple" size="md">
                  <Thead bg={theadBg}>
                    <Tr>
                      <Th color={thColor} fontSize="xs" w="60px" pl={5}></Th>
                      <Th color={thColor} fontSize="xs">Supplier</Th>
                      <Th color={thColor} fontSize="xs">Contact</Th>
                      <Th color={thColor} fontSize="xs">Reliability</Th>
                      <Th color={thColor} fontSize="xs">Materials</Th>
                      <Th color={thColor} fontSize="xs">Status</Th>
                      <Th color={thColor} fontSize="xs" textAlign="right" pr={5}>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filteredSups.map(s => (
                      <Tr key={s.id} _hover={{ bg: rowHover }} transition="background 0.15s"
                        opacity={s.is_active ? 1 : 0.6}>
                        <Td pl={5} pr={2} py={3}>
                          <SupAvatar name={s.name} />
                        </Td>
                        <Td py={3}>
                          <Text fontWeight="600" color={nameColor} fontSize="sm">{s.name}</Text>
                          {s.address && (
                            <Text fontSize="xs" color={muted} noOfLines={1} maxW="200px">{s.address}</Text>
                          )}
                        </Td>
                        <Td py={3}>
                          <VStack align="start" spacing={0.5}>
                            <HStack spacing={1}>
                              <Box as={FiPhone} size="12px" color={muted} />
                              <Text fontSize="sm" color={muted} fontFamily="mono">{s.phone}</Text>
                            </HStack>
                            {s.email && (
                              <Text fontSize="xs" color={muted}>{s.email}</Text>
                            )}
                          </VStack>
                        </Td>
                        <Td py={3}><ReliabilityBar score={s.reliability_score} /></Td>
                        <Td py={3}>
                          <Tag colorScheme="blue" borderRadius="full" size="sm">
                            <TagLabel>{s.material_count} materials</TagLabel>
                          </Tag>
                        </Td>
                        <Td py={3}>
                          <Badge colorScheme={s.is_active ? "green" : "gray"} variant="subtle"
                            borderRadius="md" px={2}>
                            {s.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </Td>
                        <Td py={3} pr={5}>
                          <HStack spacing={1} justify="flex-end">
                            <Tooltip label="View Details" hasArrow>
                              <IconButton icon={<FiEye />} size="sm" variant="ghost"
                                colorScheme="blue" borderRadius="lg" onClick={() => openDetail(s)} />
                            </Tooltip>
                            <Tooltip label="Manage Prices" hasArrow>
                              <IconButton icon={<FiDollarSign />} size="sm" colorScheme="green"
                                variant="ghost" borderRadius="lg" onClick={() => openPrices(s)} />
                            </Tooltip>
                            <Tooltip label={s.is_active ? "Deactivate" : "Activate"} hasArrow>
                              <IconButton
                                icon={s.is_active ? <FiToggleRight /> : <FiToggleLeft />}
                                size="sm" colorScheme={s.is_active ? "orange" : "green"}
                                variant="ghost" borderRadius="lg"
                                onClick={() => toggleActive(s)} />
                            </Tooltip>
                            <Tooltip label="Edit" hasArrow>
                              <IconButton icon={<FiEdit2 />} size="sm" variant="ghost"
                                borderRadius="lg" onClick={() => openEdit(s)} />
                            </Tooltip>
                            <Tooltip label="Delete" hasArrow>
                              <IconButton icon={<FiTrash2 />} size="sm" colorScheme="red"
                                variant="ghost" borderRadius="lg" onClick={() => confirmDelete(s)} />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                    {filteredSups.length === 0 && (
                      <Tr>
                        <Td colSpan={7} py={14} textAlign="center" color={muted}>
                          {search ? "No suppliers match your search." : 'No suppliers yet. Click "Add Supplier" to get started.'}
                        </Td>
                      </Tr>
                    )}
                  </Tbody>
                </Table>
              </TableContainer>
            </Box>
          </TabPanel>

          {/* ══ RANKING DASHBOARD TAB ════════════════════════════════════ */}
          <TabPanel p={0}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6} mb={6}>
              {/* Material selector + controls */}
              <Box bg={cardBg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
                <Text fontWeight="700" fontSize="sm" color={nameColor} mb={4}>Select Material to Rank</Text>
                <Select placeholder="Select raw material…" value={rankMaterial}
                  onChange={e => { setRankMaterial(e.target.value); setRankResult(null); }}
                  borderRadius="xl" bg={panelBg} mb={4}>
                  {materials.map(m => (
                    <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                  ))}
                </Select>
                <HStack>
                  <Button flex={1} colorScheme="blue" leftIcon={<FiBarChart2 />} borderRadius="lg"
                    isLoading={loadingRank} isDisabled={!rankMaterial} onClick={runRanking}>
                    Rank Suppliers
                  </Button>
                  {rankResult && (
                    <Button variant="outline" colorScheme="gray" leftIcon={<FiDownload />}
                      borderRadius="lg" onClick={downloadRankingCSV}>
                      Export CSV
                    </Button>
                  )}
                </HStack>
              </Box>

              {/* Weight sliders */}
              <Box bg={cardBg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
                <Flex justify="space-between" align="center" mb={4}>
                  <Text fontWeight="700" fontSize="sm" color={nameColor}>Custom Ranking Weights</Text>
                  <Badge colorScheme={weightTotal === 100 ? "green" : "red"} borderRadius="full" px={2}>
                    Total: {weightTotal}%
                  </Badge>
                </Flex>
                <VStack spacing={4}>
                  <WeightSlider label="Price" value={weights.price} color="green"
                    onChange={v => setWeights(w => ({ ...w, price: v }))} />
                  <WeightSlider label="Availability" value={weights.availability} color="blue"
                    onChange={v => setWeights(w => ({ ...w, availability: v }))} />
                  <WeightSlider label="Reliability" value={weights.reliability} color="orange"
                    onChange={v => setWeights(w => ({ ...w, reliability: v }))} />
                  <WeightSlider label="Lead Time" value={weights.lead_time} color="purple"
                    onChange={v => setWeights(w => ({ ...w, lead_time: v }))} />
                </VStack>
                {weightTotal !== 100 && (
                  <Alert status="warning" borderRadius="lg" mt={3} py={2}>
                    <AlertIcon />
                    <Text fontSize="xs">Weights should sum to 100% for accurate ranking.</Text>
                  </Alert>
                )}
              </Box>
            </SimpleGrid>

            {/* Ranking results */}
            {loadingRank && <Flex justify="center" py={10}><Spinner color="blue.500" /></Flex>}

            {rankResult && (
              <VStack align="stretch" spacing={4}>
                <HStack justify="space-between">
                  <Text fontWeight="700" fontSize="sm" color={nameColor}>
                    Ranked for: <Text as="span" color="blue.500">{rankResult.material.name}</Text>
                    <Text as="span" color={muted} fontWeight="normal" ml={2}>
                      ({rankResult.ranked_suppliers.length} suppliers)
                    </Text>
                  </Text>
                  <Badge colorScheme="blue" variant="subtle" px={3} py={1} borderRadius="md">AI-Scored</Badge>
                </HStack>

                {rankResult.ranked_suppliers.length === 0 && (
                  <Alert status="warning" borderRadius="xl">
                    <AlertIcon />
                    <AlertDescription fontSize="sm">
                      No suppliers have set a price for this material yet. Go to Suppliers → Manage Prices.
                    </AlertDescription>
                  </Alert>
                )}

                {rankResult.ranked_suppliers.map((sup, i) => {
                  const isTop = i === 0;
                  const breakdownData = [
                    { name: "Price",        value: sup.breakdown.price,        fill: "#22C55E" },
                    { name: "Availability", value: sup.breakdown.availability, fill: "#3B82F6" },
                    { name: "Reliability",  value: sup.breakdown.reliability,  fill: "#F97316" },
                    { name: "Lead Time",    value: sup.breakdown.lead_time,    fill: "#8B5CF6" },
                  ];
                  return (
                    <Box key={sup.supplier_id}
                      bg={isTop ? topCardBg : cardBg}
                      borderWidth={isTop ? "2px" : "1px"}
                      borderColor={isTop ? "blue.300" : border}
                      borderRadius="xl" p={5} position="relative" boxShadow="sm">
                      {isTop && (
                        <Badge colorScheme="blue" position="absolute" top="-10px" left="16px"
                          px={2} py={0.5} borderRadius="md">Best Match</Badge>
                      )}
                      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} alignItems="center">
                        <Box>
                          <HStack spacing={3} mb={2}>
                            <SupAvatar name={sup.supplier_name} size="40px" />
                            <Box>
                              <Text fontWeight="700" fontSize="md">{sup.supplier_name}</Text>
                              <HStack spacing={2} fontSize="xs" color={muted} flexWrap="wrap">
                                <Text>LKR {sup.unit_price.toLocaleString()}/{rankResult.material.unit}</Text>
                                <Text>·</Text>
                                <Text>{sup.lead_time_days}d lead</Text>
                                <Text>·</Text>
                                <Badge colorScheme={AVAIL_COLORS[sup.availability]} fontSize="xs" variant="subtle">
                                  {sup.availability.replace("_", " ")}
                                </Badge>
                              </HStack>
                            </Box>
                          </HStack>
                          <HStack spacing={3} mt={1}>
                            <Box textAlign="center">
                              <Text fontSize="xs" color={muted}>Score</Text>
                              <Text fontWeight="800" color="blue.500" fontSize="2xl">{sup.score}</Text>
                            </Box>
                            <Button size="sm" colorScheme="blue" leftIcon={<FiSend />} borderRadius="lg"
                              onClick={() => openSmsSup(sup)}>
                              Send SMS
                            </Button>
                          </HStack>
                        </Box>

                        {/* Score breakdown mini chart */}
                        <ResponsiveContainer width="100%" height={100}>
                          <BarChart data={breakdownData} layout="vertical"
                            margin={{ top: 0, right: 10, bottom: 0, left: 60 }}>
                            <XAxis type="number" domain={[0, 35]} tick={{ fontSize: 9, fill: axisColor }}
                              axisLine={false} tickLine={false} />
                            <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: axisColor }}
                              axisLine={false} tickLine={false} />
                            <RTooltip
                              contentStyle={{ background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                                borderRadius: "8px", fontSize: "11px" }}
                              formatter={(v) => [`${v} pts`, ""]} />
                            <Bar dataKey="value" radius={[0, 3, 3, 0]} maxBarSize={12}>
                              {breakdownData.map((entry, idx) => (
                                <Cell key={idx} fill={entry.fill} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </SimpleGrid>
                    </Box>
                  );
                })}

                {/* Ranking report table */}
                {rankResult.ranked_suppliers.length > 0 && (
                  <Box bg={cardBg} borderRadius="xl" borderWidth="1px" borderColor={border} overflow="hidden">
                    <Flex px={5} py={3} bg={theadBg} borderBottomWidth="1px" borderColor={border}>
                      <Text fontWeight="700" fontSize="sm" color={nameColor}>Ranking Report</Text>
                    </Flex>
                    <TableContainer>
                      <Table size="sm">
                        <Thead bg={theadBg}>
                          <Tr>
                            <Th color={thColor}>#</Th>
                            <Th color={thColor}>Supplier</Th>
                            <Th color={thColor} isNumeric>Price/unit</Th>
                            <Th color={thColor}>Availability</Th>
                            <Th color={thColor} isNumeric>Lead (days)</Th>
                            <Th color={thColor} isNumeric>Reliability</Th>
                            <Th color={thColor} isNumeric>Score</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {rankResult.ranked_suppliers.map((s, i) => (
                            <Tr key={s.supplier_id} _hover={{ bg: rowHover }}>
                              <Td>
                                <Badge colorScheme={i === 0 ? "blue" : i === 1 ? "gray" : "gray"}
                                  variant="solid" borderRadius="full" px={2}>
                                  #{i + 1}
                                </Badge>
                              </Td>
                              <Td>
                                <HStack spacing={2}>
                                  <SupAvatar name={s.supplier_name} size="28px" />
                                  <Text fontWeight="600" fontSize="sm">{s.supplier_name}</Text>
                                </HStack>
                              </Td>
                              <Td isNumeric fontWeight="600">LKR {s.unit_price.toLocaleString()}</Td>
                              <Td>
                                <Badge colorScheme={AVAIL_COLORS[s.availability]} variant="subtle" borderRadius="md">
                                  {s.availability.replace("_", " ")}
                                </Badge>
                              </Td>
                              <Td isNumeric>{s.lead_time_days}</Td>
                              <Td isNumeric><ReliabilityBar score={s.reliability_score} /></Td>
                              <Td isNumeric>
                                <Text fontWeight="800" color="blue.500" fontSize="md">{s.score}</Text>
                              </Td>
                            </Tr>
                          ))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </VStack>
            )}
          </TabPanel>

          {/* ══ PERFORMANCE TAB ══════════════════════════════════════════ */}
          <TabPanel p={0}>
            {loadingPerf ? (
              <Flex justify="center" py={10}><Spinner color="blue.500" /></Flex>
            ) : (
              <VStack align="stretch" spacing={5}>
                {/* Reliability chart */}
                <Box bg={cardBg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
                  <Text fontWeight="700" fontSize="sm" color={nameColor} mb={4}>
                    Supplier Reliability Comparison
                  </Text>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={perfData.slice(0, 12).map(s => ({ name: s.name.slice(0, 14), score: s.reliability_score }))}>
                      <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 10]} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                      <RTooltip contentStyle={{ background: tooltipBg, border: `1px solid ${tooltipBorder}`,
                        borderRadius: "10px", fontSize: "12px" }}
                        formatter={(v) => [`${v}/10`, "Reliability"]} />
                      <Bar dataKey="score" radius={[4, 4, 0, 0]} maxBarSize={40}>
                        {perfData.slice(0, 12).map((s, i) => (
                          <Cell key={i} fill={s.reliability_score >= 8 ? "#22C55E" : s.reliability_score >= 5 ? "#F97316" : "#EF4444"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </Box>

                {/* Performance matrix table */}
                <Box bg={cardBg} borderRadius="xl" borderWidth="1px" borderColor={border} overflow="hidden" boxShadow="sm">
                  <Flex px={5} py={3} bg={theadBg} borderBottomWidth="1px" borderColor={border}
                    justify="space-between" align="center">
                    <Text fontWeight="700" fontSize="sm" color={nameColor}>Performance Matrix</Text>
                    <Text fontSize="xs" color={muted}>Sorted by reliability score</Text>
                  </Flex>
                  <TableContainer>
                    <Table size="sm">
                      <Thead bg={theadBg}>
                        <Tr>
                          <Th color={thColor} pl={5}>Supplier</Th>
                          <Th color={thColor}>Status</Th>
                          <Th color={thColor}>Reliability</Th>
                          <Th color={thColor} isNumeric>Materials</Th>
                          <Th color={thColor} isNumeric>Total Orders</Th>
                          <Th color={thColor} isNumeric>Received</Th>
                          <Th color={thColor} isNumeric>On-Time Rate</Th>
                          <Th color={thColor} isNumeric>Avg Delay</Th>
                          <Th color={thColor} isNumeric>Total Spend</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {perfData.map(s => (
                          <Tr key={s.id} _hover={{ bg: rowHover }} opacity={s.is_active ? 1 : 0.6}>
                            <Td pl={5}>
                              <HStack spacing={2}>
                                <SupAvatar name={s.name} size="32px" />
                                <Text fontWeight="600" fontSize="sm">{s.name}</Text>
                              </HStack>
                            </Td>
                            <Td>
                              <Badge colorScheme={s.is_active ? "green" : "gray"} variant="subtle"
                                borderRadius="md" px={2} fontSize="xs">
                                {s.is_active ? "Active" : "Inactive"}
                              </Badge>
                            </Td>
                            <Td><ReliabilityBar score={s.reliability_score} /></Td>
                            <Td isNumeric>{s.material_count}</Td>
                            <Td isNumeric>{s.total_orders || 0}</Td>
                            <Td isNumeric>{s.received_orders || 0}</Td>
                            <Td isNumeric>
                              {s.on_time_rate !== null ? (
                                <Badge colorScheme={s.on_time_rate >= 80 ? "green" : s.on_time_rate >= 50 ? "orange" : "red"}
                                  borderRadius="full" px={2}>
                                  {s.on_time_rate}%
                                </Badge>
                              ) : (
                                <Text fontSize="xs" color={muted}>No data</Text>
                              )}
                            </Td>
                            <Td isNumeric>
                              {s.avg_delivery_delay_days !== 0 ? (
                                <Text fontSize="sm" color={s.avg_delivery_delay_days > 0 ? "red.400" : "green.500"}
                                  fontWeight="600">
                                  {s.avg_delivery_delay_days > 0 ? `+${s.avg_delivery_delay_days}d` : `${s.avg_delivery_delay_days}d`}
                                </Text>
                              ) : (
                                <Text fontSize="xs" color={muted}>—</Text>
                              )}
                            </Td>
                            <Td isNumeric>
                              <Text fontSize="sm" fontWeight="600">{formatLKR(s.total_spend)}</Text>
                            </Td>
                          </Tr>
                        ))}
                        {perfData.length === 0 && (
                          <Tr>
                            <Td colSpan={9} py={10} textAlign="center" color={muted}>No performance data available</Td>
                          </Tr>
                        )}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </Box>
              </VStack>
            )}
          </TabPanel>

          {/* ══ HISTORY TAB ══════════════════════════════════════════════ */}
          <TabPanel p={0}>
            <Flex gap={3} wrap="wrap" align="center" mb={4}>
              <Select size="sm" maxW="220px" borderRadius="xl" bg={tableBg}
                value={histFilter.supplier}
                onChange={e => setHistFilter(f => ({ ...f, supplier: e.target.value }))}>
                <option value="">All Suppliers</option>
                {suppliers.map(s => <option key={s.id} value={s.id.toString()}>{s.name}</option>)}
              </Select>
              <Select size="sm" maxW="180px" borderRadius="xl" bg={tableBg}
                value={histFilter.status}
                onChange={e => setHistFilter(f => ({ ...f, status: e.target.value }))}>
                <option value="">All Statuses</option>
                {["DRAFT", "SENT", "CONFIRMED", "RECEIVED", "CANCELLED"].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <Button size="sm" variant="ghost" leftIcon={<FiFilter />}
                onClick={() => setHistFilter({ supplier: "", status: "" })}>Clear</Button>
            </Flex>

            {loadingHist ? (
              <Flex justify="center" py={10}><Spinner color="blue.500" /></Flex>
            ) : (
              <Box bg={tableBg} borderRadius="xl" borderWidth="1px" borderColor={border}
                boxShadow="sm" overflow="hidden">
                <TableContainer maxH="540px" overflowY="auto">
                  <Table size="sm">
                    <Thead bg={theadBg} position="sticky" top={0} zIndex={1}>
                      <Tr>
                        <Th color={thColor} pl={5}>PO #</Th>
                        <Th color={thColor}>Supplier</Th>
                        <Th color={thColor}>Order Date</Th>
                        <Th color={thColor}>Expected Delivery</Th>
                        <Th color={thColor}>Actual Delivery</Th>
                        <Th color={thColor}>Status</Th>
                        <Th color={thColor}>Items</Th>
                        <Th color={thColor} isNumeric>Amount</Th>
                        <Th color={thColor}>Delivery</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredPOs.map(po => {
                        const onTime = po.expected_delivery && po.actual_delivery
                          ? new Date(po.actual_delivery) <= new Date(po.expected_delivery)
                          : null;
                        const delay = po.expected_delivery && po.actual_delivery
                          ? Math.ceil((new Date(po.actual_delivery) - new Date(po.expected_delivery)) / (1000 * 60 * 60 * 24))
                          : null;
                        return (
                          <Tr key={po.id} _hover={{ bg: rowHover }}>
                            <Td pl={5} fontWeight="600" fontSize="sm">#{po.id}</Td>
                            <Td>
                              <Text fontSize="sm" fontWeight="600" color={nameColor}>{po.supplier_name}</Text>
                            </Td>
                            <Td fontSize="sm" color={muted}>{formatDate(po.order_date)}</Td>
                            <Td fontSize="sm" color={muted}>{formatDate(po.expected_delivery)}</Td>
                            <Td fontSize="sm" color={muted}>{formatDate(po.actual_delivery)}</Td>
                            <Td>
                              <Badge colorScheme={PO_STATUS_COLORS[po.status] || "gray"}
                                variant="subtle" borderRadius="md" fontSize="xs">
                                {po.status}
                              </Badge>
                            </Td>
                            <Td fontSize="sm" color={muted}>{po.item_count} item(s)</Td>
                            <Td isNumeric fontWeight="600" fontSize="sm">
                              {formatLKR(parseFloat(po.total_amount))}
                            </Td>
                            <Td>
                              {onTime !== null ? (
                                <Badge colorScheme={onTime ? "green" : "red"} borderRadius="full" px={2} fontSize="xs">
                                  {onTime ? "On Time" : `+${delay}d late`}
                                </Badge>
                              ) : (
                                <Text fontSize="xs" color={muted}>—</Text>
                              )}
                            </Td>
                          </Tr>
                        );
                      })}
                      {filteredPOs.length === 0 && (
                        <Tr>
                          <Td colSpan={9} py={12} textAlign="center">
                            <VStack spacing={2} color="gray.400">
                              <Box as={FiCalendar} size="28px" />
                              <Text>No purchase orders found</Text>
                            </VStack>
                          </Td>
                        </Tr>
                      )}
                    </Tbody>
                  </Table>
                </TableContainer>
                {filteredPOs.length > 0 && (
                  <Flex bg={panelBg} px={5} py={2.5} borderTopWidth="1px" borderColor={border}
                    justify="space-between" align="center">
                    <Text fontSize="xs" color={muted}>{filteredPOs.length} purchase order(s)</Text>
                    <Text fontSize="xs" color={muted} fontWeight="600">
                      Total: {formatLKR(filteredPOs.reduce((s, po) => s + parseFloat(po.total_amount || 0), 0))}
                    </Text>
                  </Flex>
                )}
              </Box>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* ══ SUPPLIER DETAIL DRAWER ═══════════════════════════════════════ */}
      <Drawer isOpen={detailDisc.isOpen} onClose={detailDisc.onClose} size="md" placement="right">
        <DrawerOverlay backdropFilter="blur(4px)" />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader borderBottomWidth="1px" borderColor={border}>
            {detailSup && (
              <HStack spacing={3}>
                <SupAvatar name={detailSup.name} size="40px" />
                <Box>
                  <Text fontWeight="700" fontSize="md">{detailSup.name}</Text>
                  <HStack spacing={2} fontSize="xs" color={muted}>
                    <Box as={FiPhone} size="11px" />
                    <Text fontFamily="mono">{detailSup.phone}</Text>
                    {detailSup.email && <Text>· {detailSup.email}</Text>}
                  </HStack>
                </Box>
              </HStack>
            )}
          </DrawerHeader>
          <DrawerBody py={5}>
            {loadingDetail ? (
              <Flex justify="center" py={10}><Spinner color="blue.500" /></Flex>
            ) : (
              <VStack align="stretch" spacing={5}>
                {/* Supplier info */}
                {detailSup && (
                  <Box bg={panelBg} borderRadius="xl" p={4} borderWidth="1px" borderColor={border}>
                    <SimpleGrid columns={2} spacing={3}>
                      <Box>
                        <Text fontSize="10px" fontWeight="700" color={muted} textTransform="uppercase" letterSpacing="wide">Reliability</Text>
                        <ReliabilityBar score={detailSup.reliability_score} />
                      </Box>
                      <Box>
                        <Text fontSize="10px" fontWeight="700" color={muted} textTransform="uppercase" letterSpacing="wide">Status</Text>
                        <Badge colorScheme={detailSup.is_active ? "green" : "gray"} variant="subtle" borderRadius="md" px={2} mt={1}>
                          {detailSup.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </Box>
                      {detailSup.address && (
                        <Box gridColumn="span 2">
                          <Text fontSize="10px" fontWeight="700" color={muted} textTransform="uppercase" letterSpacing="wide">Address</Text>
                          <Text fontSize="sm">{detailSup.address}</Text>
                        </Box>
                      )}
                      {detailSup.notes && (
                        <Box gridColumn="span 2">
                          <Text fontSize="10px" fontWeight="700" color={muted} textTransform="uppercase" letterSpacing="wide">Notes</Text>
                          <Text fontSize="sm" color={muted}>{detailSup.notes}</Text>
                        </Box>
                      )}
                    </SimpleGrid>
                  </Box>
                )}

                {/* Delivery performance */}
                {detailPerf && (
                  <Box>
                    <Text fontWeight="700" fontSize="sm" color={nameColor} mb={3}>Delivery Performance</Text>
                    <SimpleGrid columns={2} spacing={3}>
                      {[
                        { label: "Total Orders", value: detailPerf.total_orders, icon: FiPackage, color: "#3B82F6" },
                        { label: "Received",     value: detailPerf.received_orders, icon: FiCheckCircle, color: "#22C55E" },
                        { label: "On-Time Rate", value: detailPerf.on_time_rate !== null ? `${detailPerf.on_time_rate}%` : "—", icon: FiClock, color: "#8B5CF6" },
                        { label: "Avg Delay",    value: detailPerf.avg_delivery_delay_days !== 0 ? `${detailPerf.avg_delivery_delay_days > 0 ? "+" : ""}${detailPerf.avg_delivery_delay_days}d` : "On time", icon: FiCalendar, color: detailPerf.avg_delivery_delay_days > 0 ? "#EF4444" : "#22C55E" },
                      ].map(stat => (
                        <Box key={stat.label} bg={panelBg} borderRadius="lg" p={3}
                          borderWidth="1px" borderColor={border} borderLeftWidth="3px" borderLeftColor={stat.color}>
                          <HStack spacing={2} mb={1}>
                            <Box as={stat.icon} size="13px" color={stat.color} />
                            <Text fontSize="10px" fontWeight="700" color={muted} textTransform="uppercase">{stat.label}</Text>
                          </HStack>
                          <Text fontSize="xl" fontWeight="800" color={stat.color}>{stat.value}</Text>
                        </Box>
                      ))}
                    </SimpleGrid>
                    <Box mt={3} bg={panelBg} borderRadius="lg" p={3} borderWidth="1px" borderColor={border}>
                      <Text fontSize="10px" fontWeight="700" color={muted} textTransform="uppercase" letterSpacing="wide">Total Spend</Text>
                      <Text fontSize="xl" fontWeight="800" color={nameColor}>{formatLKR(detailPerf.total_spend)}</Text>
                    </Box>
                  </Box>
                )}

                {/* Recent purchase orders */}
                {detailPOs.length > 0 && (
                  <Box>
                    <Text fontWeight="700" fontSize="sm" color={nameColor} mb={3}>
                      Purchase History ({detailPOs.length})
                    </Text>
                    <VStack align="stretch" spacing={2} maxH="300px" overflowY="auto">
                      {detailPOs.map(po => {
                        const onTime = po.expected_delivery && po.actual_delivery
                          ? new Date(po.actual_delivery) <= new Date(po.expected_delivery)
                          : null;
                        return (
                          <Box key={po.id} p={3} borderRadius="lg" bg={panelBg}
                            borderWidth="1px" borderColor={border}>
                            <Flex justify="space-between" align="center" mb={1}>
                              <Text fontSize="sm" fontWeight="600">PO #{po.id}</Text>
                              <HStack spacing={2}>
                                <Badge colorScheme={PO_STATUS_COLORS[po.status] || "gray"}
                                  variant="subtle" borderRadius="md" fontSize="xs">
                                  {po.status}
                                </Badge>
                                {onTime !== null && (
                                  <Badge colorScheme={onTime ? "green" : "red"} borderRadius="full" fontSize="xs">
                                    {onTime ? "On Time" : "Late"}
                                  </Badge>
                                )}
                              </HStack>
                            </Flex>
                            <HStack justify="space-between" fontSize="xs" color={muted}>
                              <Text>{formatDate(po.order_date)}</Text>
                              <Text fontWeight="700" color={nameColor}>{formatLKR(parseFloat(po.total_amount))}</Text>
                            </HStack>
                            {po.items && po.items.length > 0 && (
                              <Text fontSize="xs" color={muted} mt={1} noOfLines={2}>
                                {po.items.map(i => `${i.material_name} ×${i.quantity}`).join(", ")}
                              </Text>
                            )}
                          </Box>
                        );
                      })}
                    </VStack>
                  </Box>
                )}

                {detailPOs.length === 0 && detailPerf && (
                  <Flex direction="column" align="center" py={6} gap={2} color="gray.400">
                    <Box as={FiCalendar} size="28px" />
                    <Text fontSize="sm">No purchase orders yet</Text>
                  </Flex>
                )}
              </VStack>
            )}
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {/* ══ ADD / EDIT SUPPLIER MODAL ═══════════════════════════════════ */}
      <Modal isOpen={supModal.isOpen} onClose={supModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">{editing ? "Edit Supplier" : "Add Supplier"}</ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Company Name</FormLabel>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Ceylon Spice Co." borderRadius="lg" />
              </FormControl>
              <HStack spacing={3} w="full">
                <FormControl isRequired flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Phone</FormLabel>
                  <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                    placeholder="0711234567" borderRadius="lg" fontFamily="mono" />
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Email</FormLabel>
                  <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    type="email" placeholder="supplier@example.com" borderRadius="lg" />
                </FormControl>
              </HStack>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Address</FormLabel>
                <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
                  borderRadius="lg" />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">
                  Reliability Score (0–10)
                  <Text as="span" fontWeight="normal" color={muted} ml={2} fontSize="xs">Higher = more reliable</Text>
                </FormLabel>
                <NumberInput value={form.reliability_score}
                  onChange={v => setForm(f => ({ ...f, reliability_score: v }))} min={0} max={10} step={0.5}>
                  <NumberInputField borderRadius="lg" />
                </NumberInput>
                <Box mt={2}><ReliabilityBar score={form.reliability_score || 0} /></Box>
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Notes</FormLabel>
                <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2} borderRadius="lg" resize="none" />
              </FormControl>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={supModal.onClose} borderRadius="lg">Cancel</Button>
            <Button colorScheme="blue" isLoading={saving} onClick={saveSupplier} borderRadius="lg">
              {editing ? "Save Changes" : "Create Supplier"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ MATERIAL PRICES MODAL ════════════════════════════════════════ */}
      <Modal isOpen={priceModal.isOpen} onClose={priceModal.onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            <HStack spacing={3}>
              <SupAvatar name={priceTarget?.name || "?"} size="36px" />
              <Box>
                <Text>{priceTarget?.name}</Text>
                <Text fontSize="sm" fontWeight="normal" color={muted}>Material Prices &amp; Availability</Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            <VStack align="stretch" spacing={4}>
              {prices.length === 0 ? (
                <Text color={muted} textAlign="center" py={4}>No prices set yet. Add one below.</Text>
              ) : (
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg={theadBg}>
                      <Tr>
                        <Th color={thColor}>Material</Th>
                        <Th color={thColor} isNumeric>Price / unit</Th>
                        <Th color={thColor}>Availability</Th>
                        <Th color={thColor}>Lead Time</Th>
                        <Th color={thColor}>Updated</Th>
                        <Th></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {prices.map(p => (
                        <Tr key={p.id} _hover={{ bg: rowHover }}>
                          <Td>
                            <Text fontWeight="500">{p.material_name}</Text>
                            <Text as="span" color={muted} fontSize="xs">/{p.material_unit}</Text>
                          </Td>
                          <Td isNumeric fontWeight="600">LKR {Number(p.unit_price).toLocaleString()}</Td>
                          <Td>
                            <Badge colorScheme={AVAIL_COLORS[p.availability]} variant="subtle" borderRadius="md">
                              {p.availability.replace("_", " ")}
                            </Badge>
                          </Td>
                          <Td color={muted}>{p.lead_time_days} days</Td>
                          <Td color={muted} fontSize="xs">{formatDate(p.updated_at)}</Td>
                          <Td>
                            <IconButton icon={<FiTrash2 />} size="xs" colorScheme="red" variant="ghost"
                              onClick={() => deletePrice(p.id)} borderRadius="md" />
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              )}
              <Divider />
              <Text fontWeight="600" fontSize="sm">Add New Price</Text>
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Material</FormLabel>
                  <Select size="sm" value={newPrice.material} borderRadius="lg"
                    onChange={e => setNewPrice(p => ({ ...p, material: e.target.value }))}
                    placeholder="Select material">
                    {materials.map(m => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Price / unit (LKR)</FormLabel>
                  <NumberInput size="sm" value={newPrice.unit_price} min={0}
                    onChange={v => setNewPrice(p => ({ ...p, unit_price: v }))}>
                    <NumberInputField placeholder="0.00" borderRadius="lg" />
                  </NumberInput>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Availability</FormLabel>
                  <Select size="sm" value={newPrice.availability} borderRadius="lg"
                    onChange={e => setNewPrice(p => ({ ...p, availability: e.target.value }))}>
                    {AVAIL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Lead Time (days)</FormLabel>
                  <NumberInput size="sm" value={newPrice.lead_time_days} min={1}
                    onChange={v => setNewPrice(p => ({ ...p, lead_time_days: v }))}>
                    <NumberInputField borderRadius="lg" />
                  </NumberInput>
                </FormControl>
              </SimpleGrid>
              <Button size="sm" colorScheme="blue" leftIcon={<FiPlus />} borderRadius="lg"
                isLoading={saving} onClick={addPrice}
                isDisabled={!newPrice.material || !newPrice.unit_price}>
                Add Price
              </Button>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter>
            <Button onClick={priceModal.onClose} borderRadius="lg">Done</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ DELETE CONFIRMATION ══════════════════════════════════════════ */}
      <AlertDialog isOpen={deleteDisc.isOpen} leastDestructiveRef={cancelRef}
        onClose={deleteDisc.onClose} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="2xl">
            <AlertDialogHeader fontWeight="700" fontSize="lg">Delete Supplier</AlertDialogHeader>
            <AlertDialogBody>
              <VStack align="start" spacing={3}>
                {toDelete && <SupAvatar name={toDelete.name} />}
                <Text>
                  Permanently delete <strong>{toDelete?.name}</strong>?
                  This cannot be undone. Suppliers with linked purchase orders cannot be deleted.
                </Text>
              </VStack>
            </AlertDialogBody>
            <AlertDialogFooter gap={2}>
              <Button ref={cancelRef} onClick={deleteDisc.onClose} borderRadius="lg">Cancel</Button>
              <Button colorScheme="red" isLoading={saving} onClick={doDelete} borderRadius="lg">
                Delete Supplier
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* ══ SEND SMS MODAL ═══════════════════════════════════════════════ */}
      <Modal isOpen={smsModal.isOpen} onClose={smsModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700" pb={1}>
            <HStack spacing={2}>
              <Box as={FiSend} color="blue.500" />
              <Text>Send Supply SMS</Text>
            </HStack>
            {smsSup && (
              <Text fontSize="sm" fontWeight="normal" color={muted} mt={1}>
                To: <b>{smsSup.supplier_name}</b> · Material: <b>{rankResult?.material?.name}</b>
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
                    <AlertTitle>SMS Sent!</AlertTitle>
                    <AlertDescription fontSize="sm">
                      Delivered to <b>{smsSent.supplier}</b> at <b>{smsSent.phone}</b>
                    </AlertDescription>
                  </Box>
                </Alert>
                {smsSent.message && (
                  <Box bg={panelBg} borderRadius="lg" p={4} borderWidth="1px" borderColor={border}>
                    <Text fontSize="xs" fontWeight="700" color={muted} mb={2} textTransform="uppercase">Message</Text>
                    <Text fontSize="sm" whiteSpace="pre-line">{smsSent.message}</Text>
                  </Box>
                )}
              </VStack>
            ) : (
              <VStack spacing={4} align="stretch">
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
                </FormControl>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Required Quantity ({rankResult?.material?.unit})</FormLabel>
                  <NumberInput value={smsQty}
                    onChange={v => { setSmsQty(v); setSmsError(null); }} min={1}>
                    <NumberInputField borderRadius="lg" />
                  </NumberInput>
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
                  isDisabled={!smsPhone.trim()} onClick={sendRankingSms} borderRadius="lg">
                  Send SMS
                </Button>
              </>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ SMS HISTORY MODAL ════════════════════════════════════════════ */}
      <Modal isOpen={smsLogMod.isOpen} onClose={smsLogMod.onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">SMS Notification History</ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            {smsLogs.length === 0 ? (
              <Flex direction="column" align="center" py={10} gap={2} color={muted}>
                <Box as={FiMessageSquare} size="32px" />
                <Text>No SMS messages sent yet.</Text>
              </Flex>
            ) : (
              <VStack align="stretch" spacing={3} maxH="420px" overflowY="auto">
                {smsLogs.map(log => (
                  <Box key={log.id} p={4} borderWidth="1px" borderColor={border}
                    borderRadius="xl" bg={tableBg}>
                    <Flex justify="space-between" mb={2}>
                      <HStack spacing={3}>
                        <SupAvatar name={log.supplier_name || "?"} size="32px" />
                        <Box>
                          <Text fontWeight="600" fontSize="sm">{log.supplier_name}</Text>
                          <Text fontSize="xs" color={muted} fontFamily="mono">{log.phone}</Text>
                        </Box>
                      </HStack>
                      <Badge colorScheme={log.status === "SENT" ? "green" : "red"}
                        variant="subtle" borderRadius="md">
                        {log.status}
                      </Badge>
                    </Flex>
                    {log.material_name && (
                      <Badge colorScheme="blue" variant="subtle" mb={2} borderRadius="md">
                        {log.material_name}
                      </Badge>
                    )}
                    <Text fontSize="xs" color={muted} whiteSpace="pre-wrap"
                      bg={panelBg} p={2} borderRadius="lg">{log.message}</Text>
                    <Text fontSize="xs" color={muted} mt={2}>
                      {new Date(log.sent_at).toLocaleString()}
                    </Text>
                  </Box>
                ))}
              </VStack>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter>
            <Button onClick={smsLogMod.onClose} borderRadius="lg">Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
