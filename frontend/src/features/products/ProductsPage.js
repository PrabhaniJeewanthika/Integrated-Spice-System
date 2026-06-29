import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import {
  Box, Flex, HStack, VStack, Text, Button, Image, Input,
  Icon, IconButton, Badge, Spinner,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, InputGroup, InputRightElement,
  AlertDialog, AlertDialogBody, AlertDialogFooter,
  AlertDialogHeader, AlertDialogContent, AlertDialogOverlay,
  FormControl, FormLabel, Select, Textarea, NumberInput, NumberInputField,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  SimpleGrid, Tooltip, useDisclosure, useColorModeValue,
  Divider, Progress, Center, Tag, TagLabel,
  Tabs, TabList, Tab, TabPanels, TabPanel,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiPlus, FiEdit2, FiTrash2, FiBookOpen, FiCamera, FiX,
  FiPackage, FiAlertTriangle, FiCheckCircle, FiAlertCircle,
  FiTrendingUp, FiBarChart2, FiList,
  FiChevronUp, FiChevronDown, FiMinus,
} from "react-icons/fi";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip as ReTooltip, Cell, LabelList,
} from "recharts";
import { productsApi } from "../../api/products";
import { rawMaterialsApi } from "../../api/rawMaterials";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";
import BarcodeScanner from "../../components/BarcodeScanner";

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
const UNITS = ["kg", "g", "packets", "bottles", "jars", "units"];

const CATEGORIES = [
  { value: "curry_powder", label: "Curry Powders",   color: "#355FB0", scheme: "yellow" },
  { value: "whole_spice",  label: "Whole Spices",    color: "#E65100", scheme: "orange" },
  { value: "chilli",       label: "Chilli Products", color: "#C62828", scheme: "red"    },
  { value: "herb",         label: "Herbs",           color: "#75B841", scheme: "green"  },
  { value: "seed",         label: "Seeds",           color: "#6A9F38", scheme: "orange" },
  { value: "blend",        label: "Spice Blends",    color: "#7B1FA2", scheme: "purple" },
  { value: "other",        label: "Other",           color: "#546E7A", scheme: "gray"   },
];
const CAT_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.value, c]));

const AVAIL_CONFIG = {
  available:    { label: "Available",    scheme: "green",  icon: FiCheckCircle   },
  low_stock:    { label: "Low Stock",    scheme: "orange", icon: FiAlertTriangle },
  out_of_stock: { label: "Out of Stock", scheme: "red",    icon: FiAlertCircle   },
};

const EMPTY_FORM = {
  name: "", barcode: "", category: "other", unit: "packets",
  description: "", selling_price: "", cost_price: "", min_stock_level: "",
};
const EMPTY_RECIPE = { material: "", quantity_per_unit: "" };

const CARD_COLORS = {
  P001: "#E53E3E", P002: "#DD6B20", P003: "#D69E2E", P004: "#38A169",
  P005: "#2F855A", P006: "#C05621", P007: "#355FB0", P008: "#2D3748",
};

const BAR_COLORS = ["#75B841","#355FB0","#E65100","#3F51B5","#7B1FA2","#C62828","#6E3710","#F57F17"];

function getAvailStatus(p) {
  const stock = parseFloat(p.current_stock);
  const min   = parseFloat(p.min_stock_level || 0);
  if (stock <= 0) return "out_of_stock";
  if (min > 0 && stock <= min) return "low_stock";
  return "available";
}

// ── Recharts tooltip ──────────────────────────────────────────────────────────
function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <Box bg="white" border="1px solid" borderColor="gray.200" borderRadius="10px"
      px={3} py={2} shadow="md" fontSize="12px">
      <Text fontWeight="700" mb={1}>{label}</Text>
      {payload.map((p) => (
        <Text key={p.dataKey} color={p.color}>
          {p.name}: <strong>{typeof p.value === "number" ? p.value.toFixed(2) : p.value}</strong>
        </Text>
      ))}
    </Box>
  );
}

// ── KPI card (module-level, no hooks) ─────────────────────────────────────────
function KpiCard({ label, value, sub, color, icon, cardBg, borderColor }) {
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

// ── Product card (module-level, no hooks) ─────────────────────────────────────
function ProductCard({ prod, onEdit, onRecipe, onUploadImage, onDelete, cardBg, borderColor }) {
  const accent = CARD_COLORS[prod.barcode] || CAT_MAP[prod.category]?.color || "#75B841";
  const avail  = AVAIL_CONFIG[getAvailStatus(prod)];
  const margin = prod.profit_margin;

  return (
    <Box bg={cardBg} borderRadius="xl" boxShadow="sm" overflow="hidden"
      border="1px solid" borderColor={borderColor}
      _hover={{ boxShadow: "md", transform: "translateY(-2px)", borderColor: accent }}
      transition="all 0.18s">
      {/* Image */}
      <Box position="relative" h="148px" bg="gray.50" overflow="hidden">
        {prod.image_url ? (
          <Image src={prod.image_url} alt={prod.name} w="full" h="full" objectFit="cover" />
        ) : (
          <Flex h="full" align="center" justify="center" bg={accent + "14"}>
            <Icon as={FiPackage} boxSize={10} color={accent} opacity={0.55} />
          </Flex>
        )}
        <Badge position="absolute" top={2} left={2} bg={accent} color="white"
          fontSize="xs" px={2} borderRadius="md">{prod.barcode || "—"}</Badge>
        <Tooltip label="Upload image" placement="top">
          <IconButton icon={<FiCamera />} size="xs" position="absolute" bottom={2} right={2}
            bg="white" color="gray.600" boxShadow="sm" borderRadius="full"
            _hover={{ bg: accent, color: "white" }}
            onClick={(e) => { e.stopPropagation(); onUploadImage(prod); }}
            aria-label="Upload image" />
        </Tooltip>
      </Box>

      {/* Info */}
      <Box p={3}>
        <Flex justify="space-between" align="flex-start" gap={1}>
          <Text fontWeight="700" fontSize="sm" noOfLines={1} flex="1">{prod.name}</Text>
          <Badge colorScheme={CAT_MAP[prod.category]?.scheme || "gray"}
            fontSize="9px" px={1.5} borderRadius="full">
            {CAT_MAP[prod.category]?.label || prod.category}
          </Badge>
        </Flex>
        <HStack justify="space-between" mt={1}>
          <Text fontSize="xs" color="gray.400" textTransform="uppercase" letterSpacing="wide">{prod.unit}</Text>
          <Badge colorScheme={avail.scheme} fontSize="xs" borderRadius="full" px={2}>
            {Number(prod.current_stock).toFixed(0)} {prod.unit}
          </Badge>
        </HStack>
        <HStack mt={2} spacing={2} fontSize="11px">
          {prod.selling_price > 0 && (
            <Text fontWeight="600" color="gray.600">LKR {Number(prod.selling_price).toFixed(2)}</Text>
          )}
          {margin != null && (
            <Tag size="sm" colorScheme={margin >= 30 ? "green" : margin >= 15 ? "yellow" : "red"}
              borderRadius="full" fontSize="10px" px={2} h="18px">
              <TagLabel>{margin}% margin</TagLabel>
            </Tag>
          )}
        </HStack>
      </Box>

      {/* Actions */}
      <HStack px={3} pb={2} justify="flex-end" spacing={1}
        borderTop="1px solid" borderColor="gray.100" pt={2}>
        <Tooltip label="Manage Recipe (BOM)">
          <IconButton icon={<FiBookOpen />} size="xs" variant="ghost" colorScheme="blue"
            onClick={(e) => { e.stopPropagation(); onRecipe(prod); }} aria-label="Recipe" />
        </Tooltip>
        <Tooltip label="Edit product">
          <IconButton icon={<FiEdit2 />} size="xs" variant="ghost" colorScheme="gray"
            onClick={(e) => { e.stopPropagation(); onEdit(prod); }} aria-label="Edit" />
        </Tooltip>
        <Tooltip label="Delete product">
          <IconButton icon={<FiTrash2 />} size="xs" variant="ghost" colorScheme="red"
            onClick={(e) => { e.stopPropagation(); onDelete(prod); }} aria-label="Delete" />
        </Tooltip>
      </HStack>
    </Box>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ProductsPage() {
  // ── Color mode values (ALL pre-declared — never inside map/ternary) ─────────
  const cardBg         = useColorModeValue("white", "#1E293B");
  const borderColor    = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg      = useColorModeValue("gray.50", "#0F172A");
  const hoverBg        = useColorModeValue("gray.50", "gray.750");
  const textMuted      = useColorModeValue("gray.500", "gray.400");
  const tabBorderColor = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");
  const inputBg        = useColorModeValue("white", "#0D1A2D");

  // ── State ────────────────────────────────────────────────────────────────────
  const [products,     setProducts]    = useState([]);
  const [allMaterials, setAllMaterials] = useState([]);
  const [perfData,     setPerfData]    = useState(null);
  const [loading,      setLoading]     = useState(true);
  const [perfLoading,  setPerfLoading] = useState(false);
  const [saving,       setSaving]      = useState(false);
  const [activeTab,    setActiveTab]   = useState(0);
  const [perfDays,     setPerfDays]    = useState(30);

  // Catalog filters
  const [search,    setSearch]    = useState("");
  const [catFilter, setCatFilter] = useState("all");

  // Form / editing
  const [editing,      setEditing]      = useState(null);
  const [form,         setForm]         = useState(EMPTY_FORM);
  const [imageFile,    setImageFile]    = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Recipe
  const [recipeTarget, setRecipeTarget] = useState(null);
  const [newItem,      setNewItem]      = useState(EMPTY_RECIPE);

  // Image upload
  const [uploadTarget, setUploadTarget] = useState(null);
  const [uploading,    setUploading]    = useState(false);

  // Delete
  const [deleteTarget,  setDeleteTarget]  = useState(null);
  const [forceBlocked,  setForceBlocked]  = useState(null); // { orders_count, batches_count }

  // Stock adjust
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjType,      setAdjType]      = useState("add");
  const [adjAmount,    setAdjAmount]    = useState("");

  // Reports sorting
  const [sortKey, setSortKey] = useState("total_revenue");
  const [sortAsc, setSortAsc] = useState(false);

  const fileInputRef    = useRef(null);
  const uploadFileRef   = useRef(null);
  const deleteCancelRef = useRef();

  const [scannerOpen, setScannerOpen] = useState(false);

  const prodModal    = useDisclosure();
  const recipeModal  = useDisclosure();
  const imageModal   = useDisclosure();
  const deleteDialog = useDisclosure();
  const adjustModal  = useDisclosure();
  const confirmDisc  = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const toast        = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() {
    confirmDisc.onClose();
    confirmState?.action();
  }

  const matStockMap = useMemo(() => {
    const m = {};
    for (const mat of allMaterials) m[mat.id] = parseFloat(mat.current_stock) || 0;
    return m;
  }, [allMaterials]);

  // ── Data loading ─────────────────────────────────────────────────────────────
  const loadProducts = useCallback(async () => {
    try {
      const [pRes, mRes] = await Promise.all([productsApi.list(), rawMaterialsApi.list()]);
      setProducts(pRes.data);
      setAllMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadPerformance = useCallback(async () => {
    setPerfLoading(true);
    setPerfData(null);
    try {
      const { data } = await productsApi.performance(perfDays);
      setPerfData(data);
    } catch {
      toast({ title: "Failed to load performance data", status: "error", duration: 3000 });
    } finally {
      setPerfLoading(false);
    }
  }, [perfDays, toast]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  useEffect(() => {
    if (activeTab === 2 || activeTab === 3) loadPerformance();
  }, [activeTab, perfDays]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived data ──────────────────────────────────────────────────────────────
  const filteredProducts = useMemo(() => {
    let list = products;
    if (catFilter !== "all") list = list.filter((p) => p.category === catFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.barcode || "").toLowerCase().includes(q));
    }
    return list;
  }, [products, catFilter, search]);

  const inventorySummary = useMemo(() => ({
    available:   products.filter((p) => getAvailStatus(p) === "available"),
    lowStock:    products.filter((p) => getAvailStatus(p) === "low_stock"),
    outOfStock:  products.filter((p) => getAvailStatus(p) === "out_of_stock"),
  }), [products]);

  const sortedReports = useMemo(() => {
    if (!perfData?.products) return [];
    return [...perfData.products].sort((a, b) => {
      const av = a[sortKey] ?? 0;
      const bv = b[sortKey] ?? 0;
      return sortAsc ? av - bv : bv - av;
    });
  }, [perfData, sortKey, sortAsc]);

  function toggleSort(key) {
    if (sortKey === key) setSortAsc((a) => !a);
    else { setSortKey(key); setSortAsc(false); }
  }

  // ── Product CRUD ──────────────────────────────────────────────────────────────
  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setImageFile(null);
    setImagePreview(null);
    prodModal.onOpen();
  }

  function openEdit(prod) {
    setEditing(prod);
    setForm({
      name:            prod.name,
      barcode:         prod.barcode || "",
      category:        prod.category || "other",
      unit:            prod.unit,
      description:     prod.description || "",
      selling_price:   prod.selling_price || "",
      cost_price:      prod.cost_price || "",
      min_stock_level: prod.min_stock_level || "",
    });
    setImageFile(null);
    setImagePreview(prod.image_url || null);
    prodModal.onOpen();
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function saveProduct() {
    setSaving(true);
    try {
      const payload = {
        ...form,
        barcode:         form.barcode || null,
        selling_price:   form.selling_price || 0,
        cost_price:      form.cost_price || 0,
        min_stock_level: form.min_stock_level || 0,
      };
      let saved;
      if (editing) {
        const { data } = await productsApi.update(editing.id, payload);
        saved = data;
        toast({ title: "Product updated", status: "success", duration: 2000 });
      } else {
        const { data } = await productsApi.create(payload);
        saved = data;
        toast({ title: "Product created", status: "success", duration: 2000 });
      }
      if (imageFile && saved?.id) await productsApi.uploadImage(saved.id, imageFile);
      prodModal.onClose();
      loadProducts();
    } catch (err) {
      toast({ title: drfError(err, "Save failed"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  function openDelete(prod) {
    setDeleteTarget(prod);
    setForceBlocked(null);
    deleteDialog.onOpen();
  }

  async function confirmDelete() {
    setSaving(true);
    try {
      await productsApi.remove(deleteTarget.id);
      toast({ title: `"${deleteTarget.name}" deleted`, status: "info", duration: 2000 });
      deleteDialog.onClose();
      loadProducts();
    } catch (err) {
      if (err?.response?.status === 409) {
        const d = err.response.data;
        setForceBlocked({ orders_count: d.orders_count || 0, batches_count: d.batches_count || 0 });
      } else {
        toast({ title: drfError(err, "Failed to delete product"), status: "error", duration: 4000, isClosable: true });
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmForceDelete() {
    setSaving(true);
    try {
      await productsApi.forceRemove(deleteTarget.id);
      toast({ title: `"${deleteTarget.name}" and all related records deleted`, status: "info", duration: 3000 });
      deleteDialog.onClose();
      setForceBlocked(null);
      loadProducts();
    } catch (err) {
      toast({ title: drfError(err, "Force delete failed"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  // ── Image upload ──────────────────────────────────────────────────────────────
  function openImageUpload(prod) {
    setUploadTarget(prod);
    setImageFile(null);
    setImagePreview(null);
    imageModal.onOpen();
  }

  function handleUploadFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function saveUploadedImage() {
    if (!imageFile || !uploadTarget) return;
    setUploading(true);
    try {
      await productsApi.uploadImage(uploadTarget.id, imageFile);
      toast({ title: `Image updated for ${uploadTarget.name}`, status: "success", duration: 2000 });
      imageModal.onClose();
      loadProducts();
    } catch {
      toast({ title: "Image upload failed", status: "error", duration: 3000 });
    } finally {
      setUploading(false);
    }
  }

  // ── Recipe (BOM) ──────────────────────────────────────────────────────────────
  function openRecipe(prod) {
    setRecipeTarget(prod);
    setNewItem(EMPTY_RECIPE);
    recipeModal.onOpen();
  }

  async function addRecipeItem() {
    if (!newItem.material || !newItem.quantity_per_unit) return;
    setSaving(true);
    try {
      await productsApi.addRecipeItem(recipeTarget.id, newItem);
      toast({ title: "Ingredient added", status: "success", duration: 2000 });
      setNewItem(EMPTY_RECIPE);
      const { data } = await productsApi.list();
      setProducts(data);
      setRecipeTarget(data.find((p) => p.id === recipeTarget.id));
    } catch (err) {
      toast({ title: drfError(err, "Failed to add ingredient"), status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  async function removeRecipeItem(itemId) {
    try {
      await productsApi.deleteRecipeItem(recipeTarget.id, itemId);
      toast({ title: "Ingredient removed", status: "info", duration: 2000 });
      const { data } = await productsApi.list();
      setProducts(data);
      setRecipeTarget(data.find((p) => p.id === recipeTarget.id));
    } catch {
      toast({ title: "Failed to remove ingredient", status: "error", duration: 3000 });
    }
  }

  // ── Stock adjustment ──────────────────────────────────────────────────────────
  function openAdjust(prod) {
    setAdjustTarget(prod);
    setAdjType("add");
    setAdjAmount("");
    adjustModal.onOpen();
  }

  async function submitAdjust() {
    const num = parseFloat(adjAmount);
    if (isNaN(num) || num <= 0) {
      toast({ title: "Enter a valid positive amount", status: "warning", duration: 2000 });
      return;
    }
    setSaving(true);
    try {
      const signedAmount = adjType === "add" ? num : -num;
      await productsApi.adjustStock(adjustTarget.id, { amount: signedAmount });
      toast({ title: `Stock ${adjType === "add" ? "increased" : "decreased"} by ${num} ${adjustTarget.unit}`, status: "success", duration: 2000 });
      adjustModal.onClose();
      loadProducts();
    } catch (err) {
      toast({ title: drfError(err, "Adjustment failed"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  // ── Loading ───────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Flex justify="center" align="center" minH="200px" direction="column" gap={3}>
        <Spinner size="xl" color="blue.500" thickness="3px" />
        <Text color="gray.400" fontSize="sm">Loading products…</Text>
      </Flex>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <VStack align="stretch" spacing={6}>

      <PageHeader
        title="Product Management"
        description="Manage finished products, recipes, pricing, and performance"
      >
        <Button leftIcon={<FiPlus />} colorScheme="blue" borderRadius="10px" fontWeight="700"
          onClick={openAdd}>Add Product</Button>
      </PageHeader>

      {/* Tabs */}
      <Tabs index={activeTab} onChange={setActiveTab} isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorderColor}>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiPackage} mr={2} />Catalog</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiBarChart2} mr={2} />Inventory</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiTrendingUp} mr={2} />Performance</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiList} mr={2} />Reports</Tab>
        </TabList>

        <TabPanels>

          {/* ── Tab 1: Catalog ──────────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Flex gap={3} mb={5} wrap="wrap" align="center">
              <Input value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products…" borderRadius="10px" maxW="260px"
                bg={inputBg} fontSize="sm" />
              <HStack spacing={2} wrap="wrap">
                <Button size="sm" borderRadius="full" fontWeight="600"
                  colorScheme={catFilter === "all" ? "blue" : "gray"}
                  variant={catFilter === "all" ? "solid" : "outline"}
                  onClick={() => setCatFilter("all")}>All</Button>
                {CATEGORIES.map((c) => (
                  <Button key={c.value} size="sm" borderRadius="full" fontWeight="600"
                    bg={catFilter === c.value ? c.color : undefined}
                    color={catFilter === c.value ? "white" : undefined}
                    variant={catFilter === c.value ? "solid" : "outline"}
                    borderColor={catFilter === c.value ? c.color : "gray.200"}
                    onClick={() => setCatFilter(catFilter === c.value ? "all" : c.value)}>
                    {c.label}
                  </Button>
                ))}
              </HStack>
            </Flex>

            {filteredProducts.length === 0 ? (
              <Center py={16} flexDirection="column" gap={3} color="gray.400">
                <Icon as={FiPackage} boxSize={10} />
                <Text>{products.length === 0
                  ? "No products yet. Click \"Add Product\" to get started."
                  : "No products match your filter."}</Text>
              </Center>
            ) : (
              <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4, xl: 5 }} spacing={4}>
                {filteredProducts.map((prod) => (
                  <ProductCard key={prod.id} prod={prod}
                    onEdit={openEdit} onRecipe={openRecipe}
                    onUploadImage={openImageUpload} onDelete={openDelete}
                    cardBg={cardBg} borderColor={borderColor} />
                ))}
              </SimpleGrid>
            )}
          </TabPanel>

          {/* ── Tab 2: Inventory ────────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
              <KpiCard label="Total Products"  value={products.length}
                sub="In catalog" color="#1E293B" icon={FiPackage}
                cardBg={cardBg} borderColor={borderColor} />
              <KpiCard label="Available"       value={inventorySummary.available.length}
                sub="Above min level" color="#75B841" icon={FiCheckCircle}
                cardBg={cardBg} borderColor={borderColor} />
              <KpiCard label="Low Stock"       value={inventorySummary.lowStock.length}
                sub="At or below min level" color="#E65100" icon={FiAlertTriangle}
                cardBg={cardBg} borderColor={borderColor} />
              <KpiCard label="Out of Stock"    value={inventorySummary.outOfStock.length}
                sub="Zero stock" color="#C62828" icon={FiAlertCircle}
                cardBg={cardBg} borderColor={borderColor} />
            </SimpleGrid>

            <SectionCard title="Finished Product Stock Levels" action={<Badge colorScheme="gray" borderRadius="full" px={3}>{products.length} products</Badge>} noPadding>
              <TableContainer>
                <Table variant="simple" size="sm">
                  <Thead>
                    <Tr bg={subduedBg}>
                      <Th>Product</Th>
                      <Th>Category</Th>
                      <Th isNumeric>Current Stock</Th>
                      <Th isNumeric>Min Level</Th>
                      <Th>Availability</Th>
                      <Th isNumeric>Price (LKR)</Th>
                      <Th>Action</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {[...products]
                      .sort((a, b) => {
                        const order = { out_of_stock: 0, low_stock: 1, available: 2 };
                        return order[getAvailStatus(a)] - order[getAvailStatus(b)];
                      })
                      .map((p) => {
                        const avail = AVAIL_CONFIG[getAvailStatus(p)];
                        const stock = parseFloat(p.current_stock);
                        const min   = parseFloat(p.min_stock_level || 0);
                        const pct   = min > 0 ? Math.min((stock / min) * 100, 100) : 100;
                        return (
                          <Tr key={p.id} _hover={{ bg: hoverBg }}>
                            <Td>
                              <VStack align="flex-start" spacing={0}>
                                <Text fontSize="13px" fontWeight="600">{p.name}</Text>
                                <Text fontSize="11px" color={textMuted} fontFamily="mono">{p.barcode || "—"}</Text>
                              </VStack>
                            </Td>
                            <Td>
                              <Badge colorScheme={CAT_MAP[p.category]?.scheme || "gray"}
                                fontSize="10px" borderRadius="full" px={2}>
                                {CAT_MAP[p.category]?.label || p.category}
                              </Badge>
                            </Td>
                            <Td isNumeric>
                              <VStack align="flex-end" spacing={1}>
                                <Text fontSize="13px" fontWeight="700">{stock.toFixed(0)} {p.unit}</Text>
                                {min > 0 && (
                                  <Progress value={pct} size="xs" w="60px" borderRadius="full"
                                    colorScheme={getAvailStatus(p) === "available" ? "green" : getAvailStatus(p) === "low_stock" ? "orange" : "red"} />
                                )}
                              </VStack>
                            </Td>
                            <Td isNumeric>
                              <Text fontSize="13px" color={textMuted}>{min > 0 ? `${min.toFixed(0)} ${p.unit}` : "—"}</Text>
                            </Td>
                            <Td>
                              <Badge colorScheme={avail.scheme} fontSize="10px" borderRadius="full" px={2}>
                                <HStack spacing={1}>
                                  <Icon as={avail.icon} fontSize="10px" />
                                  <Text>{avail.label}</Text>
                                </HStack>
                              </Badge>
                            </Td>
                            <Td isNumeric>
                              <Text fontSize="13px">{p.selling_price > 0 ? Number(p.selling_price).toFixed(2) : "—"}</Text>
                            </Td>
                            <Td>
                              <Button size="xs" variant="outline" colorScheme="blue"
                                borderRadius="8px" onClick={() => openAdjust(p)}>
                                Adjust
                              </Button>
                            </Td>
                          </Tr>
                        );
                      })}
                  </Tbody>
                </Table>
              </TableContainer>
            </SectionCard>
          </TabPanel>

          {/* ── Tab 3: Performance ──────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Flex justify="space-between" align="center" mb={5} wrap="wrap" gap={3}>
              <Text fontWeight="700" fontSize="sm">Product Movement Analysis</Text>
              <HStack spacing={2}>
                <Text fontSize="12px" color={textMuted}>Period:</Text>
                {[30, 60, 90].map((d) => (
                  <Button key={d} size="sm" borderRadius="full" fontWeight="600"
                    colorScheme={perfDays === d ? "blue" : "gray"}
                    variant={perfDays === d ? "solid" : "outline"}
                    onClick={() => setPerfDays(d)}>{d} days</Button>
                ))}
              </HStack>
            </Flex>

            {perfLoading ? (
              <Flex justify="center" py={16} direction="column" align="center" gap={3}>
                <Spinner size="lg" color="blue.400" />
                <Text color="gray.400" fontSize="sm">Loading performance data…</Text>
              </Flex>
            ) : !perfData ? null : (
              <VStack align="stretch" spacing={6}>
                {/* KPIs */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                  <KpiCard label="Total Revenue" icon={FiTrendingUp} color="#75B841"
                    value={`LKR ${Number(perfData.summary.total_revenue).toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
                    sub={`Last ${perfDays} days`} cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Units Sold" icon={FiPackage} color="#3F51B5"
                    value={Number(perfData.summary.total_units_sold).toFixed(0)}
                    sub={`Last ${perfDays} days`} cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Active Products" icon={FiCheckCircle} color="#E65100"
                    value={perfData.summary.active_products}
                    sub="Sold at least once" cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Avg Margin" icon={FiBarChart2} color="#7B1FA2"
                    value={`${perfData.summary.avg_margin}%`}
                    sub="Across all products" cardBg={cardBg} borderColor={borderColor} />
                </SimpleGrid>

                {/* Fast movers chart */}
                <SectionCard title="Fast Moving Products" action={<Badge colorScheme="green" fontSize="10px" borderRadius="full">High Velocity</Badge>} subtitle={`Top 8 by sales velocity (units/day, last ${perfDays} days)`}>

                  {perfData.fast_movers.every((p) => p.velocity === 0) ? (
                    <Flex justify="center" py={8} color={textMuted}>
                      <Text fontSize="sm">No sales in the last {perfDays} days.</Text>
                    </Flex>
                  ) : (
                    <ResponsiveContainer width="100%" height={Math.max(220, perfData.fast_movers.length * 38)}>
                      <BarChart layout="vertical"
                        data={perfData.fast_movers.map((p) => ({
                          name: p.name.length > 18 ? p.name.slice(0, 16) + "…" : p.name,
                          velocity: p.velocity,
                          units: p.recent_units,
                        }))}
                        margin={{ top: 5, right: 50, left: 110, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#D1D5DB" />
                        <XAxis type="number" tick={{ fontSize: 11 }} unit=" u/d" />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={110} />
                        <ReTooltip content={<ChartTip />} />
                        <Bar dataKey="velocity" name="Velocity (u/day)" radius={[0, 4, 4, 0]}>
                          <LabelList dataKey="velocity" position="right" fontSize={10}
                            formatter={(v) => v.toFixed(2)} />
                          {perfData.fast_movers.map((_, i) => (
                            <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </SectionCard>

                {/* Revenue chart */}
                <SectionCard title="Top Products by Revenue" subtitle="All-time revenue from fulfilled orders">

                  {perfData.top_revenue.every((p) => p.total_revenue === 0) ? (
                    <Flex justify="center" py={8} color={textMuted}>
                      <Text fontSize="sm">No fulfilled orders recorded yet.</Text>
                    </Flex>
                  ) : (
                    <ResponsiveContainer width="100%" height={Math.max(220, perfData.top_revenue.length * 38)}>
                      <BarChart layout="vertical"
                        data={perfData.top_revenue.map((p) => ({
                          name: p.name.length > 18 ? p.name.slice(0, 16) + "…" : p.name,
                          revenue: p.total_revenue,
                        }))}
                        margin={{ top: 5, right: 50, left: 110, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#D1D5DB" />
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={110} />
                        <ReTooltip content={<ChartTip />} />
                        <Bar dataKey="revenue" name="Revenue (LKR)" radius={[0, 4, 4, 0]}>
                          <LabelList dataKey="revenue" position="right" fontSize={10}
                            formatter={(v) => v > 0 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : ""} />
                          {perfData.top_revenue.map((_, i) => (
                            <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </SectionCard>

                {/* Slow movers */}
                <SectionCard title="Slow / Stagnant Products" action={<Badge colorScheme="orange" fontSize="10px" borderRadius="full">Low Activity</Badge>} noPadding>
                  <TableContainer>
                    <Table variant="simple" size="sm">
                      <Thead>
                        <Tr bg={subduedBg}>
                          <Th>Product</Th>
                          <Th>Category</Th>
                          <Th isNumeric>Stock</Th>
                          <Th isNumeric>Sold ({perfDays}d)</Th>
                          <Th>Last Order</Th>
                          <Th isNumeric>Margin</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {perfData.slow_movers.map((p) => (
                          <Tr key={p.id} _hover={{ bg: hoverBg }}>
                            <Td>
                              <Text fontSize="13px" fontWeight="600">{p.name}</Text>
                            </Td>
                            <Td>
                              <Badge colorScheme={CAT_MAP[p.category]?.scheme || "gray"}
                                fontSize="10px" borderRadius="full" px={2}>
                                {CAT_MAP[p.category]?.label || p.category}
                              </Badge>
                            </Td>
                            <Td isNumeric fontSize="sm">{Number(p.current_stock).toFixed(0)} {p.unit}</Td>
                            <Td isNumeric>
                              <Text fontSize="sm" fontWeight="700"
                                color={p.recent_units === 0 ? "red.500" : "orange.500"}>
                                {p.recent_units.toFixed(0)}
                              </Text>
                            </Td>
                            <Td>
                              <Text fontSize="12px" color={textMuted}>
                                {p.last_order_date
                                  ? new Date(p.last_order_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                                  : "Never"}
                              </Text>
                            </Td>
                            <Td isNumeric>
                              {p.profit_margin != null
                                ? <Text fontSize="sm" fontWeight="700"
                                    color={p.profit_margin >= 30 ? "green.600" : "orange.500"}>
                                    {p.profit_margin}%
                                  </Text>
                                : <Text color="gray.400">—</Text>}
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

          {/* ── Tab 4: Reports ──────────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={3}>
              <Text fontWeight="700" fontSize="sm">Product Performance Report</Text>
              <HStack spacing={2}>
                <Text fontSize="12px" color={textMuted}>Period:</Text>
                {[30, 60, 90].map((d) => (
                  <Button key={d} size="sm" borderRadius="full" fontWeight="600"
                    colorScheme={perfDays === d ? "blue" : "gray"}
                    variant={perfDays === d ? "solid" : "outline"}
                    onClick={() => setPerfDays(d)}>{d} days</Button>
                ))}
              </HStack>
            </Flex>

            {perfLoading ? (
              <Flex justify="center" py={12} direction="column" align="center" gap={3}>
                <Spinner size="lg" color="blue.400" />
                <Text color="gray.400" fontSize="sm">Generating report…</Text>
              </Flex>
            ) : !perfData ? null : (
              <SectionCard noPadding>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead>
                      <Tr bg={subduedBg}>
                        <Th>Product</Th>
                        <Th>Category</Th>
                        <Th isNumeric>Stock</Th>
                        <Th isNumeric cursor="pointer" _hover={{ color: "blue.500" }}
                          onClick={() => toggleSort("selling_price")}>
                          <HStack justify="flex-end" spacing={1}>
                            <Text>Price</Text>
                            <Icon as={sortKey === "selling_price" ? (sortAsc ? FiChevronUp : FiChevronDown) : FiMinus} fontSize="11px" />
                          </HStack>
                        </Th>
                        <Th isNumeric cursor="pointer" _hover={{ color: "blue.500" }}
                          onClick={() => toggleSort("profit_margin")}>
                          <HStack justify="flex-end" spacing={1}>
                            <Text>Margin</Text>
                            <Icon as={sortKey === "profit_margin" ? (sortAsc ? FiChevronUp : FiChevronDown) : FiMinus} fontSize="11px" />
                          </HStack>
                        </Th>
                        <Th isNumeric cursor="pointer" _hover={{ color: "blue.500" }}
                          onClick={() => toggleSort("recent_units")}>
                          <HStack justify="flex-end" spacing={1}>
                            <Text>Sold ({perfDays}d)</Text>
                            <Icon as={sortKey === "recent_units" ? (sortAsc ? FiChevronUp : FiChevronDown) : FiMinus} fontSize="11px" />
                          </HStack>
                        </Th>
                        <Th isNumeric cursor="pointer" _hover={{ color: "blue.500" }}
                          onClick={() => toggleSort("total_revenue")}>
                          <HStack justify="flex-end" spacing={1}>
                            <Text>Revenue</Text>
                            <Icon as={sortKey === "total_revenue" ? (sortAsc ? FiChevronUp : FiChevronDown) : FiMinus} fontSize="11px" />
                          </HStack>
                        </Th>
                        <Th isNumeric cursor="pointer" _hover={{ color: "blue.500" }}
                          onClick={() => toggleSort("velocity")}>
                          <HStack justify="flex-end" spacing={1}>
                            <Text>Velocity</Text>
                            <Icon as={sortKey === "velocity" ? (sortAsc ? FiChevronUp : FiChevronDown) : FiMinus} fontSize="11px" />
                          </HStack>
                        </Th>
                        <Th>Last Order</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {sortedReports.map((p) => {
                        const m      = p.profit_margin;
                        const mClr   = m == null ? "gray.400" : m >= 30 ? "green.600" : m >= 15 ? "orange.500" : "red.500";
                        const velClr = p.velocity > 0.5 ? "green.600" : p.velocity > 0 ? "orange.500" : "red.400";
                        return (
                          <Tr key={p.id} _hover={{ bg: hoverBg }}>
                            <Td>
                              <VStack align="flex-start" spacing={0}>
                                <Text fontSize="13px" fontWeight="600">{p.name}</Text>
                                <Text fontSize="10px" color={textMuted} fontFamily="mono">{p.barcode || "—"}</Text>
                              </VStack>
                            </Td>
                            <Td>
                              <Badge colorScheme={CAT_MAP[p.category]?.scheme || "gray"}
                                fontSize="10px" borderRadius="full" px={2}>
                                {CAT_MAP[p.category]?.label || p.category}
                              </Badge>
                            </Td>
                            <Td isNumeric fontSize="sm">{Number(p.current_stock).toFixed(0)} {p.unit}</Td>
                            <Td isNumeric fontSize="sm">{p.selling_price > 0 ? Number(p.selling_price).toFixed(2) : "—"}</Td>
                            <Td isNumeric>
                              {m != null
                                ? <Text fontSize="sm" fontWeight="700" color={mClr}>{m}%</Text>
                                : <Text color="gray.400">—</Text>}
                            </Td>
                            <Td isNumeric fontSize="sm" fontWeight="600">{p.recent_units.toFixed(0)}</Td>
                            <Td isNumeric fontSize="sm">
                              LKR {p.total_revenue > 0
                                ? p.total_revenue.toLocaleString("en-US", { maximumFractionDigits: 0 })
                                : "0"}
                            </Td>
                            <Td isNumeric>
                              <Text fontSize="sm" fontWeight="700" color={velClr}>{p.velocity.toFixed(2)}/d</Text>
                            </Td>
                            <Td>
                              <Text fontSize="11px" color={textMuted}>
                                {p.last_order_date
                                  ? new Date(p.last_order_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "2-digit" })
                                  : "—"}
                              </Text>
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

      {/* ── Add / Edit Product Modal ─────────────────────────────────────────── */}
      <Modal isOpen={prodModal.isOpen} onClose={prodModal.onClose} size="lg" isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" overflow="hidden" maxH="92vh">
          <ModalHeader bg="linear-gradient(135deg,#001840,#204491)" color="white" fontSize="md" fontWeight="700" py={4}>
            {editing ? "Edit Product" : "Add New Product"}
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={5} overflowY="auto">
            <VStack spacing={4} onKeyDown={(e) => {
              if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
                e.preventDefault();
                if (!form.name) return;
                askConfirm(
                  editing ? "Save Changes" : "Create Product",
                  editing
                    ? `Save changes to "${form.name}"?`
                    : `Add "${form.name}" as a new product?`,
                  saveProduct,
                  editing ? "Save Changes" : "Create Product",
                  "blue"
                );
              }
            }}>
              {/* Image picker */}
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Product Image</FormLabel>
                <Box w="full" h="150px" borderRadius="12px" overflow="hidden" cursor="pointer"
                  border="2px dashed" borderColor={imagePreview ? "blue.400" : borderColor}
                  bg={subduedBg} position="relative"
                  onClick={() => fileInputRef.current?.click()}
                  _hover={{ borderColor: "blue.400" }} transition="border-color .15s">
                  {imagePreview
                    ? <Image src={imagePreview} w="full" h="full" objectFit="cover" />
                    : <Flex h="full" align="center" justify="center" direction="column" gap={2} color="gray.400">
                        <Icon as={FiCamera} boxSize={6} />
                        <Text fontSize="sm">Click to choose image</Text>
                      </Flex>}
                  {imagePreview && (
                    <IconButton icon={<FiX />} size="xs" position="absolute" top={2} right={2}
                      bg="white" boxShadow="sm" borderRadius="full"
                      onClick={(e) => { e.stopPropagation(); setImageFile(null); setImagePreview(null); }}
                      aria-label="Remove" />
                  )}
                </Box>
                <input type="file" accept="image/*" ref={fileInputRef} style={{ display: "none" }}
                  onChange={handleFileSelect} />
              </FormControl>

              <SimpleGrid columns={2} spacing={4} w="full">
                <FormControl isRequired gridColumn="span 2">
                  <FormLabel fontSize="sm" fontWeight="600">Name</FormLabel>
                  <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Curry Powder Mix" borderRadius="10px" fontSize="sm" bg={inputBg} />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600">Barcode</FormLabel>
                  <InputGroup>
                    <Input value={form.barcode} onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
                      placeholder="e.g. P001" fontFamily="mono" borderRadius="10px" fontSize="sm" bg={inputBg} />
                    <InputRightElement>
                      <IconButton
                        size="sm" variant="ghost" colorScheme="blue"
                        icon={<FiCamera />} aria-label="Scan Barcode"
                        onClick={() => setScannerOpen(true)}
                      />
                    </InputRightElement>
                  </InputGroup>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Category</FormLabel>
                  <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    borderRadius="10px" fontSize="sm" bg={inputBg}>
                    {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Unit</FormLabel>
                  <Select value={form.unit} onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                    borderRadius="10px" fontSize="sm" bg={inputBg}>
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600">Min Stock Level</FormLabel>
                  <NumberInput value={form.min_stock_level} min={0}
                    onChange={(v) => setForm((f) => ({ ...f, min_stock_level: v }))}>
                    <NumberInputField placeholder="0" borderRadius="10px" fontSize="sm" bg={inputBg} />
                  </NumberInput>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600">Selling Price (LKR)</FormLabel>
                  <NumberInput value={form.selling_price} min={0}
                    onChange={(v) => setForm((f) => ({ ...f, selling_price: v }))}>
                    <NumberInputField placeholder="0.00" borderRadius="10px" fontSize="sm" bg={inputBg} />
                  </NumberInput>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600">Cost Price (LKR)</FormLabel>
                  <NumberInput value={form.cost_price} min={0}
                    onChange={(v) => setForm((f) => ({ ...f, cost_price: v }))}>
                    <NumberInputField placeholder="0.00" borderRadius="10px" fontSize="sm" bg={inputBg} />
                  </NumberInput>
                </FormControl>

                {form.selling_price > 0 && form.cost_price >= 0 && (
                  <Box p={3} bg="green.50" borderRadius="10px" border="1px solid" borderColor="green.200">
                    <Text fontSize="11px" fontWeight="700" color="green.600">Estimated Profit Margin</Text>
                    <Text fontSize="20px" fontWeight="800" color="green.700">
                      {form.selling_price > 0
                        ? Math.round(((form.selling_price - form.cost_price) / form.selling_price) * 100)
                        : 0}%
                    </Text>
                  </Box>
                )}

                <FormControl gridColumn="span 2">
                  <FormLabel fontSize="sm" fontWeight="600">Description</FormLabel>
                  <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    rows={2} placeholder="Brief product description…" borderRadius="10px" fontSize="sm" bg={inputBg} />
                </FormControl>
              </SimpleGrid>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor={borderColor}>
            <Button variant="ghost" onClick={prodModal.onClose} size="sm">Cancel</Button>
            <Button colorScheme="blue" isDisabled={!form.name} leftIcon={editing ? <FiEdit2 /> : <FiPlus />}
              onClick={() => askConfirm(
                editing ? "Save Changes" : "Create Product",
                editing
                  ? `Save changes to "${form.name}"?`
                  : `Add "${form.name}" as a new product?`,
                saveProduct,
                editing ? "Save Changes" : "Create Product",
                "blue"
              )}>
              {editing ? "Save Changes" : "Create Product"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Delete Confirmation ───────────────────────────────────────────────── */}
      <AlertDialog isOpen={deleteDialog.isOpen} onClose={() => { deleteDialog.onClose(); setForceBlocked(null); }}
        leastDestructiveRef={deleteCancelRef} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="16px">
            <AlertDialogHeader fontSize="md" fontWeight="700">
              {forceBlocked ? "Force Delete Product" : "Delete Product"}
            </AlertDialogHeader>
            <AlertDialogBody fontSize="sm">
              {forceBlocked ? (
                <VStack align="start" spacing={3}>
                  <Box p={3} bg="red.50" borderRadius="md" border="1px solid" borderColor="red.200" w="full">
                    <Text fontWeight="700" color="red.700" mb={1}>⚠ This product has linked records:</Text>
                    {forceBlocked.orders_count > 0 && (
                      <Text color="red.600">• {forceBlocked.orders_count} order(s) will be permanently deleted</Text>
                    )}
                    {forceBlocked.batches_count > 0 && (
                      <Text color="red.600">• {forceBlocked.batches_count} production batch(es) will be permanently deleted</Text>
                    )}
                  </Box>
                  <Text>Are you sure you want to force delete <strong>{deleteTarget?.name}</strong> along with all linked records? <strong>This cannot be undone.</strong></Text>
                </VStack>
              ) : (
                <>Are you sure you want to delete <strong>{deleteTarget?.name}</strong>?
                This cannot be undone.</>
              )}
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={deleteCancelRef} onClick={() => { deleteDialog.onClose(); setForceBlocked(null); }} size="sm">Cancel</Button>
              {forceBlocked ? (
                <Button colorScheme="red" onClick={confirmForceDelete} isLoading={saving} size="sm">
                  Force Delete Everything
                </Button>
              ) : (
                <Button colorScheme="red" onClick={confirmDelete} isLoading={saving} size="sm">Delete</Button>
              )}
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* ── Quick Image Upload Modal ──────────────────────────────────────────── */}
      <Modal isOpen={imageModal.isOpen}
        onClose={() => { imageModal.onClose(); setImageFile(null); setImagePreview(null); }}
        size="sm" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px">
          <ModalHeader fontSize="md" fontWeight="700" py={4}>Upload Image — {uploadTarget?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Box w="full" h="200px" borderRadius="12px" overflow="hidden" cursor="pointer"
              border="2px dashed" borderColor={imagePreview ? "blue.400" : borderColor}
              bg={subduedBg} onClick={() => uploadFileRef.current?.click()}
              _hover={{ borderColor: "blue.400" }} transition="border-color .15s">
              {imagePreview
                ? <Image src={imagePreview} w="full" h="full" objectFit="cover" />
                : <Flex h="full" align="center" justify="center" direction="column" gap={2} color="gray.400">
                    <Icon as={FiCamera} boxSize={8} />
                    <Text fontSize="sm">Click to choose image</Text>
                    <Text fontSize="xs" color="gray.300">JPG · PNG · WEBP · max 5 MB</Text>
                  </Flex>}
            </Box>
            <input type="file" accept="image/*" ref={uploadFileRef} style={{ display: "none" }}
              onChange={handleUploadFileSelect} />
          </ModalBody>
          <ModalFooter gap={3}>
            <Button variant="ghost" onClick={imageModal.onClose} size="sm">Cancel</Button>
            <Button colorScheme="blue" isLoading={uploading} isDisabled={!imageFile}
              onClick={saveUploadedImage} leftIcon={<FiCamera />}>Upload</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Recipe / BOM Modal ───────────────────────────────────────────────── */}
      <Modal isOpen={recipeModal.isOpen} onClose={recipeModal.onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px">
          <ModalHeader fontSize="md" fontWeight="700" py={4}>
            Bill of Materials — {recipeTarget?.name}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack align="stretch" spacing={4}>
              {recipeTarget?.recipe?.length > 0 && (() => {
                const items = recipeTarget.recipe.map(item => ({
                  ...item,
                  inStock: matStockMap[item.material] ?? 0,
                  qty: parseFloat(item.quantity_per_unit) || 0,
                }));
                const maxUnits = items.every(i => i.qty > 0)
                  ? Math.floor(Math.min(...items.map(i => i.inStock / i.qty)))
                  : 0;
                const allOk = items.every(i => i.inStock >= i.qty);
                return (
                  <Box px={4} py={3} borderRadius="12px"
                    bg={allOk ? "green.50" : "orange.50"}
                    border="1px solid" borderColor={allOk ? "green.200" : "orange.200"}>
                    <Flex align="center" justify="space-between">
                      <HStack spacing={2}>
                        <Icon as={allOk ? FiCheckCircle : FiAlertTriangle}
                          color={allOk ? "green.600" : "orange.600"} />
                        <Text fontSize="13px" fontWeight="700"
                          color={allOk ? "green.700" : "orange.700"}>
                          {allOk ? "All materials available" : "Some materials insufficient"}
                        </Text>
                      </HStack>
                      <Badge colorScheme={allOk ? "green" : "orange"} borderRadius="full" px={3}>
                        Max producible: {maxUnits.toLocaleString()} {recipeTarget.unit}
                      </Badge>
                    </Flex>
                  </Box>
                );
              })()}
              {!recipeTarget?.recipe?.length ? (
                <Text color="gray.400" textAlign="center" py={3}>No ingredients defined yet.</Text>
              ) : (
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg={subduedBg}>
                      <Tr>
                        <Th>Material</Th>
                        <Th isNumeric>Per unit</Th>
                        <Th isNumeric>In Stock</Th>
                        <Th>Unit</Th>
                        <Th>Status</Th>
                        <Th />
                      </Tr>
                    </Thead>
                    <Tbody>
                      {recipeTarget.recipe.map((item) => {
                        const inStock = matStockMap[item.material] ?? 0;
                        const needed  = parseFloat(item.quantity_per_unit) || 0;
                        const st = inStock >= needed ? "ok" : inStock > 0 ? "low" : "out";
                        const stCfg = {
                          ok:  { scheme: "green",  label: "Available",    icon: FiCheckCircle },
                          low: { scheme: "orange", label: "Low Stock",    icon: FiAlertTriangle },
                          out: { scheme: "red",    label: "Out of Stock", icon: FiAlertCircle },
                        }[st];
                        return (
                          <Tr key={item.id} _hover={{ bg: hoverBg }}
                            bg={st !== "ok" ? (st === "out" ? "red.50" : "orange.50") : undefined}>
                            <Td fontWeight="600" fontSize="13px">{item.material_name}</Td>
                            <Td isNumeric fontSize="sm">{item.quantity_per_unit}</Td>
                            <Td isNumeric fontSize="sm" fontWeight="700"
                              color={st === "out" ? "red.600" : st === "low" ? "orange.600" : "green.600"}>
                              {inStock.toFixed(3)}
                            </Td>
                            <Td fontSize="sm" color={textMuted}>{item.material_unit}</Td>
                            <Td>
                              <Badge colorScheme={stCfg.scheme} borderRadius="full" fontSize="9px" px={2}>
                                {stCfg.label}
                              </Badge>
                            </Td>
                            <Td>
                              <IconButton icon={<FiTrash2 />} size="xs" variant="ghost" colorScheme="red"
                                onClick={() => askConfirm("Remove Ingredient", `Remove "${item.material_name}" from the recipe?`, () => removeRecipeItem(item.id), "Remove", "red")} aria-label="Remove" />
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </TableContainer>
              )}
              <Divider />
              <Text fontWeight="700" fontSize="sm">Add Ingredient</Text>
              <HStack align="flex-end">
                <FormControl flex={2}>
                  <FormLabel fontSize="xs" fontWeight="600">Material</FormLabel>
                  <Select size="sm" value={newItem.material}
                    onChange={(e) => setNewItem((i) => ({ ...i, material: e.target.value }))}
                    placeholder="Select material…" borderRadius="8px" bg={inputBg}>
                    {allMaterials.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="xs" fontWeight="600">Qty per unit</FormLabel>
                  <NumberInput size="sm" value={newItem.quantity_per_unit} min={0.0001}
                    onChange={(v) => setNewItem((i) => ({ ...i, quantity_per_unit: v }))}>
                    <NumberInputField placeholder="0" borderRadius="8px" bg={inputBg} />
                  </NumberInput>
                </FormControl>
                <Button size="sm" colorScheme="blue"
                  onClick={() => askConfirm("Add Ingredient", "Add this ingredient to the recipe?", addRecipeItem, "Add", "blue")}
                  leftIcon={<FiPlus />}>Add</Button>
              </HStack>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button onClick={recipeModal.onClose} colorScheme="gray">Done</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Stock Adjust Modal ───────────────────────────────────────────────── */}
      <Modal isOpen={adjustModal.isOpen} onClose={adjustModal.onClose} size="sm" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px">
          <ModalHeader fontSize="md" fontWeight="700" py={4}>
            Adjust Stock — {adjustTarget?.name}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <Box w="full" bg={subduedBg} borderRadius="12px" p={4} border="1px solid" borderColor={borderColor}>
                <Flex justify="space-between">
                  <Text fontSize="sm" color={textMuted}>Current Stock</Text>
                  <Text fontSize="sm" fontWeight="700">
                    {Number(adjustTarget?.current_stock || 0).toFixed(0)} {adjustTarget?.unit}
                  </Text>
                </Flex>
              </Box>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Adjustment Type</FormLabel>
                <HStack spacing={3}>
                  <Button flex={1} size="sm" borderRadius="10px" fontWeight="700"
                    colorScheme={adjType === "add" ? "green" : "gray"}
                    variant={adjType === "add" ? "solid" : "outline"}
                    leftIcon={<FiChevronUp />}
                    onClick={() => setAdjType("add")}>Increase</Button>
                  <Button flex={1} size="sm" borderRadius="10px" fontWeight="700"
                    colorScheme={adjType === "remove" ? "red" : "gray"}
                    variant={adjType === "remove" ? "solid" : "outline"}
                    leftIcon={<FiChevronDown />}
                    onClick={() => setAdjType("remove")}>Decrease</Button>
                </HStack>
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Amount ({adjustTarget?.unit})</FormLabel>
                <NumberInput value={adjAmount} min={0.001} onChange={setAdjAmount}>
                  <NumberInputField placeholder="0" borderRadius="10px" fontSize="sm" bg={inputBg} />
                </NumberInput>
              </FormControl>

              {adjAmount && parseFloat(adjAmount) > 0 && (
                <Box w="full" bg={adjType === "add" ? "green.50" : "red.50"}
                  borderRadius="10px" p={3} border="1px solid"
                  borderColor={adjType === "add" ? "green.200" : "red.200"}>
                  <Text fontSize="12px" fontWeight="700"
                    color={adjType === "add" ? "green.700" : "red.700"}>
                    New stock will be:{" "}
                    {Math.max(0, Number(adjustTarget?.current_stock || 0) + (adjType === "add" ? 1 : -1) * parseFloat(adjAmount)).toFixed(0)} {adjustTarget?.unit}
                  </Text>
                </Box>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter gap={3}>
            <Button variant="ghost" onClick={adjustModal.onClose} size="sm">Cancel</Button>
            <Button colorScheme={adjType === "add" ? "green" : "red"} isDisabled={!adjAmount}
              onClick={() => askConfirm(
                "Confirm Stock Adjustment",
                `${adjType === "add" ? "Add" : "Reduce"} ${adjAmount} ${adjustTarget?.unit} ${adjType === "add" ? "to" : "from"} "${adjustTarget?.name}" stock?`,
                submitAdjust,
                "Confirm Adjustment",
                adjType === "add" ? "green" : "red"
              )}>
              Confirm Adjustment
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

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

      {/* ── Barcode Scanner ─────────────────────────────────────────── */}
      <BarcodeScanner
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={(code) => setForm((f) => ({ ...f, barcode: code }))}
        title="Scan Product Barcode"
      />

    </VStack>
  );
}
