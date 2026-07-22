import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Flex, HStack, VStack, Text, Button, Input, InputGroup, InputLeftElement,
  Icon, IconButton, Badge, Spinner, Select,
  FormControl, FormLabel, NumberInput, NumberInputField, Textarea,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  SimpleGrid, Tooltip, useDisclosure, useColorModeValue,
  Divider, Center,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  Checkbox,
  Alert, AlertIcon,
  AlertDialog, AlertDialogBody, AlertDialogFooter,
  AlertDialogHeader, AlertDialogContent, AlertDialogOverlay,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiCamera, FiZap, FiList, FiBarChart2, FiCheckCircle,
  FiAlertCircle, FiPackage, FiRefreshCw,
  FiPrinter, FiSearch, FiX, FiDatabase,
  FiTrendingUp, FiTrendingDown, FiTrash2,
} from "react-icons/fi";
import { Html5QrcodeScanner, Html5QrcodeSupportedFormats } from "html5-qrcode";
import JsBarcode from "jsbarcode";
import { barcodesApi } from "../../api/barcodes";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";

// ── Scanner CSS overrides ─────────────────────────────────────────────────────
const SCANNER_CSS = `
  #html5qr-scanner video { border-radius: 10px !important; }
  #html5qr-scanner__scan_region img { height: 52px !important; }
  #html5qr-scanner__dashboard { background: transparent !important; padding: 8px 0 !important; }
  #html5qr-scanner__dashboard section { border: none !important; padding: 0 !important; }
  #html5qr-scanner__dashboard_section_csr > span { display: none !important; }
  #html5qr-scanner__camera-permission { text-align: center !important; }
  button[id^="html5qr-scanner"] {
    background: linear-gradient(135deg, #001840, #204491) !important;
    color: white !important;
    border: none !important;
    padding: 8px 20px !important;
    border-radius: 8px !important;
    cursor: pointer !important;
    font-size: 13px !important;
    font-weight: 600 !important;
    margin: 4px !important;
  }
  select[id^="html5qr-scanner"] {
    border: 1px solid #D1D5DB !important;
    border-radius: 8px !important;
    padding: 6px !important;
    font-size: 13px !important;
    width: auto !important;
  }
`;

// ── KPI card ──────────────────────────────────────────────────────────────────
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

// ── Scan result card (module-level, no hooks) ─────────────────────────────────
function ScanResultCard({ result, textMuted, cardBg, borderColor }) {
  if (!result) return null;

  const isSuccess = result.status === "SUCCESS";
  const isProduct = result.scan_type === "PRODUCT";
  const entity    = result.entity;

  return (
    <Box bg={cardBg} borderRadius="14px" p={4} border="2px solid"
      borderColor={isSuccess ? "green.300" : "red.300"}
      boxShadow="0 2px 12px rgba(0,0,0,.08)">
      <HStack spacing={3} align="flex-start">
        <Flex w="44px" h="44px" borderRadius="12px" flexShrink={0}
          bg={isSuccess ? "green.50" : "red.50"} align="center" justify="center">
          <Icon as={isSuccess ? FiCheckCircle : FiAlertCircle}
            color={isSuccess ? "green.500" : "red.500"} fontSize="22px" />
        </Flex>
        <Box flex={1}>
          <HStack mb={1} spacing={2}>
            <Text fontWeight="800" fontSize="md">{isSuccess ? entity?.name : "Not Found"}</Text>
            {isSuccess && (
              <Badge colorScheme={isProduct ? "blue" : "orange"}
                fontSize="10px" borderRadius="full" px={2}>
                {isProduct ? "Product" : "Raw Material"}
              </Badge>
            )}
          </HStack>
          {isSuccess && entity ? (
            <SimpleGrid columns={2} spacing={2} mt={2}>
              <Box>
                <Text fontSize="10px" fontWeight="600" color={textMuted} textTransform="uppercase">Barcode</Text>
                <Text fontSize="13px" fontFamily="mono" fontWeight="700">{entity.barcode}</Text>
              </Box>
              <Box>
                <Text fontSize="10px" fontWeight="600" color={textMuted} textTransform="uppercase">Category</Text>
                <Text fontSize="13px" fontWeight="600">{entity.category || "—"}</Text>
              </Box>
              <Box>
                <Text fontSize="10px" fontWeight="600" color={textMuted} textTransform="uppercase">Stock</Text>
                <Text fontSize="13px" fontWeight="700"
                  color={entity.current_stock > 0 ? "green.600" : "red.500"}>
                  {Number(entity.current_stock).toFixed(0)} {entity.unit}
                </Text>
              </Box>
              {isProduct && entity.selling_price > 0 && (
                <Box>
                  <Text fontSize="10px" fontWeight="600" color={textMuted} textTransform="uppercase">Price</Text>
                  <Text fontSize="13px" fontWeight="700">LKR {Number(entity.selling_price).toFixed(2)}</Text>
                </Box>
              )}
            </SimpleGrid>
          ) : (
            <Text fontSize="sm" color="red.500">
              Barcode "<strong>{result.barcode_value}</strong>" is not registered in the system.
            </Text>
          )}
        </Box>
      </HStack>
    </Box>
  );
}

// ── Barcode label preview (module-level) ─────────────────────────────────────
function BarcodeLabel({ entity, height, showCategory, labelRef }) {
  const svgRef = useRef(null);
  const value  = entity?.barcode || String(entity?.id || "");

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format:       "CODE128",
        width:        2,
        height:       height,
        displayValue: true,
        fontSize:     11,
        fontOptions:  "bold",
        margin:       6,
        background:   "#ffffff",
        lineColor:    "#1a202c",
        textAlign:    "center",
      });
    } catch {
      // invalid barcode value — clear the svg
      if (svgRef.current) svgRef.current.innerHTML = "";
    }
  }, [value, height]);

  if (!entity) return null;

  const CATEGORY_COLORS = {
    curry_powder: "#355FB0", whole_spice: "#E65100", chilli: "#C62828",
    herb: "#75B841", seed: "#6A9F38", blend: "#7B1FA2", other: "#546E7A",
    ground_spice: "#795548", additive: "#0097A7", packaging: "#6B7280",
  };
  const accent = CATEGORY_COLORS[entity.category] || "#1E293B";

  return (
    <Box ref={labelRef} textAlign="center" p={4}
      border="2px dashed" borderColor="gray.200" borderRadius="16px"
      display="inline-flex" flexDirection="column" alignItems="center" gap={2}
      bg="white" minW="220px">
      {showCategory && entity.category && (
        <Badge fontSize="9px" px={2} borderRadius="full"
          bg={accent} color="white" textTransform="uppercase" letterSpacing="wide">
          {entity.category}
        </Badge>
      )}
      <Text fontWeight="800" fontSize="sm" color="#1a202c" textAlign="center" maxW="220px">
        {entity.name}
      </Text>
      {value ? (
        <svg ref={svgRef} />
      ) : (
        <Box py={4} px={8} bg="gray.100" borderRadius="8px">
          <Text fontSize="11px" color="gray.500">No barcode assigned</Text>
        </Box>
      )}
      <Text fontSize="9px" color="#718096">
        {entity.type === "PRODUCT" ? "Finished Product" : "Raw Material"} • {entity.unit}
      </Text>
    </Box>
  );
}

// ── Barcode scanner widget (module-level, uses hooks) ─────────────────────────
function BarcodeScannerWidget({ onDetected, isActive }) {
  const instanceRef  = useRef(null);
  const callbackRef  = useRef(onDetected);

  useEffect(() => { callbackRef.current = onDetected; });

  useEffect(() => {
    const clearScanner = async (scannerInstance) => {
      if (!scannerInstance) return;
      try {
        if (typeof scannerInstance.getState === "function") {
          const state = scannerInstance.getState();
          if (state === 2 || state === 3) { // 2 = SCANNING, 3 = PAUSED
            await scannerInstance.clear();
          }
        } else {
          await scannerInstance.clear();
        }
      } catch (err) {
        console.warn("Failed to clear scanner gracefully:", err);
      }
    };

    if (!isActive) {
      if (instanceRef.current) {
        clearScanner(instanceRef.current);
        instanceRef.current = null;
      }
      return;
    }

    const scanner = new Html5QrcodeScanner(
      "html5qr-scanner",
      {
        fps: 15,
        qrbox: { width: 320, height: 110 },   // wide rectangle for linear barcodes
        rememberLastUsedCamera: true,
        aspectRatio: 1.8,
        formatsToSupport: [
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.ITF,
          Html5QrcodeSupportedFormats.CODABAR,
        ],
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      },
      false
    );

    scanner.render(
      (decoded) => callbackRef.current?.(decoded),
      () => {}
    );

    instanceRef.current = scanner;
    return () => {
      clearScanner(scanner);
      if (instanceRef.current === scanner) {
        instanceRef.current = null;
      }
    };
  }, [isActive]);

  return (
    <>
      <style>{SCANNER_CSS}</style>
      <Box id="html5qr-scanner" w="full" />
    </>
  );
}

// ── Log table row (module-level) ──────────────────────────────────────────────
function LogRow({ log, hoverBg, textMuted, onDelete }) {
  const isProduct = log.scan_type === "PRODUCT";

  const actionColor = {
    LOOKUP: "blue", STOCK_IN: "green", STOCK_OUT: "orange",
  }[log.action] || "gray";

  const statusColor = { SUCCESS: "green", NOT_FOUND: "red", ERROR: "orange" }[log.status] || "gray";

  return (
    <Tr _hover={{ bg: hoverBg }}>
      <Td fontFamily="mono" fontSize="12px" fontWeight="700">{log.barcode_value}</Td>
      <Td>
        <Badge colorScheme={isProduct ? "blue" : "orange"}
          fontSize="9px" borderRadius="full" px={2}>
          {log.scan_type === "PRODUCT" ? "Product" : log.scan_type === "RAW_MATERIAL" ? "Raw Material" : "Unknown"}
        </Badge>
      </Td>
      <Td>
        <Text fontSize="13px" fontWeight="600">
          {log.product_name || log.raw_material_name || <Text as="span" color="gray.400">—</Text>}
        </Text>
      </Td>
      <Td>
        <Badge colorScheme={actionColor} fontSize="9px" borderRadius="full" px={2}>
          {log.action === "STOCK_IN" ? "Stock In" : log.action === "STOCK_OUT" ? "Stock Out" : "Lookup"}
        </Badge>
      </Td>
      <Td>
        <Badge colorScheme={statusColor} fontSize="9px" borderRadius="full" px={2}>
          {log.status === "NOT_FOUND" ? "Not Found" : log.status}
        </Badge>
      </Td>
      <Td isNumeric fontSize="12px">{log.quantity != null ? `${Number(log.quantity).toFixed(2)}` : "—"}</Td>
      <Td>
        <Text fontSize="11px" color={textMuted} maxW="120px" noOfLines={1}>{log.device_info || "—"}</Text>
      </Td>
      <Td>
        <Text fontSize="11px" color={textMuted}>{log.scanned_by_name || "—"}</Text>
      </Td>
      <Td>
        <Text fontSize="11px" color={textMuted}>
          {new Date(log.scanned_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
        </Text>
      </Td>
      <Td>
        <Tooltip label="Delete log entry">
          <IconButton icon={<FiTrash2 />} size="xs" variant="ghost"
            colorScheme="red" onClick={() => onDelete(log)} aria-label="Delete log" />
        </Tooltip>
      </Td>
    </Tr>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function BarcodesPage() {
  const cardBg      = useColorModeValue("white", "#1E293B");
  const borderColor = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg   = useColorModeValue("gray.50", "#0F172A");
  const hoverBg     = useColorModeValue("gray.50", "gray.750");
  const textMuted   = useColorModeValue("gray.500", "gray.400");
  const tabBorderColor = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");
  const inputBg     = useColorModeValue("white", "#0D1A2D");

  const [activeTab, setActiveTab] = useState(0);

  // ── Generator state ──────────────────────────────────────────────────────────
  const [catalog,       setCatalog]       = useState({ products: [], materials: [], all: [] });
  const [genSearch,     setGenSearch]     = useState("");
  const [genTypeFilter, setGenTypeFilter] = useState("ALL");
  const [genSelected,   setGenSelected]   = useState(null);
  const [qrSize,        setQrSize]        = useState(60);   // barcode height in px
  const [showCategory,  setShowCategory]  = useState(true);
  const [batchSelected, setBatchSelected] = useState([]);
  const qrRef = useRef(null);

  // ── Scanner state ────────────────────────────────────────────────────────────
  const [scannerActive, setScannerActive] = useState(false);
  const [manualBarcode, setManualBarcode] = useState("");
  const [scanAction,    setScanAction]    = useState("LOOKUP");
  const [scanQuantity,  setScanQuantity]  = useState("");
  const [scanNotes,     setScanNotes]     = useState("");
  const [scanResult,    setScanResult]    = useState(null);
  const [scanning,      setScanning]      = useState(false);

  // ── Inventory / Stats state ───────────────────────────────────────────────────
  const [stats,       setStats]       = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // ── Logs state ───────────────────────────────────────────────────────────────
  const [logs,          setLogs]          = useState([]);
  const [logsLoading,   setLogsLoading]   = useState(false);
  const [logsFilter,    setLogsFilter]    = useState({ action: "", scan_type: "", status: "" });
  const [deleteLogTarget, setDeleteLogTarget] = useState(null);

  const deleteLogRef = useRef();
  const deleteLogDlg = useDisclosure();
  const confirmDisc  = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const toast = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }

  // ── Loaders ───────────────────────────────────────────────────────────────────
  const loadCatalog = useCallback(async () => {
    try {
      const { data } = await barcodesApi.catalog();
      setCatalog(data);
    } catch {
      // silent — not critical
    }
  }, []);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const { data } = await barcodesApi.stats();
      setStats(data);
    } catch {
      toast({ title: "Failed to load stats", status: "error", duration: 3000 });
    } finally {
      setStatsLoading(false);
    }
  }, [toast]);

  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const params = {};
      if (logsFilter.action)    params.action    = logsFilter.action;
      if (logsFilter.scan_type) params.scan_type = logsFilter.scan_type;
      if (logsFilter.status)    params.status    = logsFilter.status;
      const { data } = await barcodesApi.list(params);
      setLogs(Array.isArray(data) ? data : (data.results || []));
    } catch {
      toast({ title: "Failed to load logs", status: "error", duration: 3000 });
    } finally {
      setLogsLoading(false);
    }
  }, [logsFilter, toast]);

  async function confirmDeleteLog() {
    if (!deleteLogTarget) return;
    try {
      await barcodesApi.remove(deleteLogTarget.id);
      toast({ title: "Log entry deleted", status: "success", duration: 2000 });
      deleteLogDlg.onClose();
      loadLogs();
    } catch (err) {
      toast({ title: "Delete failed", status: "error", duration: 3000 });
    }
  }

  useEffect(() => { loadCatalog(); }, [loadCatalog]);

  useEffect(() => {
    if (activeTab === 2) loadStats();
    if (activeTab === 3) loadLogs();
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeTab === 3) loadLogs();
  }, [logsFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stop scanner when leaving Scanner tab
  useEffect(() => {
    if (activeTab !== 1) setScannerActive(false);
  }, [activeTab]);

  // ── Generator helpers ─────────────────────────────────────────────────────────
  const filteredCatalog = catalog.all.filter((e) => {
    const q = genSearch.toLowerCase();
    const matchesSearch = !q || e.name.toLowerCase().includes(q) || e.barcode.toLowerCase().includes(q);
    const matchesType   = genTypeFilter === "ALL" || e.type === genTypeFilter;
    return matchesSearch && matchesType;
  });

  function printSingleLabel() {
    if (!genSelected || !qrRef.current) return;
    const svgEl = qrRef.current.querySelector("svg");
    if (!svgEl) return;
    const svgStr = new XMLSerializer().serializeToString(svgEl);
    const w = window.open("", "_blank", "width=400,height=500");
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Label — ${genSelected.name}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: white; }
        .label { text-align: center; padding: 20px; border: 1px solid #D1D5DB; border-radius: 12px; display: inline-flex; flex-direction: column; align-items: center; gap: 8px; }
        .title { font-size: 14px; font-weight: 700; color: #1a202c; }
        .code  { font-family: monospace; font-size: 12px; letter-spacing: 3px; color: #4a5568; }
        .sub   { font-size: 10px; color: #718096; }
        @media print { body { margin: 0; } }
      </style>
    </head><body>
      <div class="label">
        <div class="title">${genSelected.name}</div>
        ${svgStr}
        <div class="code">${genSelected.barcode || genSelected.id}</div>
        <div class="sub">${genSelected.type === "PRODUCT" ? "Finished Product" : "Raw Material"} • ${genSelected.unit}</div>
      </div>
      <script>window.onload = () => { setTimeout(() => { window.print(); window.close(); }, 250); }</script>
    </body></html>`);
    w.document.close();
  }

  function generateBarcodeSVGString(value) {
    try {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      JsBarcode(svg, value, {
        format: "CODE128", width: 1.5, height: 44,
        displayValue: true, fontSize: 9, margin: 4,
        background: "#ffffff", lineColor: "#1a202c",
      });
      return new XMLSerializer().serializeToString(svg);
    } catch {
      return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="44"><text x="4" y="24" font-size="10" fill="#999">Invalid barcode</text></svg>`;
    }
  }

  function printBatchLabels() {
    if (!batchSelected.length) return;
    const labelHtml = batchSelected.map((e) => {
      const barcodeSvg = generateBarcodeSVGString(e.barcode || String(e.id));
      return `<div class="label">
        <div class="title">${e.name}</div>
        ${barcodeSvg}
        <div class="sub">${e.type === "PRODUCT" ? "Product" : "Raw Material"}</div>
      </div>`;
    }).join("");
    const w = window.open("", "_blank", "width=700,height=600");
    w.document.write(`<!DOCTYPE html><html><head>
      <title>Batch Barcode Labels</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 16px; background: white; }
        .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
        .label { text-align: center; padding: 10px 8px; border: 1px solid #ccc; border-radius: 8px; break-inside: avoid; }
        .title { font-size: 11px; font-weight: 700; margin-bottom: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .label svg { max-width: 100%; }
        .sub   { font-size: 8px; color: #718096; margin-top: 2px; }
        @media print { @page { margin: 10mm; } }
      </style>
    </head><body>
      <div class="grid">${labelHtml}</div>
      <script>window.onload = () => { setTimeout(() => { window.print(); window.close(); }, 400); }</script>
    </body></html>`);
    w.document.close();
  }

  // ── Scan handler ──────────────────────────────────────────────────────────────
  async function submitScan(barcodeValue) {
    const value = (barcodeValue || manualBarcode).trim();
    if (!value) {
      toast({ title: "Enter or scan a barcode", status: "warning", duration: 2000 });
      return;
    }
    setScanning(true);
    try {
      const payload = {
        barcode_value: value,
        action:      scanAction,
        device_info: navigator.userAgent.slice(0, 250),
        notes:       scanNotes,
      };
      if (scanAction !== "LOOKUP" && scanQuantity) {
        payload.quantity = parseFloat(scanQuantity);
      }
      const { data } = await barcodesApi.scan(payload);
      setScanResult(data);

      if (data.status === "SUCCESS") {
        const actionLabel = scanAction === "STOCK_IN" ? "Stock increased" : scanAction === "STOCK_OUT" ? "Stock decreased" : "Resolved";
        toast({ title: `${actionLabel}: ${data.entity?.name}`, status: "success", duration: 2500 });
        setScannerActive(false);
        setManualBarcode("");
        setScanQuantity("");
        setScanNotes("");
        loadCatalog();
      } else {
        toast({ title: "Barcode not found in system", status: "warning", duration: 3000 });
      }
    } catch (err) {
      const msg = err?.response?.data?.detail || "Scan failed";
      toast({ title: msg, status: "error", duration: 4000, isClosable: true });
    } finally {
      setScanning(false);
    }
  }

  function onScanDetected(decoded) {
    setScannerActive(false);
    setManualBarcode(decoded);
    submitScan(decoded);
  }

  // ── Toggle batch selection ────────────────────────────────────────────────────
  function toggleBatch(entity) {
    setBatchSelected((prev) =>
      prev.find((e) => e.id === entity.id && e.type === entity.type)
        ? prev.filter((e) => !(e.id === entity.id && e.type === entity.type))
        : [...prev, entity]
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="Barcodes"
        description="Generate, scan, and track barcodes across all inventory"
      />

      <Tabs index={activeTab} onChange={setActiveTab} isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorderColor}>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiPrinter}  mr={2} />Generator</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiCamera}   mr={2} />Scanner</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiDatabase} mr={2} />Inventory</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiList}     mr={2} />Logs</Tab>
        </TabList>

        <TabPanels>

          {/* ── Tab 1: Generator ─────────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Flex gap={6} wrap={{ base: "wrap", lg: "nowrap" }}>

              {/* Left panel: entity selector */}
              <Box flex="1" minW="280px">
                {/* Filters */}
                <HStack mb={3} spacing={2}>
                  {["ALL", "PRODUCT", "RAW_MATERIAL"].map((t) => (
                    <Button key={t} size="sm" borderRadius="full" fontWeight="600"
                      colorScheme={genTypeFilter === t ? "blue" : "gray"}
                      variant={genTypeFilter === t ? "solid" : "outline"}
                      onClick={() => setGenTypeFilter(t)}>
                      {t === "ALL" ? "All" : t === "PRODUCT" ? "Products" : "Raw Materials"}
                    </Button>
                  ))}
                </HStack>

                <InputGroup mb={3}>
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FiSearch} color="gray.400" />
                  </InputLeftElement>
                  <Input value={genSearch} onChange={(e) => setGenSearch(e.target.value)}
                    placeholder="Search by name or barcode…" borderRadius="10px"
                    bg={inputBg} fontSize="sm" />
                </InputGroup>

                {/* Entity list */}
                <Box maxH="440px" overflowY="auto" borderRadius="14px"
                  border="1px solid" borderColor={borderColor}>
                  {filteredCatalog.length === 0 ? (
                    <Center py={8} flexDirection="column" gap={2} color="gray.400">
                      <Icon as={FiPackage} boxSize={7} />
                      <Text fontSize="sm">{catalog.all.length === 0
                        ? "Loading catalog…"
                        : "No items with barcodes found."}</Text>
                    </Center>
                  ) : filteredCatalog.map((e) => {
                    const isSelected = genSelected?.id === e.id && genSelected?.type === e.type;
                    const inBatch    = batchSelected.some((b) => b.id === e.id && b.type === e.type);
                    return (
                      <Flex key={`${e.type}-${e.id}`}
                        px={3} py={2} align="center" justify="space-between" cursor="pointer"
                        bg={isSelected ? "blue.50" : undefined}
                        borderBottom="1px solid" borderColor={borderColor}
                        _hover={{ bg: isSelected ? "blue.50" : hoverBg }}
                        onClick={() => setGenSelected(isSelected ? null : e)}>
                        <HStack spacing={3} flex={1} minW={0}>
                          <Checkbox size="sm" isChecked={inBatch}
                            onClick={(ev) => { ev.stopPropagation(); toggleBatch(e); }}
                            colorScheme="blue" />
                          <Box minW={0}>
                            <Text fontSize="13px" fontWeight="600" noOfLines={1}>{e.name}</Text>
                            <HStack spacing={1}>
                              <Text fontSize="11px" fontFamily="mono" color={textMuted}>{e.barcode || "No barcode"}</Text>
                              {!e.has_barcode && (
                                <Badge colorScheme="red" fontSize="8px" px={1} borderRadius="full">No code</Badge>
                              )}
                            </HStack>
                          </Box>
                        </HStack>
                        <Badge colorScheme={e.type === "PRODUCT" ? "blue" : "orange"}
                          fontSize="9px" ml={2} borderRadius="full" px={2} flexShrink={0}>
                          {e.type === "PRODUCT" ? "P" : "RM"}
                        </Badge>
                      </Flex>
                    );
                  })}
                </Box>

                {batchSelected.length > 0 && (
                  <HStack mt={3} justify="space-between">
                    <Text fontSize="12px" color={textMuted}>{batchSelected.length} selected for batch print</Text>
                    <HStack spacing={2}>
                      <Button size="xs" variant="ghost" colorScheme="red"
                        onClick={() => setBatchSelected([])}>Clear</Button>
                      <Button size="sm" leftIcon={<FiPrinter />} colorScheme="purple"
                        borderRadius="8px" onClick={printBatchLabels}>
                        Print Batch
                      </Button>
                    </HStack>
                  </HStack>
                )}
              </Box>

              {/* Right panel: Barcode preview */}
              <Box flex="1" minW="280px">
                {/* Options */}
                <HStack mb={4} spacing={4} wrap="wrap">
                  <FormControl w="auto">
                    <FormLabel fontSize="12px" fontWeight="600" mb={1}>Bar Height</FormLabel>
                    <HStack spacing={1}>
                      {[[44, "S"], [60, "M"], [80, "L"]].map(([sz, label]) => (
                        <Button key={sz} size="xs" borderRadius="full" fontWeight="700"
                          colorScheme={qrSize === sz ? "blue" : "gray"}
                          variant={qrSize === sz ? "solid" : "outline"}
                          onClick={() => setQrSize(sz)}>{label}</Button>
                      ))}
                    </HStack>
                  </FormControl>
                  <FormControl w="auto">
                    <FormLabel fontSize="12px" fontWeight="600" mb={1}>Show Category</FormLabel>
                    <Checkbox size="sm" isChecked={showCategory}
                      onChange={(e) => setShowCategory(e.target.checked)}>
                      <Text fontSize="12px">Include badge</Text>
                    </Checkbox>
                  </FormControl>
                </HStack>

                {/* Barcode display */}
                <Box bg={subduedBg} borderRadius="16px" p={6}
                  border="1px solid" borderColor={borderColor}
                  display="flex" flexDirection="column" alignItems="center" gap={4}
                  minH="280px" justify="center">
                  {genSelected ? (
                    <>
                      <BarcodeLabel entity={genSelected} height={qrSize}
                        showCategory={showCategory} labelRef={qrRef} />
                      <HStack spacing={3} mt={2}>
                        <Button leftIcon={<FiPrinter />} colorScheme="blue"
                          borderRadius="10px" fontWeight="700" onClick={printSingleLabel}>
                          Print Label
                        </Button>
                        <Button size="sm" variant="outline" colorScheme="gray" borderRadius="8px"
                          onClick={() => { toggleBatch(genSelected); }}>
                          {batchSelected.some((b) => b.id === genSelected.id && b.type === genSelected.type)
                            ? "Remove from Batch"
                            : "Add to Batch"}
                        </Button>
                      </HStack>
                    </>
                  ) : (
                    <Center flexDirection="column" gap={3} color="gray.400" py={8}>
                      <Icon as={FiBarChart2} boxSize={12} />
                      <Text>Select an item from the list to preview its barcode label</Text>
                    </Center>
                  )}
                </Box>

                {/* Info box */}
                <Box mt={4} p={3} bg="blue.50" borderRadius="10px"
                  border="1px solid" borderColor="blue.100">
                  <Text fontSize="11px" fontWeight="700" color="blue.700" mb={1}>
                    About Barcodes (CODE-128)
                  </Text>
                  <Text fontSize="11px" color="blue.600">
                    Scan these barcodes with a handheld barcode scanner or use the Scanner tab
                    with your device camera to instantly identify items and update inventory.
                  </Text>
                </Box>
              </Box>
            </Flex>
          </TabPanel>

          {/* ── Tab 2: Scanner ────────────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>

              {/* Scanner column */}
              <Box>
                <HStack mb={4} justify="space-between">
                  <Text fontWeight="700" fontSize="sm">Camera Scanner</Text>
                  <Badge colorScheme="green" fontSize="10px" borderRadius="full" px={2}>
                    Any Device — Mobile / Desktop
                  </Badge>
                </HStack>

                <Box bg={cardBg} borderRadius="16px" p={4} border="1px solid" borderColor={borderColor} mb={4}>
                  <VStack spacing={3}>
                    <Button w="full" leftIcon={<Icon as={scannerActive ? FiX : FiCamera} />}
                      colorScheme={scannerActive ? "red" : "green"} borderRadius="10px"
                      fontWeight="700" size="lg"
                      onClick={() => setScannerActive((a) => !a)}>
                      {scannerActive ? "Stop Scanner" : "Start Camera Scanner"}
                    </Button>

                    {scannerActive && (
                      <Alert status="info" borderRadius="10px" fontSize="12px">
                        <AlertIcon />
                        Point camera at the barcode (CODE-128, EAN-13, UPC, etc). Hold steady for best results.
                      </Alert>
                    )}

                    <Box w="full">
                      <BarcodeScannerWidget onDetected={onScanDetected} isActive={scannerActive} />
                    </Box>
                  </VStack>
                </Box>

                {/* Manual entry */}
                <Box bg={cardBg} borderRadius="16px" p={4} border="1px solid" borderColor={borderColor}>
                  <Text fontWeight="700" fontSize="sm" mb={3}>Manual Entry</Text>
                  <HStack spacing={2}>
                    <Input value={manualBarcode}
                      onChange={(e) => setManualBarcode(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && submitScan()}
                      placeholder="Type or paste barcode value…"
                      borderRadius="10px" fontFamily="mono" fontSize="sm" bg={inputBg} />
                    <IconButton icon={<FiZap />} colorScheme="blue" borderRadius="10px"
                      onClick={() => submitScan()} isLoading={scanning}
                      aria-label="Scan" />
                  </HStack>
                </Box>
              </Box>

              {/* Action + result column */}
              <Box>
                <Text fontWeight="700" fontSize="sm" mb={4}>Scan Action</Text>

                <Box bg={cardBg} borderRadius="16px" p={4} border="1px solid" borderColor={borderColor} mb={4}>
                  <VStack spacing={4}>
                    {/* Action selector */}
                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="600">Action</FormLabel>
                      <SimpleGrid columns={3} spacing={2}>
                        {[
                          { key: "LOOKUP",   label: "Lookup",   color: "blue"   },
                          { key: "STOCK_IN", label: "Stock In", color: "green"  },
                          { key: "STOCK_OUT",label: "Stock Out",color: "orange" },
                        ].map(({ key, label, color }) => (
                          <Button key={key} size="sm" borderRadius="8px" fontWeight="700"
                            colorScheme={scanAction === key ? color : "gray"}
                            variant={scanAction === key ? "solid" : "outline"}
                            onClick={() => setScanAction(key)}>
                            {label}
                          </Button>
                        ))}
                      </SimpleGrid>
                    </FormControl>

                    {scanAction !== "LOOKUP" && (
                      <FormControl>
                        <FormLabel fontSize="sm" fontWeight="600">
                          Quantity {scanResult?.entity?.unit ? `(${scanResult.entity.unit})` : ""}
                        </FormLabel>
                        <NumberInput value={scanQuantity} min={0.001}
                          onChange={setScanQuantity}>
                          <NumberInputField placeholder="Enter amount…"
                            borderRadius="10px" fontSize="sm" bg={inputBg} />
                        </NumberInput>
                      </FormControl>
                    )}

                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="600">Notes (optional)</FormLabel>
                      <Textarea value={scanNotes} onChange={(e) => setScanNotes(e.target.value)}
                        placeholder="Reason for stock update…" rows={2}
                        borderRadius="10px" fontSize="sm" bg={inputBg} />
                    </FormControl>

                    <Button w="full" colorScheme="blue" borderRadius="10px" fontWeight="700"
                      leftIcon={<FiZap />} isLoading={scanning}
                      onClick={() => {
                        if (scanAction === "LOOKUP") {
                          submitScan();
                        } else {
                          const actionLabel = scanAction === "STOCK_IN" ? "Stock In" : "Stock Out";
                          const qty = scanQuantity ? ` ${scanQuantity} units` : "";
                          askConfirm(
                            `Confirm ${actionLabel}`,
                            `Record${qty} for barcode "${manualBarcode || "scanned"}" as ${actionLabel}?`,
                            () => submitScan(),
                            `Confirm ${actionLabel}`,
                            scanAction === "STOCK_IN" ? "green" : "orange"
                          );
                        }
                      }}>
                      Submit Scan
                    </Button>
                  </VStack>
                </Box>

                {/* Result card */}
                {scanResult && (
                  <Box>
                    <Text fontWeight="700" fontSize="sm" mb={3}>Last Scan Result</Text>
                    <ScanResultCard result={scanResult}
                      textMuted={textMuted} cardBg={cardBg} borderColor={borderColor} />
                    <Button size="sm" variant="ghost" colorScheme="gray" mt={2}
                      leftIcon={<FiX />} onClick={() => setScanResult(null)}>
                      Clear result
                    </Button>
                  </Box>
                )}

                {/* Barcode validation section */}
                <Box bg={subduedBg} borderRadius="14px" p={4}
                  border="1px solid" borderColor={borderColor} mt={4}>
                  <Text fontWeight="700" fontSize="12px" mb={2} color={textMuted}>
                    Supported Barcode Formats
                  </Text>
                  <SimpleGrid columns={2} spacing={1} fontSize="11px" color={textMuted}>
                    {["QR Code", "Code 128", "EAN-13", "EAN-8", "UPC-A", "Data Matrix"].map((f) => (
                      <HStack key={f} spacing={1}>
                        <Icon as={FiCheckCircle} color="green.400" fontSize="10px" />
                        <Text>{f}</Text>
                      </HStack>
                    ))}
                  </SimpleGrid>
                </Box>
              </Box>
            </SimpleGrid>
          </TabPanel>

          {/* ── Tab 3: Inventory Integration ─────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            {statsLoading ? (
              <Flex justify="center" py={16} direction="column" align="center" gap={3}>
                <Spinner size="lg" color="blue.400" />
                <Text color="gray.400" fontSize="sm">Loading inventory stats…</Text>
              </Flex>
            ) : !stats ? (
              <Center py={12} color="gray.400" flexDirection="column" gap={3}>
                <Icon as={FiDatabase} boxSize={10} />
                <Text>No scan data yet.</Text>
                <Button size="sm" leftIcon={<FiRefreshCw />} onClick={loadStats}>Load Stats</Button>
              </Center>
            ) : (
              <VStack align="stretch" spacing={6}>
                {/* KPIs */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                  <KpiCard label="Scans Today"   value={stats.today_scans}
                    sub="All actions" color="#3F51B5" icon={FiZap}
                    cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Total Scans"   value={stats.total_scans}
                    sub="All time" color="#1E293B" icon={FiBarChart2}
                    cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Stock Ins Today" value={stats.today_stock_in}
                    sub="Via barcode" color="#75B841" icon={FiTrendingUp}
                    cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Stock Outs Today" value={stats.today_stock_out}
                    sub="Via barcode" color="#E65100" icon={FiTrendingDown}
                    cardBg={cardBg} borderColor={borderColor} />
                </SimpleGrid>

                {/* Breakdown + Top barcodes */}
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>

                  {/* Activity breakdown */}
                  <SectionCard title="Scan Type Breakdown">
                    <VStack align="stretch" spacing={3}>
                      {[
                        { key: "LOOKUP",   label: "Lookups",   color: "#3F51B5" },
                        { key: "STOCK_IN", label: "Stock Ins", color: "#75B841" },
                        { key: "STOCK_OUT",label: "Stock Outs",color: "#E65100" },
                      ].map(({ key, label, color }) => {
                        const cnt = stats.action_breakdown[key] || 0;
                        const total = stats.total_scans || 1;
                        const pct = Math.round((cnt / total) * 100);
                        return (
                          <Box key={key}>
                            <Flex justify="space-between" mb={1}>
                              <Text fontSize="12px" fontWeight="600">{label}</Text>
                              <Text fontSize="12px" color={textMuted}>{cnt} ({pct}%)</Text>
                            </Flex>
                            <Box h="6px" borderRadius="full" bg="gray.100">
                              <Box h="6px" borderRadius="full" bg={color} w={`${pct}%`} />
                            </Box>
                          </Box>
                        );
                      })}
                    </VStack>

                    <Divider my={4} />

                    <Text fontWeight="700" fontSize="sm" mb={3}>Entity Type</Text>
                    <HStack spacing={4}>
                      {[
                        { key: "PRODUCT",      label: "Products",      color: "blue"   },
                        { key: "RAW_MATERIAL", label: "Raw Materials", color: "orange" },
                        { key: "UNKNOWN",      label: "Unknown",       color: "red"    },
                      ].map(({ key, label, color }) => (
                        <Box key={key} textAlign="center" flex={1}>
                          <Text fontSize="20px" fontWeight="800">{stats.type_breakdown[key] || 0}</Text>
                          <Badge colorScheme={color} fontSize="9px" borderRadius="full" px={2}>{label}</Badge>
                        </Box>
                      ))}
                    </HStack>
                  </SectionCard>

                  {/* Top scanned barcodes */}
                  <SectionCard title="Most Scanned Barcodes">
                    {stats.top_barcodes.length === 0 ? (
                      <Center py={6} color="gray.400">
                        <Text fontSize="sm">No scan data yet.</Text>
                      </Center>
                    ) : (
                      <VStack align="stretch" spacing={2}>
                        {stats.top_barcodes.map((b, i) => (
                          <Flex key={i} align="center" justify="space-between" px={2} py={1.5}
                            borderRadius="8px" _hover={{ bg: hoverBg }}>
                            <HStack spacing={3}>
                              <Text fontSize="12px" fontWeight="800" color="gray.400" w="18px">
                                {i + 1}
                              </Text>
                              <Box>
                                <Text fontSize="13px" fontFamily="mono" fontWeight="700">
                                  {b.barcode_value}
                                </Text>
                                <Badge colorScheme={b.scan_type === "PRODUCT" ? "blue" : "orange"}
                                  fontSize="8px" borderRadius="full" px={1}>
                                  {b.scan_type === "PRODUCT" ? "Product" : "Material"}
                                </Badge>
                              </Box>
                            </HStack>
                            <Badge colorScheme="gray" borderRadius="full" px={2} fontSize="10px">
                              {b.cnt} scans
                            </Badge>
                          </Flex>
                        ))}
                      </VStack>
                    )}
                  </SectionCard>
                </SimpleGrid>

                {/* Daily activity */}
                {stats.daily_activity.length > 0 && (
                  <SectionCard title="Daily Activity (Last 7 Days)" action={<Button size="xs" leftIcon={<FiRefreshCw />} variant="ghost" onClick={loadStats}>Refresh</Button>}>
                    <HStack spacing={3} align="flex-end" h="80px">
                      {stats.daily_activity.map((d) => {
                        const maxCnt = Math.max(...stats.daily_activity.map((x) => x.count), 1);
                        const pct = Math.round((d.count / maxCnt) * 100);
                        return (
                          <Tooltip key={d.date} label={`${d.date}: ${d.count} scan${d.count !== 1 ? "s" : ""}`}>
                            <VStack flex={1} spacing={1} align="center">
                              <Box
                                bg="#3F51B5"
                                borderRadius="4px 4px 0 0"
                                w="full"
                                h={`${Math.max(pct * 0.64, 4)}px`}
                                opacity={0.85}
                              />
                              <Text fontSize="9px" color={textMuted}>
                                {new Date(d.date).toLocaleDateString("en-US", { weekday: "narrow" })}
                              </Text>
                            </VStack>
                          </Tooltip>
                        );
                      })}
                    </HStack>
                  </SectionCard>
                )}

                {/* Recent logs */}
                {stats.recent_logs.length > 0 && (
                  <SectionCard title="Recent Scan Activity" action={<Button size="xs" variant="ghost" colorScheme="blue" onClick={() => setActiveTab(3)}>View All Logs →</Button>} noPadding>
                    <TableContainer>
                      <Table variant="simple" size="sm">
                        <Thead>
                          <Tr bg={subduedBg}>
                            <Th>Barcode</Th>
                            <Th>Entity</Th>
                            <Th>Action</Th>
                            <Th>Status</Th>
                            <Th>Time</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {stats.recent_logs.map((log) => (
                            <Tr key={log.id} _hover={{ bg: hoverBg }}>
                              <Td fontFamily="mono" fontSize="12px" fontWeight="700">{log.barcode_value}</Td>
                              <Td fontSize="13px">{log.product_name || log.raw_material_name || <Text as="span" color="gray.400">—</Text>}</Td>
                              <Td>
                                <Badge colorScheme={{ LOOKUP: "blue", STOCK_IN: "green", STOCK_OUT: "orange" }[log.action] || "gray"}
                                  fontSize="9px" borderRadius="full" px={2}>
                                  {log.action === "STOCK_IN" ? "Stock In" : log.action === "STOCK_OUT" ? "Stock Out" : "Lookup"}
                                </Badge>
                              </Td>
                              <Td>
                                <Badge colorScheme={{ SUCCESS: "green", NOT_FOUND: "red", ERROR: "orange" }[log.status] || "gray"}
                                  fontSize="9px" borderRadius="full" px={2}>
                                  {log.status === "NOT_FOUND" ? "Not Found" : log.status}
                                </Badge>
                              </Td>
                              <Td fontSize="11px" color={textMuted}>
                                {new Date(log.scanned_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </Td>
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

          {/* ── Tab 4: Logs ──────────────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            {/* Filter bar */}
            <Flex gap={3} mb={5} wrap="wrap" align="flex-end">
              <FormControl w="150px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Action</FormLabel>
                <Select size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  value={logsFilter.action}
                  onChange={(e) => setLogsFilter((f) => ({ ...f, action: e.target.value }))}>
                  <option value="">All Actions</option>
                  <option value="LOOKUP">Lookup</option>
                  <option value="STOCK_IN">Stock In</option>
                  <option value="STOCK_OUT">Stock Out</option>
                </Select>
              </FormControl>
              <FormControl w="160px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Type</FormLabel>
                <Select size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  value={logsFilter.scan_type}
                  onChange={(e) => setLogsFilter((f) => ({ ...f, scan_type: e.target.value }))}>
                  <option value="">All Types</option>
                  <option value="PRODUCT">Product</option>
                  <option value="RAW_MATERIAL">Raw Material</option>
                  <option value="UNKNOWN">Unknown</option>
                </Select>
              </FormControl>
              <FormControl w="140px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Status</FormLabel>
                <Select size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  value={logsFilter.status}
                  onChange={(e) => setLogsFilter((f) => ({ ...f, status: e.target.value }))}>
                  <option value="">All Statuses</option>
                  <option value="SUCCESS">Success</option>
                  <option value="NOT_FOUND">Not Found</option>
                  <option value="ERROR">Error</option>
                </Select>
              </FormControl>
              <Button size="sm" leftIcon={<FiRefreshCw />} variant="outline"
                borderRadius="8px" onClick={loadLogs}>Refresh</Button>
              {(logsFilter.action || logsFilter.scan_type || logsFilter.status) && (
                <Button size="sm" leftIcon={<FiX />} variant="ghost" colorScheme="red"
                  onClick={() => setLogsFilter({ action: "", scan_type: "", status: "" })}>
                  Clear
                </Button>
              )}
              <Text ml="auto" fontSize="12px" color={textMuted} alignSelf="center">
                {logs.length} record{logs.length !== 1 ? "s" : ""}
              </Text>
            </Flex>

            {logsLoading ? (
              <Flex justify="center" py={12} direction="column" align="center" gap={3}>
                <Spinner size="lg" color="blue.400" />
                <Text color="gray.400" fontSize="sm">Loading logs…</Text>
              </Flex>
            ) : logs.length === 0 ? (
              <Center py={16} flexDirection="column" gap={3} color="gray.400">
                <Icon as={FiList} boxSize={10} />
                <Text>No scan logs found. Start scanning to see history here.</Text>
              </Center>
            ) : (
              <SectionCard noPadding>
                <TableContainer>
                  <Table variant="simple" size="sm">
                    <Thead>
                      <Tr bg={subduedBg}>
                        <Th>Barcode</Th>
                        <Th>Type</Th>
                        <Th>Entity</Th>
                        <Th>Action</Th>
                        <Th>Status</Th>
                        <Th isNumeric>Qty</Th>
                        <Th>Device</Th>
                        <Th>Scanned By</Th>
                        <Th>Time</Th>
                        <Th></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {logs.map((log) => (
                        <LogRow key={log.id} log={log}
                          hoverBg={hoverBg} textMuted={textMuted}
                          onDelete={(l) => { setDeleteLogTarget(l); deleteLogDlg.onOpen(); }} />
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </SectionCard>
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>

      <ConfirmDialog
        isOpen={confirmDisc.isOpen}
        onClose={confirmDisc.onClose}
        onConfirm={runConfirm}
        title={confirmState?.title}
        body={confirmState?.body}
        confirmLabel={confirmState?.label}
        colorScheme={confirmState?.scheme}
        isLoading={scanning}
      />

      {/* ── Delete Log Confirmation ──────────────────────────────────────────── */}
      <AlertDialog isOpen={deleteLogDlg.isOpen} onClose={deleteLogDlg.onClose}
        leastDestructiveRef={deleteLogRef} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="16px">
            <AlertDialogHeader fontSize="md" fontWeight="700">Delete Scan Log</AlertDialogHeader>
            <AlertDialogBody fontSize="sm">
              Permanently delete scan log for barcode{" "}
              <strong>{deleteLogTarget?.barcode_value}</strong>? This cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={deleteLogRef} onClick={deleteLogDlg.onClose} size="sm">Keep</Button>
              <Button colorScheme="red" onClick={confirmDeleteLog} size="sm">
                Yes, Delete
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </VStack>
  );
}
