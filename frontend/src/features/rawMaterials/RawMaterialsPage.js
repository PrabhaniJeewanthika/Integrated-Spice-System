import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import {
  Box, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Badge, IconButton, HStack, VStack, Text, Alert, AlertIcon, AlertDescription,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, FormControl, FormLabel, Input, Select, Textarea,
  NumberInput, NumberInputField, useDisclosure, Spinner,
  Flex, Tooltip, InputGroup, InputLeftElement, SimpleGrid, Image, Center,
  useColorModeValue, Divider, Tag, TagLabel, Progress, Tabs, TabList,
  Tab, TabPanels, TabPanel, AlertDialog, AlertDialogOverlay,
  AlertDialogContent, AlertDialogHeader, AlertDialogBody, AlertDialogFooter,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiPlus, FiEdit2, FiArrowUp, FiArrowDown, FiList, FiCamera,
  FiSearch, FiPackage, FiAlertTriangle, FiCheckCircle, FiImage,
  FiTrash2, FiSliders, FiRepeat, FiFilter, FiShield,
} from "react-icons/fi";
import { rawMaterialsApi } from "../../api/rawMaterials";
import { productsApi } from "../../api/products";
import BarcodeScanner from "../../components/BarcodeScanner";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";

// ── Constants ─────────────────────────────────────────────────────────────────
const UNITS = ["kg", "g", "L", "ml", "units", "bags"];

const CATEGORIES = [
  { value: "",            label: "All Categories" },
  { value: "whole_spice", label: "Whole Spice" },
  { value: "ground_spice",label: "Ground Spice" },
  { value: "herb",        label: "Herb" },
  { value: "seed",        label: "Seed" },
  { value: "blend",       label: "Blend" },
  { value: "additive",    label: "Additive" },
  { value: "packaging",   label: "Packaging" },
  { value: "other",       label: "Other" },
];

const MOVEMENT_TYPES = [
  { value: "IN",         label: "Stock In",   hint: "Received from supplier or production return" },
  { value: "OUT",        label: "Stock Out",  hint: "Used in production or disposed" },
  { value: "ADJUSTMENT", label: "Adjustment", hint: "Set stock to actual physical count" },
  { value: "TRANSFER",   label: "Transfer",   hint: "Moved to another department or location" },
];

const EMPTY_FORM = {
  name: "", unit: "kg", category: "", description: "",
  reorder_level: "", safety_stock: "", expiry_date: "",
  imageFile: null, imagePreview: null,
};
const EMPTY_MOVEMENT = { movement_type: "IN", quantity: "", date: "", reason: "" };

const AVATAR_PALETTE = [
  "#DC2626", "#3498DB", "#2ECC71", "#F39C12",
  "#9B59B6", "#1ABC9C", "#E67E22", "#27AE60",
  "#C0392B", "#2980B9", "#8E44AD", "#16A085",
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function avatarColor(name) {
  return AVATAR_PALETTE[(name || "?").charCodeAt(0) % AVATAR_PALETTE.length];
}

function formatDate(str) {
  if (!str) return "—";
  return new Date(str).toLocaleDateString("en-LK", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function daysUntilExpiry(dateStr) {
  if (!dateStr) return null;
  const diff = new Date(dateStr) - new Date();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function categoryLabel(value) {
  return CATEGORIES.find((c) => c.value === value)?.label || value || "—";
}

// ── Sub-components ────────────────────────────────────────────────────────────
function MatAvatar({ mat }) {
  const [err, setErr] = useState(false);
  const color = avatarColor(mat.name);
  if (mat.image_url && !err) {
    return (
      <Box w="44px" h="44px" borderRadius="10px" overflow="hidden" flexShrink={0}>
        <Image src={mat.image_url} w="44px" h="44px" objectFit="cover" onError={() => setErr(true)} />
      </Box>
    );
  }
  return (
    <Center w="44px" h="44px" borderRadius="10px" bg={color}
      color="white" fontWeight="bold" fontSize="lg" flexShrink={0}>
      {(mat.name || "?")[0].toUpperCase()}
    </Center>
  );
}

function StockBadge({ mat }) {
  if (Number(mat.current_stock) <= 0)
    return <Badge colorScheme="red" variant="subtle" px={2} borderRadius="md">Out of Stock</Badge>;
  if (mat.is_low_stock)
    return <Badge colorScheme="orange" variant="subtle" px={2} borderRadius="md">Low Stock</Badge>;
  return <Badge colorScheme="green" variant="subtle" px={2} borderRadius="md">In Stock</Badge>;
}

function MovementTypeBadge({ type }) {
  const schemes = {
    IN: { scheme: "green", label: "↑ IN" },
    OUT: { scheme: "red", label: "↓ OUT" },
    ADJUSTMENT: { scheme: "purple", label: "⚖ ADJ" },
    TRANSFER: { scheme: "blue", label: "⇄ TRANSFER" },
  };
  const { scheme, label } = schemes[type] || { scheme: "gray", label: type };
  return (
    <Badge colorScheme={scheme} variant="subtle" borderRadius="md" px={2} fontSize="xs">
      {label}
    </Badge>
  );
}

function ImageUploadField({ preview, onFile }) {
  const fileRef = useRef(null);
  const borderC = useColorModeValue("gray.200", "gray.600");
  const hoverBg = useColorModeValue("rgba(0,0,0,0.03)", "rgba(255,255,255,0.04)");
  const muted   = useColorModeValue("gray.400", "gray.500");
  return (
    <>
      <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files[0]; if (f) onFile(f); }} />
      <Box border="2px dashed" borderColor={borderC} borderRadius="xl" p={4} textAlign="center"
        cursor="pointer" transition="all 0.2s"
        _hover={{ borderColor: "green.400", bg: hoverBg }}
        onClick={() => fileRef.current?.click()}>
        {preview ? (
          <VStack spacing={1}>
            <Image src={preview} maxH="120px" mx="auto" borderRadius="lg" objectFit="cover" />
            <Text fontSize="xs" color={muted}>Click to change</Text>
          </VStack>
        ) : (
          <VStack spacing={2} py={2} color={muted}>
            <Box as={FiImage} size="24px" />
            <Text fontWeight="medium" fontSize="sm">Click to upload</Text>
            <Text fontSize="xs">PNG, JPG · max 5 MB</Text>
          </VStack>
        )}
      </Box>
    </>
  );
}

function SummaryCard({ label, value, icon: Icon, accent, sub, onClick }) {
  const bg     = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  return (
    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border}
      p={5} boxShadow="sm" cursor={onClick ? "pointer" : "default"}
      onClick={onClick} transition="all .2s"
      _hover={onClick ? { boxShadow: "md", borderColor: accent } : {}}>
      <Flex justify="space-between" align="flex-start">
        <Box>
          <Text fontSize="xs" fontWeight="semibold" color="gray.500"
            textTransform="uppercase" letterSpacing="wide">{label}</Text>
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

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function RawMaterialsPage() {
  // State
  const [materials,       setMaterials]       = useState([]);
  const [allProducts,     setAllProducts]     = useState([]);
  const [loading,         setLoading]         = useState(true);
  const [saving,          setSaving]          = useState(false);
  const [editing,         setEditing]         = useState(null);
  const [toDelete,        setToDelete]        = useState(null);
  const [form,            setForm]            = useState(EMPTY_FORM);
  const [movementTarget,  setMovementTarget]  = useState(null);
  const [movement,        setMovement]        = useState(EMPTY_MOVEMENT);
  const [movementHistory, setMovementHistory] = useState([]);
  const [historyTarget,   setHistoryTarget]   = useState(null);
  const [loadingHistory,  setLoadingHistory]  = useState(false);
  const [allMovements,    setAllMovements]    = useState([]);
  const [loadingTxns,     setLoadingTxns]     = useState(false);
  const [scannerOpen,     setScannerOpen]     = useState(false);
  const [search,          setSearch]          = useState("");
  const [filterTab,       setFilterTab]       = useState("all");
  const [categoryFilter,  setCategoryFilter]  = useState("");
  const [txnFilter,       setTxnFilter]       = useState({ type: "", material: "", search: "" });
  const [tabIndex,        setTabIndex]        = useState(0);

  const matModal    = useDisclosure();
  const moveModal   = useDisclosure();
  const histModal   = useDisclosure();
  const deleteDisc  = useDisclosure();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const cancelRef   = useRef();
  const toast       = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() {
    confirmDisc.onClose();
    confirmState?.action();
  }

  // Colors — all at top level
  const tableBg    = useColorModeValue("white", "#1E293B");
  const theadBg    = useColorModeValue("#F8FAFC", "#0F172A");
  const border     = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const rowHover   = useColorModeValue("gray.50", "#1a2744");
  const muted      = useColorModeValue("gray.500", "gray.400");
  const thColor    = useColorModeValue("gray.500", "gray.400");
  const nameColor  = useColorModeValue("#1A2535", "rgba(200,215,235,0.9)");
  const descColor  = useColorModeValue("gray.400", "gray.500");
  const subBg      = useColorModeValue("#F8FAFC", "#0F172A");

  // ── Data loading ──────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const [matRes, prodRes] = await Promise.all([
        rawMaterialsApi.list(),
        productsApi.list(),
      ]);
      setMaterials(matRes.data);
      setAllProducts(prodRes.data);
    } catch {
      toast({ title: "Failed to load materials", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const productsByMaterial = useMemo(() => {
    const map = {};
    for (const prod of allProducts) {
      for (const item of prod.recipe || []) {
        if (!map[item.material]) map[item.material] = [];
        map[item.material].push({ id: prod.id, name: prod.name });
      }
    }
    return map;
  }, [allProducts]);

  const loadAllMovements = useCallback(async () => {
    setLoadingTxns(true);
    try {
      const { data } = await rawMaterialsApi.allMovements();
      setAllMovements(data);
    } catch {
      toast({ title: "Failed to load transactions", status: "error", duration: 3000 });
    } finally {
      setLoadingTxns(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // Load transactions when Transactions tab is opened
  useEffect(() => {
    if (tabIndex === 2) loadAllMovements();
  }, [tabIndex, loadAllMovements]);

  // ── Derived stats ─────────────────────────────────────────────────────────
  const lowStockCount    = materials.filter(m => m.is_low_stock && Number(m.current_stock) > 0).length;
  const outStockCount    = materials.filter(m => Number(m.current_stock) <= 0).length;
  const healthyCount     = materials.filter(m => !m.is_low_stock && Number(m.current_stock) > 0).length;
  const safetyBreaches   = materials.filter(m => m.is_safety_stock_breach && Number(m.current_stock) > 0);
  const expiringMats     = materials.filter(m => {
    const d = daysUntilExpiry(m.expiry_date);
    return d !== null && d <= 30;
  });
  const expiredMats      = materials.filter(m => {
    const d = daysUntilExpiry(m.expiry_date);
    return d !== null && d <= 0;
  });

  // ── Filtered table rows ───────────────────────────────────────────────────
  const filtered = materials.filter((m) => {
    const matchSearch   = m.name.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !categoryFilter || m.category === categoryFilter;
    if (filterTab === "low") return matchSearch && matchCategory && m.is_low_stock && Number(m.current_stock) > 0;
    if (filterTab === "out") return matchSearch && matchCategory && Number(m.current_stock) <= 0;
    if (filterTab === "expiring") return matchSearch && matchCategory && expiringMats.some(e => e.id === m.id);
    if (filterTab === "safety") return matchSearch && matchCategory && m.is_safety_stock_breach;
    return matchSearch && matchCategory;
  });

  // ── Filtered transactions ─────────────────────────────────────────────────
  const filteredTxns = allMovements.filter((mv) => {
    const matchType = !txnFilter.type || mv.movement_type === txnFilter.type;
    const matchMat  = !txnFilter.material || mv.material?.toString() === txnFilter.material;
    const matchSearch = !txnFilter.search
      || (mv.material_name || "").toLowerCase().includes(txnFilter.search.toLowerCase())
      || (mv.reason || "").toLowerCase().includes(txnFilter.search.toLowerCase());
    return matchType && matchMat && matchSearch;
  });

  // ── Modal helpers ─────────────────────────────────────────────────────────
  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    matModal.onOpen();
  }

  function openEdit(mat) {
    setEditing(mat);
    setForm({
      name: mat.name,
      unit: mat.unit,
      category: mat.category || "",
      description: mat.description || "",
      reorder_level: mat.reorder_level,
      safety_stock: mat.safety_stock || "",
      expiry_date: mat.expiry_date || "",
      imageFile: null,
      imagePreview: mat.image_url || null,
    });
    matModal.onOpen();
  }

  async function saveMaterial() {
    if (!form.name.trim()) {
      toast({ title: "Name is required", status: "warning", duration: 2000 });
      return;
    }
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("name", form.name.trim());
      payload.append("unit", form.unit);
      payload.append("category", form.category || "");
      payload.append("description", form.description || "");
      payload.append("reorder_level", form.reorder_level || "0");
      payload.append("safety_stock", form.safety_stock || "0");
      if (form.expiry_date) payload.append("expiry_date", form.expiry_date);
      if (form.imageFile) payload.append("image", form.imageFile);

      if (editing) {
        await rawMaterialsApi.update(editing.id, payload);
        toast({ title: "Material updated", status: "success", duration: 2000 });
      } else {
        await rawMaterialsApi.create(payload);
        toast({ title: "Material added", status: "success", duration: 2000 });
      }
      matModal.onClose();
      load();
    } catch (err) {
      const msg = err?.response?.data?.name?.[0] || "Save failed";
      toast({ title: msg, status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(mat) {
    setToDelete(mat);
    deleteDisc.onOpen();
  }

  async function doDelete() {
    if (!toDelete) return;
    setSaving(true);
    try {
      await rawMaterialsApi.remove(toDelete.id);
      toast({ title: `"${toDelete.name}" deleted`, status: "success", duration: 2000 });
      setMaterials((prev) => prev.filter((m) => m.id !== toDelete.id));
    } catch {
      toast({ title: "Delete failed", status: "error", duration: 3000 });
    } finally {
      setSaving(false);
      deleteDisc.onClose();
      setToDelete(null);
    }
  }

  function openMovement(mat, type = "IN") {
    setMovementTarget(mat);
    setMovement({ ...EMPTY_MOVEMENT, movement_type: type, date: new Date().toISOString().slice(0, 10) });
    moveModal.onOpen();
  }

  async function saveMovement() {
    if (!movement.quantity || Number(movement.quantity) < 0) {
      toast({ title: "Enter a valid quantity", status: "warning", duration: 2000 });
      return;
    }
    setSaving(true);
    try {
      await rawMaterialsApi.addMovement(movementTarget.id, movement);
      const labels = { IN: "Stock added", OUT: "Stock deducted", ADJUSTMENT: "Stock adjusted", TRANSFER: "Transfer recorded" };
      toast({ title: labels[movement.movement_type] || "Saved", status: "success", duration: 2000 });
      moveModal.onClose();
      load();
    } catch (err) {
      const msg =
        err?.response?.data?.non_field_errors?.[0] ||
        err?.response?.data?.quantity?.[0] ||
        "Movement failed";
      toast({ title: msg, status: "error", duration: 4000 });
    } finally {
      setSaving(false);
    }
  }

  function handleBarcodeScan(code) {
    const matched = materials.find(
      (m) =>
        (m.barcode && m.barcode.toLowerCase() === code.toLowerCase()) ||
        m.name.toLowerCase().includes(code.toLowerCase()) ||
        m.id.toString() === code
    );
    if (matched) {
      toast({ title: `Scanned: ${matched.name}`, status: "info", duration: 2000 });
      openMovement(matched, "IN");
    } else {
      toast({ title: `Barcode "${code}" not matched`, status: "warning", duration: 3000 });
    }
  }

  async function openHistory(mat) {
    setHistoryTarget(mat);
    histModal.onOpen();
    setLoadingHistory(true);
    try {
      const { data } = await rawMaterialsApi.movements(mat.id);
      setMovementHistory(data);
    } catch {
      toast({ title: "Failed to load history", status: "error", duration: 3000 });
    } finally {
      setLoadingHistory(false);
    }
  }

  // Compute running balance from oldest → newest
  function withRunningBalance(movs, currentStock) {
    const sorted = [...movs].sort((a, b) => {
      const da = new Date(a.date + " " + a.created_at);
      const db = new Date(b.date + " " + b.created_at);
      return da - db;
    });
    const withBal = sorted.map((mv) => ({ ...mv, _balance: 0 }));
    // Set the final balance and walk backwards
    let running = currentStock;
    for (let i = withBal.length - 1; i >= 0; i--) {
      const mv = withBal[i];
      mv._balance = running;
      if (mv.movement_type === "IN") running -= parseFloat(mv.quantity);
      else if (mv.movement_type === "OUT" || mv.movement_type === "TRANSFER") running += parseFloat(mv.quantity);
      // ADJUSTMENT: complex, keep balance as-is
    }
    return withBal.reverse(); // newest first for display
  }

  function stockValueColor(mat) {
    if (Number(mat.current_stock) <= 0) return "red.500";
    if (mat.is_low_stock) return "orange.500";
    return "green.600";
  }

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="300px">
        <Spinner size="xl" color="green.500" thickness="3px" />
      </Flex>
    );
  }

  // ── Filter tabs config ────────────────────────────────────────────────────
  const filterTabs = [
    { id: "all",      label: "All",           count: materials.length },
    { id: "low",      label: "Low Stock",      count: lowStockCount },
    { id: "out",      label: "Out of Stock",   count: outStockCount },
    { id: "expiring", label: "Near Expiry",    count: expiringMats.length },
    { id: "safety",   label: "Safety Breach",  count: safetyBreaches.length },
  ];

  return (
    <VStack align="stretch" spacing={0}>

      <PageHeader
        title="Raw Materials"
        description="Manage inventory of raw spice materials and track stock levels"
      >
        <Tooltip label="Scan barcode for quick stock-in">
          <Button leftIcon={<FiCamera />} variant="outline" colorScheme="gray" size="sm"
            onClick={() => setScannerOpen(true)}>
            Scan
          </Button>
        </Tooltip>
        <Button leftIcon={<FiPlus />} colorScheme="green" size="sm" onClick={openAdd}>
          Add Material
        </Button>
      </PageHeader>

      {/* ── Summary Cards ─────────────────────────────────────────────── */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
        <SummaryCard label="Total Materials"  value={materials.length} icon={FiPackage}      accent="#06B6D4" sub="tracked items" />
        <SummaryCard label="In Stock"         value={healthyCount}     icon={FiCheckCircle}  accent="#22C55E" sub="healthy stock"
          onClick={() => { setFilterTab("all"); setTabIndex(0); }} />
        <SummaryCard label="Low / Out"        value={lowStockCount + outStockCount} icon={FiAlertTriangle} accent="#F97316"
          sub="need restocking" onClick={() => { setFilterTab("low"); setTabIndex(0); }} />
        <SummaryCard label="Alerts"
          value={safetyBreaches.length + expiredMats.length}
          icon={FiShield} accent="#DC2626"
          sub={`${expiredMats.length} expired · ${safetyBreaches.length} safety breach`}
          onClick={() => setTabIndex(1)} />
      </SimpleGrid>

      {/* ── Alert Banners ─────────────────────────────────────────────── */}
      <VStack align="stretch" spacing={3} mb={6}>
        {expiredMats.length > 0 && (
          <Alert status="error" borderRadius="xl" variant="left-accent">
            <AlertIcon />
            <AlertDescription fontSize="sm">
              <strong>{expiredMats.length} expired: </strong>
              {expiredMats.map(m => m.name).join(", ")}
            </AlertDescription>
          </Alert>
        )}
        {expiringMats.filter(m => daysUntilExpiry(m.expiry_date) > 0).length > 0 && (
          <Alert status="warning" borderRadius="xl" variant="left-accent">
            <AlertIcon />
            <AlertDescription fontSize="sm">
              <strong>Expiring soon: </strong>
              {expiringMats.filter(m => daysUntilExpiry(m.expiry_date) > 0)
                .map(m => `${m.name} (${daysUntilExpiry(m.expiry_date)}d)`).join(", ")}
            </AlertDescription>
          </Alert>
        )}
        {(lowStockCount + outStockCount) > 0 && (
          <Alert status="warning" borderRadius="xl" variant="left-accent">
            <AlertIcon />
            <AlertDescription fontSize="sm">
              <strong>{lowStockCount + outStockCount} material(s) need restocking: </strong>
              {materials
                .filter(m => m.is_low_stock || Number(m.current_stock) <= 0)
                .map(m => m.name).join(", ")}
            </AlertDescription>
          </Alert>
        )}
      </VStack>

      {/* ── Tabs: Inventory / Monitoring / Transactions ────────────────── */}
      <Tabs index={tabIndex} onChange={setTabIndex} colorScheme="green" variant="line">
        <TabList borderBottomColor={border} mb={5}>
          <Tab fontSize="sm" fontWeight="600">
            <HStack spacing={2}>
              <Box as={FiPackage} />
              <Text>Inventory</Text>
              <Tag size="sm" borderRadius="full" colorScheme={tabIndex === 0 ? "green" : "gray"} variant="subtle">
                <TagLabel>{materials.length}</TagLabel>
              </Tag>
            </HStack>
          </Tab>
          <Tab fontSize="sm" fontWeight="600">
            <HStack spacing={2}>
              <Box as={FiShield} />
              <Text>Monitoring</Text>
              {(safetyBreaches.length + expiringMats.length + lowStockCount + outStockCount) > 0 && (
                <Tag size="sm" borderRadius="full" colorScheme="red" variant="subtle">
                  <TagLabel>{safetyBreaches.length + expiringMats.length + lowStockCount + outStockCount}</TagLabel>
                </Tag>
              )}
            </HStack>
          </Tab>
          <Tab fontSize="sm" fontWeight="600">
            <HStack spacing={2}>
              <Box as={FiList} />
              <Text>Transactions</Text>
            </HStack>
          </Tab>
        </TabList>

        <TabPanels>
          {/* ══ INVENTORY TAB ════════════════════════════════════════════ */}
          <TabPanel p={0}>
            {/* Search + filters */}
            <Flex gap={3} wrap="wrap" align="center" mb={4}>
              <InputGroup maxW="300px" flex={1}>
                <InputLeftElement pointerEvents="none">
                  <Box as={FiSearch} color="gray.400" />
                </InputLeftElement>
                <Input placeholder="Search materials…" value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  borderRadius="xl" bg={tableBg} size="sm" />
              </InputGroup>

              <Select size="sm" maxW="180px" borderRadius="xl" bg={tableBg}
                value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </Select>

              <HStack spacing={1} flexWrap="wrap">
                {filterTabs.map((tab) => (
                  <Button key={tab.id} size="sm" borderRadius="lg"
                    variant={filterTab === tab.id ? "solid" : "ghost"}
                    colorScheme={filterTab === tab.id ? "green" : "gray"}
                    onClick={() => setFilterTab(tab.id)}
                    rightIcon={
                      <Tag size="sm" borderRadius="full"
                        colorScheme={filterTab === tab.id ? "whiteAlpha" : "gray"} variant="subtle">
                        <TagLabel fontSize="xs">{tab.count}</TagLabel>
                      </Tag>
                    }>
                    {tab.label}
                  </Button>
                ))}
              </HStack>
            </Flex>

            {/* Material Table */}
            <SectionCard noPadding>
              <TableContainer>
                <Table variant="simple" size="md">
                  <Thead bg={theadBg}>
                    <Tr>
                      <Th color={thColor} fontSize="xs" w="60px" pl={5}></Th>
                      <Th color={thColor} fontSize="xs">Material</Th>
                      <Th color={thColor} fontSize="xs">Category</Th>
                      <Th color={thColor} fontSize="xs">Unit</Th>
                      <Th color={thColor} fontSize="xs" isNumeric>Stock</Th>
                      <Th color={thColor} fontSize="xs" isNumeric>Reorder</Th>
                      <Th color={thColor} fontSize="xs" isNumeric>Safety</Th>
                      <Th color={thColor} fontSize="xs">Expiry</Th>
                      <Th color={thColor} fontSize="xs">Status</Th>
                      <Th color={thColor} fontSize="xs">Used In</Th>
                      <Th color={thColor} fontSize="xs" textAlign="right" pr={5}>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {filtered.map((mat) => {
                      const daysLeft = daysUntilExpiry(mat.expiry_date);
                      const expiryColor = daysLeft === null ? muted
                        : daysLeft <= 0 ? "red.500"
                        : daysLeft <= 7 ? "red.400"
                        : daysLeft <= 30 ? "orange.400"
                        : "green.500";
                      return (
                        <Tr key={mat.id} _hover={{ bg: rowHover }} transition="background 0.15s">
                          <Td pl={5} pr={2} py={3}><MatAvatar mat={mat} /></Td>

                          <Td py={3}>
                            <Box>
                              <Text fontWeight="600" color={nameColor} fontSize="sm">{mat.name}</Text>
                              {mat.description && (
                                <Text fontSize="xs" color={descColor} noOfLines={1} maxW="200px">
                                  {mat.description}
                                </Text>
                              )}
                            </Box>
                          </Td>

                          <Td py={3}>
                            {mat.category ? (
                              <Badge colorScheme="purple" variant="subtle" fontSize="xs" borderRadius="md" px={2}>
                                {mat.category_display || categoryLabel(mat.category)}
                              </Badge>
                            ) : (
                              <Text fontSize="xs" color={muted}>—</Text>
                            )}
                          </Td>

                          <Td py={3}>
                            <Badge colorScheme="blue" variant="subtle" fontSize="xs" borderRadius="md" px={2}>
                              {mat.unit}
                            </Badge>
                          </Td>

                          <Td isNumeric py={3}>
                            <Text fontWeight="700" color={stockValueColor(mat)} fontSize="sm">
                              {Number(mat.current_stock).toFixed(2)}
                            </Text>
                          </Td>

                          <Td isNumeric py={3}>
                            <Text color={muted} fontSize="sm">{Number(mat.reorder_level).toFixed(2)}</Text>
                          </Td>

                          <Td isNumeric py={3}>
                            <Text color={mat.is_safety_stock_breach ? "red.400" : muted} fontSize="sm"
                              fontWeight={mat.is_safety_stock_breach ? "700" : "normal"}>
                              {Number(mat.safety_stock || 0).toFixed(2)}
                            </Text>
                          </Td>

                          <Td py={3}>
                            {mat.expiry_date ? (
                              <Box>
                                <Text fontSize="xs" color={expiryColor} fontWeight="600">
                                  {daysLeft !== null && daysLeft <= 0 ? "EXPIRED"
                                    : daysLeft !== null && daysLeft <= 30 ? `${daysLeft}d left`
                                    : formatDate(mat.expiry_date)}
                                </Text>
                                {daysLeft !== null && daysLeft > 30 && (
                                  <Text fontSize="10px" color={muted}>{formatDate(mat.expiry_date)}</Text>
                                )}
                              </Box>
                            ) : (
                              <Text fontSize="xs" color={muted}>—</Text>
                            )}
                          </Td>

                          <Td py={3}><StockBadge mat={mat} /></Td>

                          <Td py={3}>
                            {(productsByMaterial[mat.id] || []).length > 0 ? (
                              <Tooltip
                                label={(productsByMaterial[mat.id] || []).map(p => p.name).join(", ")}
                                hasArrow placement="top">
                                <Badge colorScheme="blue" borderRadius="full" px={2} cursor="default"
                                  fontSize="xs">
                                  {(productsByMaterial[mat.id] || []).length} product{(productsByMaterial[mat.id] || []).length !== 1 ? "s" : ""}
                                </Badge>
                              </Tooltip>
                            ) : (
                              <Text fontSize="xs" color={muted}>—</Text>
                            )}
                          </Td>

                          <Td py={3} pr={5}>
                            <HStack spacing={1} justify="flex-end">
                              <Tooltip label="Stock In" hasArrow>
                                <IconButton icon={<FiArrowUp />} aria-label="Stock In"
                                  size="sm" colorScheme="green" variant="ghost" borderRadius="lg"
                                  onClick={() => openMovement(mat, "IN")} />
                              </Tooltip>
                              <Tooltip label="Stock Out" hasArrow>
                                <IconButton icon={<FiArrowDown />} aria-label="Stock Out"
                                  size="sm" colorScheme="red" variant="ghost" borderRadius="lg"
                                  onClick={() => openMovement(mat, "OUT")} />
                              </Tooltip>
                              <Tooltip label="Adjust / Transfer" hasArrow>
                                <IconButton icon={<FiSliders />} aria-label="Adjust"
                                  size="sm" colorScheme="purple" variant="ghost" borderRadius="lg"
                                  onClick={() => openMovement(mat, "ADJUSTMENT")} />
                              </Tooltip>
                              <Tooltip label="Movement History" hasArrow>
                                <IconButton icon={<FiList />} aria-label="History"
                                  size="sm" variant="ghost" borderRadius="lg"
                                  onClick={() => openHistory(mat)} />
                              </Tooltip>
                              <Tooltip label="Edit" hasArrow>
                                <IconButton icon={<FiEdit2 />} aria-label="Edit"
                                  size="sm" variant="ghost" borderRadius="lg"
                                  onClick={() => openEdit(mat)} />
                              </Tooltip>
                              <Tooltip label="Delete" hasArrow>
                                <IconButton icon={<FiTrash2 />} aria-label="Delete"
                                  size="sm" colorScheme="red" variant="ghost" borderRadius="lg"
                                  onClick={() => confirmDelete(mat)} />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })}

                    {filtered.length === 0 && (
                      <Tr>
                        <Td colSpan={11} py={16} textAlign="center">
                          <VStack spacing={2} color="gray.400">
                            <Box as={FiPackage} size="36px" />
                            <Text fontWeight="medium">
                              {search || filterTab !== "all" || categoryFilter
                                ? "No materials match your filters"
                                : 'No raw materials yet — click "Add Material" to get started'}
                            </Text>
                          </VStack>
                        </Td>
                      </Tr>
                    )}
                  </Tbody>
                </Table>
              </TableContainer>
            </SectionCard>
          </TabPanel>

          {/* ══ MONITORING TAB ═══════════════════════════════════════════ */}
          <TabPanel p={0}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={5}>

              {/* Low Stock Panel */}
              <SectionCard title="Low Stock Alerts" action={<Badge colorScheme="orange" borderRadius="full">{lowStockCount + outStockCount}</Badge>} noPadding>
                <VStack align="stretch" spacing={0} p={4}>
                  {materials.filter(m => m.is_low_stock || Number(m.current_stock) <= 0).length === 0 ? (
                    <Flex direction="column" align="center" py={6} gap={2} color="green.400">
                      <Box as={FiCheckCircle} size="28px" />
                      <Text fontSize="sm" color={muted}>All materials well stocked</Text>
                    </Flex>
                  ) : materials.filter(m => m.is_low_stock || Number(m.current_stock) <= 0).map((m) => {
                    const reorder = parseFloat(m.reorder_level) || 1;
                    const stock   = parseFloat(m.current_stock) || 0;
                    const pct     = reorder > 0 ? Math.min(100, Math.round((stock / (reorder * 1.5)) * 100)) : 0;
                    return (
                      <Box key={m.id} py={3} borderBottomWidth="1px" borderColor={border} _last={{ borderBottom: "none" }}>
                        <Flex justify="space-between" mb={1.5} align="center">
                          <HStack spacing={2}>
                            <MatAvatar mat={{ ...m, image_url: null }} />
                            <Box>
                              <Text fontSize="sm" fontWeight="600" color={nameColor}>{m.name}</Text>
                              <Text fontSize="xs" color={muted}>
                                Reorder at: {reorder.toFixed(2)} {m.unit}
                              </Text>
                            </Box>
                          </HStack>
                          <Box textAlign="right">
                            <Text fontSize="sm" fontWeight="700" color={Number(m.current_stock) <= 0 ? "red.500" : "orange.500"}>
                              {stock.toFixed(2)} {m.unit}
                            </Text>
                            <Button size="xs" colorScheme="green" variant="outline"
                              onClick={() => openMovement(m, "IN")} mt={0.5}>
                              Restock
                            </Button>
                          </Box>
                        </Flex>
                        <Progress value={pct}
                          colorScheme={pct === 0 ? "red" : pct < 30 ? "red" : "orange"}
                          size="xs" borderRadius="full" />
                      </Box>
                    );
                  })}
                </VStack>
              </SectionCard>

              {/* Expiry Alerts Panel */}
              <SectionCard title="Expiry Date Alerts" action={<Badge colorScheme="red" borderRadius="full">{expiringMats.length}</Badge>} noPadding>
                <VStack align="stretch" spacing={0} p={4}>
                  {expiringMats.length === 0 ? (
                    <Flex direction="column" align="center" py={6} gap={2}>
                      <Box as={FiCheckCircle} size="28px" color="green" />
                      <Text fontSize="sm" color={muted}>No expiry alerts in next 30 days</Text>
                    </Flex>
                  ) : expiringMats.map((m) => {
                    const d = daysUntilExpiry(m.expiry_date);
                    const isExpired = d !== null && d <= 0;
                    return (
                      <Flex key={m.id} align="center" justify="space-between" py={3}
                        borderBottomWidth="1px" borderColor={border} _last={{ borderBottom: "none" }}>
                        <HStack spacing={3}>
                          <MatAvatar mat={{ ...m, image_url: null }} />
                          <Box>
                            <Text fontSize="sm" fontWeight="600" color={nameColor}>{m.name}</Text>
                            <Text fontSize="xs" color={muted}>
                              {categoryLabel(m.category)} · {Number(m.current_stock).toFixed(2)} {m.unit}
                            </Text>
                          </Box>
                        </HStack>
                        <Box textAlign="right">
                          <Badge colorScheme={isExpired ? "red" : d <= 7 ? "red" : "orange"}
                            borderRadius="full" px={2}>
                            {isExpired ? "EXPIRED" : `${d}d left`}
                          </Badge>
                          <Text fontSize="10px" color={muted} mt={0.5}>{formatDate(m.expiry_date)}</Text>
                        </Box>
                      </Flex>
                    );
                  })}
                </VStack>
              </SectionCard>

              {/* Safety Stock Panel */}
              <SectionCard title="Safety Stock Monitoring" action={<Badge colorScheme="purple" borderRadius="full">{safetyBreaches.length}</Badge>} noPadding>
                <VStack align="stretch" spacing={0} p={4}>
                  {safetyBreaches.length === 0 ? (
                    <Flex direction="column" align="center" py={6} gap={2}>
                      <Box as={FiShield} size="28px" color="green" />
                      <Text fontSize="sm" color={muted}>All materials above safety stock level</Text>
                    </Flex>
                  ) : safetyBreaches.map((m) => {
                    const safety  = parseFloat(m.safety_stock) || 0;
                    const stock   = parseFloat(m.current_stock) || 0;
                    const pct     = safety > 0 ? Math.min(100, Math.round((stock / safety) * 100)) : 100;
                    return (
                      <Box key={m.id} py={3} borderBottomWidth="1px" borderColor={border} _last={{ borderBottom: "none" }}>
                        <Flex justify="space-between" mb={1.5} align="center">
                          <HStack spacing={2}>
                            <MatAvatar mat={{ ...m, image_url: null }} />
                            <Box>
                              <Text fontSize="sm" fontWeight="600" color={nameColor}>{m.name}</Text>
                              <Text fontSize="xs" color={muted}>Safety stock: {safety.toFixed(2)} {m.unit}</Text>
                            </Box>
                          </HStack>
                          <Text fontSize="sm" fontWeight="700" color="purple.500">
                            {stock.toFixed(2)} {m.unit}
                          </Text>
                        </Flex>
                        <Progress value={pct} colorScheme="purple" size="xs" borderRadius="full" />
                        <Text fontSize="10px" color={muted} mt={0.5}>{pct}% of safety level</Text>
                      </Box>
                    );
                  })}
                </VStack>
              </SectionCard>

              {/* Reorder Level Monitoring */}
              <SectionCard title="Reorder Level Monitoring" action={<Badge colorScheme="yellow" borderRadius="full">{lowStockCount}</Badge>} noPadding>
                <VStack align="stretch" spacing={0} maxH="340px" overflowY="auto" p={4}>
                  {materials.length === 0 ? (
                    <Flex justify="center" py={6}><Text fontSize="sm" color={muted}>No materials</Text></Flex>
                  ) : [...materials]
                    .sort((a, b) => {
                      const ra = parseFloat(a.reorder_level) || 0;
                      const sa = parseFloat(a.current_stock) || 0;
                      const rb = parseFloat(b.reorder_level) || 0;
                      const sb = parseFloat(b.current_stock) || 0;
                      const pa = ra > 0 ? sa / ra : 999;
                      const pb = rb > 0 ? sb / rb : 999;
                      return pa - pb;
                    })
                    .slice(0, 10)
                    .map((m) => {
                      const reorder = parseFloat(m.reorder_level) || 0;
                      const stock   = parseFloat(m.current_stock) || 0;
                      const pct     = reorder > 0 ? Math.min(100, Math.round((stock / (reorder * 2)) * 100)) : 80;
                      return (
                        <Box key={m.id} py={2.5} borderBottomWidth="1px" borderColor={border} _last={{ borderBottom: "none" }}>
                          <Flex justify="space-between" mb={1}>
                            <Text fontSize="sm" fontWeight="600" color={nameColor} noOfLines={1}>{m.name}</Text>
                            <Text fontSize="xs" color={m.is_low_stock ? "orange.500" : muted} fontWeight={m.is_low_stock ? "700" : "normal"}>
                              {stock.toFixed(1)} / {reorder.toFixed(1)} {m.unit}
                            </Text>
                          </Flex>
                          <Progress value={pct}
                            colorScheme={pct < 30 ? "red" : pct < 60 ? "orange" : "green"}
                            size="xs" borderRadius="full" />
                        </Box>
                      );
                    })}
                </VStack>
              </SectionCard>
            </SimpleGrid>
          </TabPanel>

          {/* ══ TRANSACTIONS TAB ═════════════════════════════════════════ */}
          <TabPanel p={0}>
            {/* Filters */}
            <Flex gap={3} wrap="wrap" align="center" mb={4}>
              <InputGroup maxW="280px" flex={1}>
                <InputLeftElement pointerEvents="none">
                  <Box as={FiSearch} color="gray.400" />
                </InputLeftElement>
                <Input placeholder="Search material or reason…" size="sm"
                  borderRadius="xl" bg={tableBg}
                  value={txnFilter.search}
                  onChange={(e) => setTxnFilter((f) => ({ ...f, search: e.target.value }))} />
              </InputGroup>
              <Select size="sm" maxW="160px" borderRadius="xl" bg={tableBg}
                value={txnFilter.type}
                onChange={(e) => setTxnFilter((f) => ({ ...f, type: e.target.value }))}>
                <option value="">All Types</option>
                {MOVEMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </Select>
              <Select size="sm" maxW="200px" borderRadius="xl" bg={tableBg}
                value={txnFilter.material}
                onChange={(e) => setTxnFilter((f) => ({ ...f, material: e.target.value }))}>
                <option value="">All Materials</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id.toString()}>{m.name}</option>
                ))}
              </Select>
              <Button size="sm" variant="ghost" leftIcon={<FiFilter />}
                onClick={() => setTxnFilter({ type: "", material: "", search: "" })}>
                Clear
              </Button>
            </Flex>

            {loadingTxns ? (
              <Flex justify="center" py={10}><Spinner color="green.500" /></Flex>
            ) : (
              <SectionCard noPadding>
                <TableContainer maxH="540px" overflowY="auto">
                  <Table variant="simple" size="sm">
                    <Thead bg={theadBg} position="sticky" top={0} zIndex={1}>
                      <Tr>
                        <Th color={thColor} pl={5}>Date</Th>
                        <Th color={thColor}>Material</Th>
                        <Th color={thColor}>Type</Th>
                        <Th color={thColor} isNumeric>Quantity</Th>
                        <Th color={thColor}>Reason</Th>
                        <Th color={thColor}>Recorded By</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredTxns.map((mv) => (
                        <Tr key={mv.id} _hover={{ bg: rowHover }}>
                          <Td pl={5} fontSize="sm">{mv.date}</Td>
                          <Td>
                            <Text fontSize="sm" fontWeight="600" color={nameColor}>{mv.material_name}</Text>
                            <Text fontSize="10px" color={muted}>{mv.material_unit}</Text>
                          </Td>
                          <Td><MovementTypeBadge type={mv.movement_type} /></Td>
                          <Td isNumeric>
                            <Text fontSize="sm" fontWeight="700"
                              color={mv.movement_type === "IN" ? "green.500" : mv.movement_type === "OUT" || mv.movement_type === "TRANSFER" ? "red.400" : "purple.500"}>
                              {mv.movement_type === "IN" ? "+" : mv.movement_type === "OUT" || mv.movement_type === "TRANSFER" ? "−" : "±"}
                              {Number(mv.quantity).toFixed(3)}
                            </Text>
                          </Td>
                          <Td maxW="260px">
                            <Text fontSize="sm" color={muted} noOfLines={2}>{mv.reason || "—"}</Text>
                          </Td>
                          <Td fontSize="sm" color={muted}>{mv.recorded_by_name || "—"}</Td>
                        </Tr>
                      ))}
                      {filteredTxns.length === 0 && (
                        <Tr>
                          <Td colSpan={6} py={14} textAlign="center">
                            <VStack spacing={2} color="gray.400">
                              <Box as={FiList} size="28px" />
                              <Text>No transactions found</Text>
                            </VStack>
                          </Td>
                        </Tr>
                      )}
                    </Tbody>
                  </Table>
                </TableContainer>
                {filteredTxns.length > 0 && (
                  <Flex bg={subBg} px={5} py={2.5} borderTopWidth="1px" borderColor={border}>
                    <Text fontSize="xs" color={muted}>{filteredTxns.length} transaction(s)</Text>
                  </Flex>
                )}
              </SectionCard>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      {/* ══ ADD / EDIT MATERIAL MODAL ════════════════════════════════════ */}
      <Modal isOpen={matModal.isOpen} onClose={matModal.onClose} size="lg" isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">{editing ? "Edit Material" : "Add Raw Material"}</ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            <VStack spacing={4} onKeyDown={(e) => {
              if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
                e.preventDefault();
                askConfirm(
                  editing ? "Save Changes" : "Add Material",
                  editing
                    ? `Save changes to "${form.name}"?`
                    : `Add "${form.name}" as a new raw material?`,
                  saveMaterial,
                  editing ? "Save Changes" : "Add Material",
                  "green"
                );
              }
            }}>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Photo</FormLabel>
                <ImageUploadField
                  preview={form.imagePreview}
                  onFile={(file) => {
                    const reader = new FileReader();
                    reader.onloadend = () =>
                      setForm((f) => ({ ...f, imageFile: file, imagePreview: reader.result }));
                    reader.readAsDataURL(file);
                  }}
                />
              </FormControl>

              <HStack spacing={3} w="full">
                <FormControl isRequired flex={2}>
                  <FormLabel fontSize="sm" fontWeight="600">Name</FormLabel>
                  <Input value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Cinnamon Bark" borderRadius="lg" />
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Category</FormLabel>
                  <Select value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    borderRadius="lg">
                    <option value="">— None —</option>
                    {CATEGORIES.slice(1).map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </Select>
                </FormControl>
              </HStack>

              <HStack spacing={3} w="full">
                <FormControl isRequired flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Unit</FormLabel>
                  <Select value={form.unit}
                    onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                    borderRadius="lg">
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </Select>
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Reorder Level</FormLabel>
                  <NumberInput value={form.reorder_level}
                    onChange={(val) => setForm((f) => ({ ...f, reorder_level: val }))} min={0}>
                    <NumberInputField placeholder="0" borderRadius="lg" />
                  </NumberInput>
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Safety Stock</FormLabel>
                  <NumberInput value={form.safety_stock}
                    onChange={(val) => setForm((f) => ({ ...f, safety_stock: val }))} min={0}>
                    <NumberInputField placeholder="0" borderRadius="lg" />
                  </NumberInput>
                </FormControl>
              </HStack>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">
                  Expiry Date
                  <Text as="span" fontSize="xs" color={muted} fontWeight="normal" ml={2}>
                    (optional — for batch-tracked materials)
                  </Text>
                </FormLabel>
                <Input type="date" value={form.expiry_date}
                  onChange={(e) => setForm((f) => ({ ...f, expiry_date: e.target.value }))}
                  borderRadius="lg" />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Description</FormLabel>
                <Textarea value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Optional notes about this material…"
                  rows={2} borderRadius="lg" resize="none" />
              </FormControl>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={matModal.onClose} borderRadius="lg">Cancel</Button>
            <Button colorScheme="green" borderRadius="lg"
              onClick={() => askConfirm(
                editing ? "Save Changes" : "Add Material",
                editing
                  ? `Save changes to "${form.name}"?`
                  : `Add "${form.name}" as a new raw material?`,
                saveMaterial,
                editing ? "Save Changes" : "Add Material",
                "green"
              )}>
              {editing ? "Save Changes" : "Add Material"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ RECORD MOVEMENT MODAL ═══════════════════════════════════════ */}
      <Modal isOpen={moveModal.isOpen} onClose={moveModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            <HStack spacing={3}>
              {movementTarget && <MatAvatar mat={movementTarget} />}
              <Box>
                <Text>Record Movement</Text>
                <Text fontSize="sm" color={muted} fontWeight="normal">{movementTarget?.name}</Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            <VStack spacing={4} onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const label = movement.movement_type === "IN" ? "Add Stock"
                  : movement.movement_type === "OUT" ? "Deduct Stock"
                  : movement.movement_type === "ADJUSTMENT" ? "Adjust Stock"
                  : "Record Transfer";
                const scheme = movement.movement_type === "IN" ? "green"
                  : movement.movement_type === "OUT" ? "red"
                  : movement.movement_type === "ADJUSTMENT" ? "purple" : "blue";
                askConfirm(
                  label,
                  `Record ${movement.quantity || 0} ${movementTarget?.unit} ${movement.movement_type.toLowerCase()} for "${movementTarget?.name}"?`,
                  saveMovement, label, scheme
                );
              }
            }}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Movement Type</FormLabel>
                <Select value={movement.movement_type}
                  onChange={(e) => setMovement((m) => ({ ...m, movement_type: e.target.value }))}
                  borderRadius="lg">
                  {MOVEMENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Select>
                {movement.movement_type && (
                  <Text fontSize="xs" color={muted} mt={1}>
                    {MOVEMENT_TYPES.find(t => t.value === movement.movement_type)?.hint}
                  </Text>
                )}
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">
                  {movement.movement_type === "ADJUSTMENT"
                    ? `New Actual Stock (${movementTarget?.unit})`
                    : `Quantity (${movementTarget?.unit})`}
                </FormLabel>
                <NumberInput value={movement.quantity}
                  onChange={(val) => setMovement((m) => ({ ...m, quantity: val }))} min={0}>
                  <NumberInputField placeholder="0.000" borderRadius="lg" />
                </NumberInput>
                {movementTarget && movement.movement_type !== "ADJUSTMENT" && (
                  <Text fontSize="xs" color={muted} mt={1}>
                    Current stock: <strong>{Number(movementTarget.current_stock).toFixed(3)} {movementTarget.unit}</strong>
                  </Text>
                )}
                {movementTarget && movement.movement_type === "ADJUSTMENT" && (
                  <Text fontSize="xs" color="purple.500" mt={1}>
                    Current: {Number(movementTarget.current_stock).toFixed(3)} {movementTarget.unit} →
                    New: {movement.quantity || 0} {movementTarget.unit}
                    {movement.quantity && (
                      <Text as="span" fontWeight="700" ml={1}>
                        (Δ {(parseFloat(movement.quantity || 0) - Number(movementTarget.current_stock)) >= 0 ? "+" : ""}
                        {(parseFloat(movement.quantity || 0) - Number(movementTarget.current_stock)).toFixed(3)})
                      </Text>
                    )}
                  </Text>
                )}
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Date</FormLabel>
                <Input type="date" value={movement.date}
                  onChange={(e) => setMovement((m) => ({ ...m, date: e.target.value }))}
                  borderRadius="lg" />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">
                  {movement.movement_type === "TRANSFER" ? "Source → Destination" : "Reason / Notes"}
                </FormLabel>
                <Input value={movement.reason}
                  onChange={(e) => setMovement((m) => ({ ...m, reason: e.target.value }))}
                  placeholder={
                    movement.movement_type === "IN" ? "e.g. Supplier delivery from ABC Co." :
                    movement.movement_type === "OUT" ? "e.g. Used in Batch #45" :
                    movement.movement_type === "ADJUSTMENT" ? "e.g. Monthly physical count" :
                    "e.g. Storage A → Production Floor"
                  }
                  borderRadius="lg" />
              </FormControl>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={moveModal.onClose} borderRadius="lg">Cancel</Button>
            <Button borderRadius="lg"
              colorScheme={
                movement.movement_type === "IN" ? "green"
                : movement.movement_type === "OUT" ? "red"
                : movement.movement_type === "ADJUSTMENT" ? "purple"
                : "blue"
              }
              onClick={() => {
                const label = movement.movement_type === "IN" ? "Add Stock"
                  : movement.movement_type === "OUT" ? "Deduct Stock"
                  : movement.movement_type === "ADJUSTMENT" ? "Adjust Stock"
                  : "Record Transfer";
                const scheme = movement.movement_type === "IN" ? "green"
                  : movement.movement_type === "OUT" ? "red"
                  : movement.movement_type === "ADJUSTMENT" ? "purple" : "blue";
                askConfirm(
                  label,
                  `Record ${movement.quantity || 0} ${movementTarget?.unit} ${movement.movement_type.toLowerCase()} for "${movementTarget?.name}"?`,
                  saveMovement, label, scheme
                );
              }}>
              {movement.movement_type === "IN" ? "Add Stock"
                : movement.movement_type === "OUT" ? "Deduct Stock"
                : movement.movement_type === "ADJUSTMENT" ? "Adjust Stock"
                : "Record Transfer"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ MOVEMENT HISTORY MODAL ══════════════════════════════════════ */}
      <Modal isOpen={histModal.isOpen} onClose={histModal.onClose} size="2xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            <HStack spacing={3}>
              {historyTarget && <MatAvatar mat={historyTarget} />}
              <Box>
                <Text>Movement History</Text>
                <Text fontSize="sm" color={muted} fontWeight="normal">{historyTarget?.name}</Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4} maxH="500px" overflowY="auto">
            {loadingHistory ? (
              <Flex justify="center" py={8}><Spinner color="green.500" /></Flex>
            ) : movementHistory.length === 0 ? (
              <Flex justify="center" align="center" direction="column" py={10} gap={2} color="gray.400">
                <Box as={FiList} size="32px" />
                <Text>No movements recorded yet.</Text>
              </Flex>
            ) : (
              <TableContainer>
                <Table size="sm" variant="simple">
                  <Thead bg={theadBg}>
                    <Tr>
                      <Th color={thColor}>Date</Th>
                      <Th color={thColor}>Type</Th>
                      <Th color={thColor} isNumeric>Quantity</Th>
                      <Th color={thColor} isNumeric>Balance After</Th>
                      <Th color={thColor}>Reason</Th>
                      <Th color={thColor}>By</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {withRunningBalance(movementHistory, Number(historyTarget?.current_stock)).map((mv) => (
                      <Tr key={mv.id} _hover={{ bg: rowHover }}>
                        <Td fontSize="sm">{mv.date}</Td>
                        <Td><MovementTypeBadge type={mv.movement_type} /></Td>
                        <Td isNumeric>
                          <Text fontSize="sm" fontWeight="600"
                            color={mv.movement_type === "IN" ? "green.500" : mv.movement_type === "OUT" || mv.movement_type === "TRANSFER" ? "red.400" : "purple.500"}>
                            {mv.movement_type === "IN" ? "+" : mv.movement_type === "OUT" || mv.movement_type === "TRANSFER" ? "−" : "±"}
                            {Number(mv.quantity).toFixed(3)}
                          </Text>
                        </Td>
                        <Td isNumeric>
                          <Text fontSize="sm" color={muted}>{Number(mv._balance).toFixed(3)}</Text>
                        </Td>
                        <Td maxW="200px">
                          <Text fontSize="xs" color={muted} noOfLines={2}>{mv.reason || "—"}</Text>
                        </Td>
                        <Td fontSize="xs" color={muted}>{mv.recorded_by_name || "—"}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" size="sm" leftIcon={<FiRepeat />}
              onClick={() => { moveModal.onOpen(); histModal.onClose(); }}>
              New Movement
            </Button>
            <Button onClick={histModal.onClose} borderRadius="lg">Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ DELETE CONFIRMATION ══════════════════════════════════════════ */}
      <AlertDialog isOpen={deleteDisc.isOpen} leastDestructiveRef={cancelRef} onClose={deleteDisc.onClose} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="2xl">
            <AlertDialogHeader fontWeight="700" fontSize="lg">Delete Material</AlertDialogHeader>
            <AlertDialogBody>
              <VStack align="start" spacing={3}>
                {toDelete && <MatAvatar mat={toDelete} />}
                <Text>
                  Permanently delete <strong>{toDelete?.name}</strong>? This will also remove all
                  movement history for this material. This action cannot be undone.
                </Text>
              </VStack>
            </AlertDialogBody>
            <AlertDialogFooter gap={2}>
              <Button ref={cancelRef} onClick={deleteDisc.onClose} borderRadius="lg">Cancel</Button>
              <Button colorScheme="red" isLoading={saving} onClick={doDelete} borderRadius="lg">
                Delete Material
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* ── Barcode Scanner ─────────────────────────────────────────── */}
      <BarcodeScanner isOpen={scannerOpen} onClose={() => setScannerOpen(false)}
        onScan={handleBarcodeScan} title="Scan Raw Material Barcode" />

      {/* ── Confirm Dialog ───────────────────────────────────────────── */}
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
