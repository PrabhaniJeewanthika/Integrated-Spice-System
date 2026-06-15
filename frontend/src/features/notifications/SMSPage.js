import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Flex, VStack, HStack, Text, Heading, Button, Input,
  Textarea, Select, Icon, IconButton, Badge, Spinner,
  SimpleGrid, Divider, Center, Tooltip,
  FormControl, FormLabel,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure,
  Alert, AlertIcon,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  useToast, useColorModeValue,
  NumberInput, NumberInputField,
} from "@chakra-ui/react";
import {
  FiSend, FiRefreshCw, FiMessageSquare, FiCheckCircle,
  FiXCircle, FiClock, FiTruck, FiAlertTriangle,
  FiShoppingCart, FiPackage, FiBell, FiBarChart2,
  FiPlus, FiTrash2, FiSearch,
} from "react-icons/fi";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip as ReTooltip, Cell,
} from "recharts";
import { notificationsApi } from "../../api/notifications";
import { suppliersApi }     from "../../api/suppliers";
import { rawMaterialsApi }  from "../../api/rawMaterials";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";

// ── Helpers ───────────────────────────────────────────────────────────────────
const COMPANY = "Paradise Spices & Herbs";
const CONTACT = "+94112345678 | orders@paradisespices.lk";

const SUPPLIER_TYPES = [
  { key: "PURCHASE_REQUEST",     label: "Purchase Request",     icon: FiShoppingCart, color: "#3F51B5" },
  { key: "MATERIAL_REQUIREMENT", label: "Material Requirement", icon: FiPackage,      color: "#7B1FA2" },
  { key: "DELIVERY_REMINDER",    label: "Delivery Reminder",    icon: FiTruck,        color: "#E65100" },
];

const INTERNAL_TYPES = [
  { key: "LOW_STOCK",        label: "Low Stock Alert",    icon: FiAlertTriangle, color: "#D69E2E" },
  { key: "PRODUCTION_ALERT", label: "Production Alert",   icon: FiBell,          color: "#3182CE" },
  { key: "ORDER_ALERT",      label: "Order Alert",        icon: FiMessageSquare, color: "#38A169" },
];

const TYPE_META = {
  PURCHASE_REQUEST:     { label: "Purchase Request",     scheme: "blue"   },
  MATERIAL_REQUIREMENT: { label: "Material Requirement", scheme: "purple" },
  DELIVERY_REMINDER:    { label: "Delivery Reminder",    scheme: "orange" },
  LOW_STOCK:            { label: "Low Stock Alert",      scheme: "yellow" },
  SUPPLY_ORDER:         { label: "Supply Order",         scheme: "blue"   },
  PRODUCTION_ALERT:     { label: "Production Alert",     scheme: "cyan"   },
  ORDER_ALERT:          { label: "Order Alert",          scheme: "green"  },
  SYSTEM:               { label: "System",               scheme: "gray"   },
};

const CHART_COLORS = ["#3F51B5","#E65100","#7B1FA2","#38A169","#D69E2E","#3182CE"];

function buildPurchaseMsg(supplierName, items) {
  const lines = items.filter(i => i.material).map(i => `  - ${i.material}: ${i.qty} ${i.unit}`).join("\n");
  return `${COMPANY} - Purchase Request\nDear ${supplierName},\n\nWe require the following materials urgently:\n${lines}\n\nPlease confirm availability and delivery date.\nContact: ${CONTACT}`;
}

function buildMaterialReqMsg(supplierName, items) {
  const lines = items.filter(i => i.material).map(i => `  - ${i.material}: ${i.qty} ${i.unit}`).join("\n");
  return `${COMPANY} - Material Requirement\nDear ${supplierName},\n\nPlease quote for the following materials:\n${lines}\n\nRespond within 24 hours with pricing and availability.\nContact: ${CONTACT}`;
}

function buildDeliveryMsg(supplierName, deliveryDate, items) {
  const lines = items.filter(i => i.material).map(i => `  - ${i.material}`).join("\n");
  const block = lines ? `Items expected:\n${lines}\n\n` : "";
  return `${COMPANY} - Delivery Reminder\nDear ${supplierName},\n\nReminder for your scheduled delivery on ${deliveryDate || "TBD"}.\n${block}Please confirm or contact us for any changes.\nContact: ${CONTACT}`;
}

function buildLowStockMsg(items) {
  const lines = items.map(i => `  - ${i.material}: ${i.current} ${i.unit} (min: ${i.reorder} ${i.unit})`).join("\n");
  return `${COMPANY} - Low Stock Alert\n\nMaterials below reorder level:\n${lines}\n\nPlease arrange purchase orders immediately.\n- Operations Team`;
}

function buildProductionMsg(alertType, details) {
  return `${COMPANY} - Production Alert\nAlert: ${alertType}\n\n${details}\n\n- Production Manager\nContact: ${CONTACT}`;
}

function buildOrderMsg(customerName, orderId, alertType, details) {
  return `${COMPANY} - Order Update\nDear ${customerName},\n\nYour order #${orderId} has been ${alertType.toLowerCase()}.\n${details}\n\nContact: ${CONTACT}`;
}

// ── Module-level components ───────────────────────────────────────────────────
function KpiCard({ label, value, icon, color, sub, cardBg, borderColor }) {
  return (
    <Box bg={cardBg} borderRadius="14px" p={4} border="1px solid" borderColor={borderColor}
      boxShadow="0 1px 6px rgba(0,0,0,.05)">
      <HStack spacing={3} align="flex-start">
        <Flex w="40px" h="40px" borderRadius="12px" bg={`${color}18`}
          align="center" justify="center" flexShrink={0}>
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

function SmsResultBadge({ status }) {
  return status === "SENT"
    ? <Badge colorScheme="green" borderRadius="full" px={2} fontSize="10px">Sent</Badge>
    : <Badge colorScheme="red"   borderRadius="full" px={2} fontSize="10px">Failed</Badge>;
}

// MaterialRow used inside Supplier SMS forms
function MaterialRow({ row, idx, materials, onChange, onRemove }) {
  const mat = materials.find(m => String(m.id) === String(row.materialId));
  return (
    <HStack spacing={2}>
      <Select size="sm" value={row.materialId} borderRadius="8px" flex={2}
        onChange={e => {
          const m = materials.find(x => String(x.id) === e.target.value);
          onChange(idx, { materialId: e.target.value, material: m?.name || "", unit: m?.unit || "", qty: row.qty });
        }}
        placeholder="Select material…">
        {materials.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
      </Select>
      <NumberInput size="sm" value={row.qty} min={1} flex={1}
        onChange={v => onChange(idx, { ...row, qty: v })}>
        <NumberInputField placeholder="Qty" borderRadius="8px" />
      </NumberInput>
      <Text fontSize="12px" color="gray.500" minW="32px">{mat?.unit || ""}</Text>
      <IconButton icon={<FiTrash2 />} size="xs" variant="ghost" colorScheme="red"
        onClick={() => onRemove(idx)} aria-label="Remove" />
    </HStack>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SMSPage() {
  const cardBg      = useColorModeValue("white", "#1E293B");
  const borderColor = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg   = useColorModeValue("gray.50", "#0F172A");
  const hoverBg     = useColorModeValue("gray.50", "gray.750");
  const textMuted   = useColorModeValue("gray.500", "gray.400");
  const inputBg     = useColorModeValue("white", "#0D1A2D");
  const tabBorder   = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");

  // ── Shared data ───────────────────────────────────────────────────────────
  const [suppliers,  setSuppliers]  = useState([]);
  const [materials,  setMaterials]  = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [stats,      setStats]      = useState(null);
  const [history,    setHistory]    = useState([]);

  const [activeTab,  setActiveTab]  = useState(0);
  const [sending,    setSending]    = useState(false);
  const [statsLoading, setStatsLoading] = useState(false);
  const [histLoading,  setHistLoading]  = useState(false);

  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);

  function askConfirm(title, body, action, label = "Confirm", scheme = "blue") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }

  // ── History filters ───────────────────────────────────────────────────────
  const [histType,   setHistType]   = useState("");
  const [histStatus, setHistStatus] = useState("");
  const [histSearch, setHistSearch] = useState("");

  // ── Supplier SMS state ────────────────────────────────────────────────────
  const [supplierSmsType, setSupplierSmsType] = useState("PURCHASE_REQUEST");
  const [selSupplierId,   setSelSupplierId]   = useState("");
  const [supplierPhone,   setSupplierPhone]   = useState("");
  const [matRows,         setMatRows]         = useState([{ materialId: "", material: "", unit: "", qty: "50" }]);
  const [deliveryDate,    setDeliveryDate]    = useState("");
  const [supplierMsg,     setSupplierMsg]     = useState("");
  const [supplierResult,  setSupplierResult]  = useState(null);

  // ── Internal SMS state ────────────────────────────────────────────────────
  const [internalSmsType, setInternalSmsType] = useState("LOW_STOCK");
  const [internalPhone,   setInternalPhone]   = useState("");
  const [recipientName,   setRecipientName]   = useState("");
  const [alertType,       setAlertType]       = useState("");
  const [alertDetails,    setAlertDetails]    = useState("");
  const [customerId,      setCustomerId]      = useState("");
  const [customerName,    setCustomerName]    = useState("");
  const [orderId,         setOrderId]         = useState("");
  const [internalMsg,     setInternalMsg]     = useState("");
  const [internalResult,  setInternalResult]  = useState(null);

  const toast = useToast();

  // ── Loaders ───────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      const [sRes, mRes] = await Promise.all([suppliersApi.list(), rawMaterialsApi.list()]);
      const suppList = Array.isArray(sRes.data) ? sRes.data : (sRes.data?.results || []);
      const matList  = Array.isArray(mRes.data) ? mRes.data : (mRes.data?.results || []);
      setSuppliers(suppList);
      setMaterials(matList);
      setLowStockItems(matList.filter(m => parseFloat(m.current_stock) <= parseFloat(m.reorder_level)));
    } catch (err) {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    }
  }, [toast]);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const { data } = await notificationsApi.smsStats();
      setStats(data);
    } catch (err) {
      toast({ title: "Failed to load SMS stats", status: "error", duration: 3000 });
    } finally {
      setStatsLoading(false);
    }
  }, [toast]);

  const loadHistory = useCallback(async () => {
    setHistLoading(true);
    try {
      const params = { sms_only: "true" };
      if (histType)   params.type   = histType;
      if (histStatus) params.status = histStatus;
      const { data } = await notificationsApi.list(params);
      setHistory(Array.isArray(data) ? data : (data?.results || []));
    } catch (err) {
      toast({ title: "Failed to load SMS history", status: "error", duration: 3000 });
    } finally {
      setHistLoading(false);
    }
  }, [histType, histStatus, toast]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => {
    if (activeTab === 2) { loadStats(); loadHistory(); }
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (activeTab === 2) loadHistory(); }, [histType, histStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auto-fill supplier phone ───────────────────────────────────────────────
  useEffect(() => {
    const s = suppliers.find(x => String(x.id) === selSupplierId);
    setSupplierPhone(s?.phone || "");
  }, [selSupplierId, suppliers]);

  // ── Auto-preview supplier message ──────────────────────────────────────────
  useEffect(() => {
    const s = suppliers.find(x => String(x.id) === selSupplierId);
    const sName = s?.name || "Supplier";
    const validRows = matRows.filter(r => r.material);
    if (supplierSmsType === "PURCHASE_REQUEST")
      setSupplierMsg(buildPurchaseMsg(sName, validRows));
    else if (supplierSmsType === "MATERIAL_REQUIREMENT")
      setSupplierMsg(buildMaterialReqMsg(sName, validRows));
    else if (supplierSmsType === "DELIVERY_REMINDER")
      setSupplierMsg(buildDeliveryMsg(sName, deliveryDate, validRows));
  }, [supplierSmsType, selSupplierId, matRows, deliveryDate, suppliers]);

  // ── Auto-preview internal message ──────────────────────────────────────────
  useEffect(() => {
    if (internalSmsType === "LOW_STOCK") {
      const items = lowStockItems.map(m => ({
        material: m.name,
        current:  parseFloat(m.current_stock).toFixed(1),
        reorder:  parseFloat(m.reorder_level).toFixed(1),
        unit:     m.unit,
      }));
      setInternalMsg(buildLowStockMsg(items));
    } else if (internalSmsType === "PRODUCTION_ALERT") {
      setInternalMsg(buildProductionMsg(alertType || "Alert", alertDetails));
    } else if (internalSmsType === "ORDER_ALERT") {
      setInternalMsg(buildOrderMsg(customerName || "Customer", orderId || "N/A", alertType || "updated", alertDetails));
    }
  }, [internalSmsType, lowStockItems, alertType, alertDetails, customerName, orderId]);

  // ── Material row helpers ──────────────────────────────────────────────────
  function updateMatRow(idx, val) {
    setMatRows(rows => rows.map((r, i) => i === idx ? { ...r, ...val } : r));
  }
  function addMatRow() {
    setMatRows(rows => [...rows, { materialId: "", material: "", unit: "", qty: "50" }]);
  }
  function removeMatRow(idx) {
    setMatRows(rows => rows.filter((_, i) => i !== idx));
  }

  // ── Send supplier SMS ─────────────────────────────────────────────────────
  async function sendSupplierSms() {
    if (!supplierPhone.trim()) {
      toast({ title: "Enter a phone number", status: "warning", duration: 2000 }); return;
    }
    setSending(true);
    setSupplierResult(null);
    try {
      const s = suppliers.find(x => String(x.id) === selSupplierId);
      const { data } = await notificationsApi.sendSupplierSms({
        sms_type:      supplierSmsType,
        supplier_id:   selSupplierId || null,
        supplier_name: s?.name || "Supplier",
        phone:         supplierPhone,
        message:       supplierMsg,
        items:         matRows.filter(r => r.material),
        delivery_date: deliveryDate,
      });
      setSupplierResult(data);
      toast({
        title: data.ok ? "SMS sent successfully!" : "SMS failed",
        status: data.ok ? "success" : "error",
        duration: 3000,
      });
    } catch (err) {
      toast({ title: "Failed to send SMS", status: "error", duration: 3000 });
    } finally {
      setSending(false);
    }
  }

  // ── Send internal SMS ─────────────────────────────────────────────────────
  async function sendInternalSms() {
    if (!internalPhone.trim()) {
      toast({ title: "Enter a phone number", status: "warning", duration: 2000 }); return;
    }
    setSending(true);
    setInternalResult(null);
    try {
      const { data } = await notificationsApi.sendInternalSms({
        sms_type:       internalSmsType,
        phone:          internalPhone,
        recipient_name: recipientName,
        message:        internalMsg,
        alert_type:     alertType,
        details:        alertDetails,
        customer_name:  customerName,
        order_id:       orderId || 0,
        items: internalSmsType === "LOW_STOCK" ? lowStockItems.map(m => ({
          material: m.name,
          current:  parseFloat(m.current_stock).toFixed(1),
          reorder:  parseFloat(m.reorder_level).toFixed(1),
          unit:     m.unit,
        })) : [],
      });
      setInternalResult(data);
      toast({
        title: data.ok ? "SMS sent successfully!" : "SMS failed",
        status: data.ok ? "success" : "error",
        duration: 3000,
      });
    } catch (err) {
      toast({ title: "Failed to send SMS", status: "error", duration: 3000 });
    } finally {
      setSending(false);
    }
  }

  const filteredHistory = histSearch.trim()
    ? history.filter(h =>
        h.recipient_name?.toLowerCase().includes(histSearch.toLowerCase()) ||
        h.sms_to?.includes(histSearch) ||
        h.title?.toLowerCase().includes(histSearch.toLowerCase())
      )
    : history;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="SMS"
        description="Send SMS notifications to suppliers for material supply requests"
      />

      <Tabs index={activeTab} onChange={setActiveTab} isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorder}>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiTruck}         mr={2} />Supplier SMS</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiBell}          mr={2} />Internal SMS</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiBarChart2}     mr={2} />SMS Management</Tab>
        </TabList>

        <TabPanels>

          {/* ── Tab 1: Supplier SMS ──────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            {/* Type selector */}
            <HStack spacing={3} mb={6} wrap="wrap">
              {SUPPLIER_TYPES.map(t => (
                <Button key={t.key} size="sm" borderRadius="full" fontWeight="700"
                  leftIcon={<Icon as={t.icon} />}
                  colorScheme={supplierSmsType === t.key ? "blue" : "gray"}
                  variant={supplierSmsType === t.key ? "solid" : "outline"}
                  onClick={() => { setSupplierSmsType(t.key); setSupplierResult(null); }}>
                  {t.label}
                </Button>
              ))}
            </HStack>

            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
              {/* Form */}
              <SectionCard title={SUPPLIER_TYPES.find(t => t.key === supplierSmsType)?.label}>
                <VStack spacing={4} align="stretch">
                  {/* Supplier */}
                  <FormControl>
                    <FormLabel fontSize="sm" fontWeight="600">Supplier</FormLabel>
                    <Select value={selSupplierId} onChange={e => setSelSupplierId(e.target.value)}
                      placeholder="Select supplier…" borderRadius="10px" fontSize="sm" bg={inputBg}>
                      {suppliers.map(s => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </Select>
                  </FormControl>

                  {/* Phone */}
                  <FormControl isRequired>
                    <FormLabel fontSize="sm" fontWeight="600">Recipient Phone</FormLabel>
                    <Input value={supplierPhone} onChange={e => setSupplierPhone(e.target.value)}
                      placeholder="+94711234567 or 071XXXXXXX"
                      borderRadius="10px" fontSize="sm" bg={inputBg} />
                  </FormControl>

                  {/* Delivery date (only for reminder) */}
                  {supplierSmsType === "DELIVERY_REMINDER" && (
                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="600">Expected Delivery Date</FormLabel>
                      <Input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)}
                        borderRadius="10px" fontSize="sm" bg={inputBg} />
                    </FormControl>
                  )}

                  {/* Material rows */}
                  <Box>
                    <Flex justify="space-between" align="center" mb={2}>
                      <Text fontSize="sm" fontWeight="600">
                        {supplierSmsType === "DELIVERY_REMINDER" ? "Expected Items" : "Materials Required"}
                      </Text>
                      <Button size="xs" leftIcon={<FiPlus />} variant="ghost" colorScheme="blue"
                        onClick={addMatRow}>Add Row</Button>
                    </Flex>
                    <VStack spacing={2} align="stretch">
                      {matRows.map((row, idx) => (
                        <MaterialRow key={idx} row={row} idx={idx}
                          materials={materials} onChange={updateMatRow} onRemove={removeMatRow} />
                      ))}
                    </VStack>
                  </Box>

                  {/* Result */}
                  {supplierResult && (
                    <Alert status={supplierResult.ok ? "success" : "error"} borderRadius="10px">
                      <AlertIcon />
                      {supplierResult.ok
                        ? `SMS sent to ${supplierResult.phone}`
                        : `Failed: ${supplierResult.error || "Unknown error"}`}
                    </Alert>
                  )}

                  <Button colorScheme="blue" leftIcon={<FiSend />} borderRadius="10px"
                    isLoading={sending}
                    isDisabled={!supplierPhone.trim()}
                    onClick={() => {
                      const s = suppliers.find(x => String(x.id) === selSupplierId);
                      askConfirm(
                        "Send Supplier SMS",
                        `Send ${SUPPLIER_TYPES.find(t => t.key === supplierSmsType)?.label} SMS to ${s?.name || supplierPhone}?`,
                        sendSupplierSms,
                        "Send SMS",
                        "blue"
                      );
                    }}>
                    Send SMS
                  </Button>
                </VStack>
              </SectionCard>

              {/* Message preview */}
              <SectionCard title="Message Preview">
                <Box bg={subduedBg} borderRadius="12px" p={4}
                  border="1px solid" borderColor={borderColor} minH="200px">
                  <Text fontSize="12px" fontFamily="mono" whiteSpace="pre-wrap" color={textMuted}>
                    {supplierMsg || "Message will appear here after filling the form above."}
                  </Text>
                </Box>
                <Flex justify="flex-end" mt={2}>
                  <Text fontSize="11px" color={textMuted}>{supplierMsg.length} chars</Text>
                </Flex>
                <Divider my={4} />
                <Text fontSize="12px" fontWeight="600" color="gray.500" mb={2}>SMS Tips</Text>
                <VStack align="stretch" spacing={1} fontSize="11px" color={textMuted}>
                  <Text>• Use E.164 format: +94XXXXXXXXX or 07XXXXXXXX</Text>
                  <Text>• Standard SMS: 160 chars. This will be split if longer.</Text>
                  <Text>• Twilio will send from your configured FROM number.</Text>
                  <Text>• All SMS are logged in SMS Management tab.</Text>
                </VStack>
              </SectionCard>
            </SimpleGrid>
          </TabPanel>

          {/* ── Tab 2: Internal SMS ──────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            {/* Type selector */}
            <HStack spacing={3} mb={6} wrap="wrap">
              {INTERNAL_TYPES.map(t => (
                <Button key={t.key} size="sm" borderRadius="full" fontWeight="700"
                  leftIcon={<Icon as={t.icon} />}
                  colorScheme={internalSmsType === t.key ? "blue" : "gray"}
                  variant={internalSmsType === t.key ? "solid" : "outline"}
                  onClick={() => { setInternalSmsType(t.key); setInternalResult(null); }}>
                  {t.label}
                </Button>
              ))}
            </HStack>

            <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
              {/* Form */}
              <SectionCard title={INTERNAL_TYPES.find(t => t.key === internalSmsType)?.label}>
                <VStack spacing={4} align="stretch">

                  {/* Low stock — show detected items */}
                  {internalSmsType === "LOW_STOCK" && (
                    <Box bg="orange.50" borderRadius="10px" p={3}
                      border="1px solid" borderColor="orange.200">
                      <Text fontSize="12px" fontWeight="700" color="orange.700" mb={2}>
                        {lowStockItems.length} items below reorder level
                      </Text>
                      {lowStockItems.length === 0 ? (
                        <Text fontSize="12px" color="orange.600">All stock levels are healthy.</Text>
                      ) : lowStockItems.slice(0, 5).map(m => (
                        <Text key={m.id} fontSize="11px" color="orange.700">
                          • {m.name}: {m.current_stock} / {m.reorder_level} {m.unit}
                        </Text>
                      ))}
                      {lowStockItems.length > 5 && (
                        <Text fontSize="11px" color="orange.500">+{lowStockItems.length - 5} more</Text>
                      )}
                    </Box>
                  )}

                  {/* Production / Order extra fields */}
                  {(internalSmsType === "PRODUCTION_ALERT" || internalSmsType === "ORDER_ALERT") && (
                    <>
                      <FormControl>
                        <FormLabel fontSize="sm" fontWeight="600">Alert Type</FormLabel>
                        <Select value={alertType} onChange={e => setAlertType(e.target.value)}
                          placeholder="Select alert type…" borderRadius="10px" fontSize="sm" bg={inputBg}>
                          {internalSmsType === "PRODUCTION_ALERT" ? (
                            <>
                              <option value="Stage Completed">Stage Completed</option>
                              <option value="Batch Delayed">Batch Delayed</option>
                              <option value="Quality Issue">Quality Issue</option>
                              <option value="Production Stopped">Production Stopped</option>
                              <option value="Batch Ready">Batch Ready</option>
                            </>
                          ) : (
                            <>
                              <option value="Confirmed">Order Confirmed</option>
                              <option value="Ready for Pickup">Ready for Pickup</option>
                              <option value="Dispatched">Order Dispatched</option>
                              <option value="Delivered">Order Delivered</option>
                              <option value="Delayed">Order Delayed</option>
                              <option value="Cancelled">Order Cancelled</option>
                            </>
                          )}
                        </Select>
                      </FormControl>
                      {internalSmsType === "ORDER_ALERT" && (
                        <SimpleGrid columns={2} spacing={3}>
                          <FormControl>
                            <FormLabel fontSize="sm" fontWeight="600">Order #</FormLabel>
                            <Input value={orderId} onChange={e => setOrderId(e.target.value)}
                              placeholder="e.g. 1234" borderRadius="10px" fontSize="sm" bg={inputBg} />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="sm" fontWeight="600">Customer Name</FormLabel>
                            <Input value={customerName} onChange={e => setCustomerName(e.target.value)}
                              placeholder="Customer" borderRadius="10px" fontSize="sm" bg={inputBg} />
                          </FormControl>
                        </SimpleGrid>
                      )}
                      <FormControl>
                        <FormLabel fontSize="sm" fontWeight="600">Additional Details</FormLabel>
                        <Textarea value={alertDetails} onChange={e => setAlertDetails(e.target.value)}
                          placeholder="Additional information…" rows={2}
                          borderRadius="10px" fontSize="sm" bg={inputBg} />
                      </FormControl>
                    </>
                  )}

                  {/* Recipient */}
                  <SimpleGrid columns={2} spacing={3}>
                    <FormControl>
                      <FormLabel fontSize="sm" fontWeight="600">Recipient Name</FormLabel>
                      <Input value={recipientName} onChange={e => setRecipientName(e.target.value)}
                        placeholder="Manager / Customer" borderRadius="10px" fontSize="sm" bg={inputBg} />
                    </FormControl>
                    <FormControl isRequired>
                      <FormLabel fontSize="sm" fontWeight="600">Phone Number</FormLabel>
                      <Input value={internalPhone} onChange={e => setInternalPhone(e.target.value)}
                        placeholder="+94711234567" borderRadius="10px" fontSize="sm" bg={inputBg} />
                    </FormControl>
                  </SimpleGrid>

                  {/* Result */}
                  {internalResult && (
                    <Alert status={internalResult.ok ? "success" : "error"} borderRadius="10px">
                      <AlertIcon />
                      {internalResult.ok
                        ? `SMS sent to ${internalResult.phone}`
                        : `Failed: ${internalResult.error || "Check Twilio credentials"}`}
                    </Alert>
                  )}

                  <Button colorScheme="blue" leftIcon={<FiSend />} borderRadius="10px"
                    isLoading={sending}
                    isDisabled={!internalPhone.trim()}
                    onClick={() => askConfirm(
                      "Send Internal SMS",
                      `Send ${INTERNAL_TYPES.find(t => t.key === internalSmsType)?.label} to ${recipientName || internalPhone}?`,
                      sendInternalSms,
                      "Send SMS",
                      "blue"
                    )}>
                    Send SMS
                  </Button>
                </VStack>
              </SectionCard>

              {/* Message preview */}
              <SectionCard title="Message Preview">
                <Box bg={subduedBg} borderRadius="12px" p={4}
                  border="1px solid" borderColor={borderColor} minH="200px">
                  <Text fontSize="12px" fontFamily="mono" whiteSpace="pre-wrap" color={textMuted}>
                    {internalMsg || "Message will appear here after filling the form above."}
                  </Text>
                </Box>
                <Flex justify="flex-end" mt={2}>
                  <Text fontSize="11px" color={textMuted}>{internalMsg.length} chars</Text>
                </Flex>
                <Divider my={4} />
                <Text fontSize="12px" fontWeight="600" color="gray.500" mb={2}>About Internal SMS</Text>
                <VStack align="stretch" spacing={1} fontSize="11px" color={textMuted}>
                  <Text>• Low Stock: auto-includes all items below reorder level.</Text>
                  <Text>• Production Alerts: sent to production manager / supervisor.</Text>
                  <Text>• Order Alerts: can go to the customer or internal team.</Text>
                  <Text>• All sent SMS are logged and visible in SMS Management.</Text>
                </VStack>
              </SectionCard>
            </SimpleGrid>
          </TabPanel>

          {/* ── Tab 3: SMS Management ────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Flex justify="space-between" align="center" mb={5} wrap="wrap" gap={3}>
              <Text fontWeight="700" fontSize="sm">SMS History & Delivery Status</Text>
              <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost"
                onClick={() => { loadStats(); loadHistory(); }}
                isLoading={statsLoading || histLoading}>
                Refresh
              </Button>
            </Flex>

            {/* Stats */}
            {statsLoading ? (
              <Flex justify="center" py={6}><Spinner size="md" color="blue.400" /></Flex>
            ) : stats ? (
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
                <KpiCard label="Total Sent"    value={stats.total_sent}
                  icon={FiCheckCircle} color="#38A169" cardBg={cardBg} borderColor={borderColor} />
                <KpiCard label="Today Sent"    value={stats.today_sent}
                  icon={FiSend}        color="#3F51B5" sub="Today only" cardBg={cardBg} borderColor={borderColor} />
                <KpiCard label="Failed"        value={stats.total_failed}
                  icon={FiXCircle}     color="#E53E3E" cardBg={cardBg} borderColor={borderColor} />
                <KpiCard label="Success Rate"  value={`${stats.success_rate}%`}
                  icon={FiBarChart2}   color="#7B1FA2" cardBg={cardBg} borderColor={borderColor} />
              </SimpleGrid>
            ) : null}

            {/* Category breakdown */}
            {stats?.by_category && (
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5} mb={6}>
                <SectionCard title="SMS by Category">
                  <VStack align="stretch" spacing={3}>
                    {Object.entries(stats.by_category).map(([cat, counts], i) => {
                      const total = (counts.sent || 0) + (counts.failed || 0);
                      const pct   = total ? Math.round((counts.sent || 0) / total * 100) : 0;
                      return (
                        <Box key={cat}>
                          <Flex justify="space-between" mb={1}>
                            <Text fontSize="12px" fontWeight="600">{cat}</Text>
                            <Text fontSize="11px" color={textMuted}>
                              {counts.sent || 0} sent / {counts.failed || 0} failed
                            </Text>
                          </Flex>
                          <Box h="6px" borderRadius="full" bg="gray.100">
                            <Box h="6px" borderRadius="full" w={`${pct}%`}
                              bg={CHART_COLORS[i % CHART_COLORS.length]} />
                          </Box>
                        </Box>
                      );
                    })}
                  </VStack>
                </SectionCard>

                {stats.daily_7days?.length > 0 && (
                  <SectionCard title="Daily Activity (7 days)">
                    <ResponsiveContainer width="100%" height={160}>
                      <BarChart data={stats.daily_7days}
                        margin={{ top: 5, right: 10, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="date" tick={{ fontSize: 9 }} angle={-30} textAnchor="end"
                          tickFormatter={d => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })} />
                        <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                        <ReTooltip />
                        <Bar dataKey="sent"   name="Sent"   fill="#38A169" radius={[3,3,0,0]} />
                        <Bar dataKey="failed" name="Failed" fill="#E53E3E" radius={[3,3,0,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </SectionCard>
                )}
              </SimpleGrid>
            )}

            {/* History filter */}
            <Flex gap={3} mb={4} wrap="wrap" align="flex-end">
              <FormControl w="160px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Type</FormLabel>
                <Select size="sm" borderRadius="8px" bg={inputBg} value={histType}
                  onChange={e => setHistType(e.target.value)}>
                  <option value="">All Types</option>
                  {Object.entries(TYPE_META).map(([k, v]) => (
                    <option key={k} value={k}>{v.label}</option>
                  ))}
                </Select>
              </FormControl>
              <FormControl w="140px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Status</FormLabel>
                <Select size="sm" borderRadius="8px" bg={inputBg} value={histStatus}
                  onChange={e => setHistStatus(e.target.value)}>
                  <option value="">All</option>
                  <option value="SENT">Sent</option>
                  <option value="FAILED">Failed</option>
                </Select>
              </FormControl>
              <FormControl w="220px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Search</FormLabel>
                <Input size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  placeholder="Recipient, phone, title…" value={histSearch}
                  onChange={e => setHistSearch(e.target.value)} />
              </FormControl>
            </Flex>

            {/* History table */}
            <SectionCard noPadding>
              <TableContainer>
                <Table variant="simple" size="sm">
                  <Thead>
                    <Tr bg={subduedBg}>
                      <Th>Date & Time</Th>
                      <Th>Type</Th>
                      <Th>Category</Th>
                      <Th>Title</Th>
                      <Th>Recipient</Th>
                      <Th>Phone</Th>
                      <Th>Status</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {histLoading ? (
                      <Tr><Td colSpan={7}><Center py={6}><Spinner size="md" color="blue.400" /></Center></Td></Tr>
                    ) : filteredHistory.length === 0 ? (
                      <Tr><Td colSpan={7}>
                        <Center py={8} color="gray.400">
                          <VStack spacing={1}>
                            <Icon as={FiMessageSquare} boxSize={7} />
                            <Text fontSize="sm">No SMS records found. Send your first SMS above.</Text>
                          </VStack>
                        </Center>
                      </Td></Tr>
                    ) : filteredHistory.map(h => {
                      const meta = TYPE_META[h.type] || { label: h.type, scheme: "gray" };
                      return (
                        <Tr key={h.id} _hover={{ bg: hoverBg }}>
                          <Td fontSize="11px" color={textMuted} whiteSpace="nowrap">
                            {new Date(h.created_at).toLocaleString("en-US", {
                              month: "short", day: "numeric",
                              hour: "2-digit", minute: "2-digit",
                            })}
                          </Td>
                          <Td>
                            <Badge colorScheme={meta.scheme} fontSize="9px"
                              borderRadius="full" px={2}>{meta.label}</Badge>
                          </Td>
                          <Td fontSize="11px" color={textMuted}>{h.category}</Td>
                          <Td fontSize="12px" maxW="200px">
                            <Text noOfLines={1} title={h.title}>{h.title}</Text>
                          </Td>
                          <Td fontSize="12px">{h.recipient_name || "—"}</Td>
                          <Td fontSize="12px" fontFamily="mono" color={textMuted}>{h.sms_to}</Td>
                          <Td><SmsResultBadge status={h.status} /></Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </TableContainer>
            </SectionCard>

            {filteredHistory.length > 0 && (
              <Text fontSize="12px" color={textMuted} mt={2} textAlign="right">
                Showing {filteredHistory.length} records
              </Text>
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
        isLoading={sending}
      />
    </VStack>
  );
}
