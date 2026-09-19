import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Flex, HStack, VStack, Text, Button, Input, InputGroup, InputLeftElement,
  Icon, IconButton, Badge, Spinner, Select, Textarea,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton,
  AlertDialog, AlertDialogBody, AlertDialogFooter,
  AlertDialogHeader, AlertDialogContent, AlertDialogOverlay,
  FormControl, FormLabel, NumberInput, NumberInputField,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  SimpleGrid, Tooltip, useDisclosure, useColorModeValue,
  Divider, Center,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  Menu, MenuButton, MenuList, MenuItem,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiPlus, FiEdit2, FiFileText, FiTrendingUp,
  FiClock, FiX, FiBarChart2, FiChevronLeft, FiChevronRight,
  FiChevronDown, FiRefreshCw, FiDownload, FiList, FiSearch, FiTrash2,
} from "react-icons/fi";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip, Cell,
} from "recharts";
import { saveAs } from "file-saver";
import { ordersApi } from "../../api/orders";
import { productsApi } from "../../api/products";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";

function drfError(err, fallback = "Something went wrong.") {
  const d = err?.response?.data;
  if (!d) return fallback;
  if (typeof d === "string") return d;
  if (d.detail) return Array.isArray(d.detail) ? d.detail[0] : d.detail;
  const first = Object.values(d)[0];
  return Array.isArray(first) ? first[0] : first || fallback;
}

// ── Constants ──────────────────────────────────────────────────────────────────
const STATUS_CONFIG = {
  PENDING:   { label: "Pending",   scheme: "yellow", color: "#D69E2E", next: ["CONFIRMED","CANCELLED"] },
  CONFIRMED: { label: "Confirmed", scheme: "blue",   color: "#3182CE", next: ["FULFILLED","CANCELLED"] },
  FULFILLED: { label: "Fulfilled", scheme: "green",  color: "#38A169", next: [] },
  CANCELLED: { label: "Cancelled", scheme: "red",    color: "#E53E3E", next: [] },
};
const STATUS_KEYS = ["PENDING","CONFIRMED","FULFILLED","CANCELLED"];

const PAYMENT_CONFIG = {
  UNPAID:   { label: "Unpaid",   scheme: "red"    },
  PARTIAL:  { label: "Partial",  scheme: "orange" },
  PAID:     { label: "Paid",     scheme: "green"  },
  REFUNDED: { label: "Refunded", scheme: "purple" },
};

const CHART_COLORS = ["#3F51B5","#75B841","#E65100","#7B1FA2","#C62828","#355FB0","#6E3710","#F57F17"];
const PAGE_SIZE = 50;

const EMPTY_FORM = {
  customer_name: "", customer_phone: "", customer_email: "",
  product: "", quantity: "", unit_price: "",
  order_date: new Date().toISOString().slice(0, 10),
  delivery_date: "", status: "PENDING",
  payment_status: "UNPAID", payment_amount: "0",
  shipping_address: "", notes: "",
};

// ── Module-level sub-components ───────────────────────────────────────────────
function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || { label: status, scheme: "gray" };
  return (
    <Badge colorScheme={cfg.scheme} fontSize="10px" borderRadius="full" px={2}>
      {cfg.label}
    </Badge>
  );
}

function PaymentBadge({ paymentStatus }) {
  const cfg = PAYMENT_CONFIG[paymentStatus] || { label: paymentStatus, scheme: "gray" };
  return (
    <Badge colorScheme={cfg.scheme} fontSize="10px" borderRadius="full" px={2}>
      {cfg.label}
    </Badge>
  );
}

function KpiCard({ label, value, sub, color, icon, cardBg, borderColor }) {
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

function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <Box bg="white" border="1px solid" borderColor="gray.200" borderRadius="10px"
      px={3} py={2} shadow="md" fontSize="12px">
      <Text fontWeight="700" mb={1}>{label}</Text>
      {payload.map((p) => (
        <Text key={p.dataKey} color={p.color}>
          {p.name}:{" "}
          <strong>
            {typeof p.value === "number"
              ? (p.name?.toLowerCase().includes("revenue")
                  ? `LKR ${p.value.toLocaleString()}`
                  : p.value)
              : p.value}
          </strong>
        </Text>
      ))}
    </Box>
  );
}

function OrderKanbanCard({ order, onEdit, onStatusMove, onCancel, textMuted, cardBg, borderColor }) {
  const cfg      = STATUS_CONFIG[order.status] || {};
  const nextList = cfg.next || [];
  return (
    <Box bg={cardBg} borderRadius="12px" p={3} border="1px solid" borderColor={borderColor}
      borderLeft="3px solid" borderLeftColor={cfg.color || "gray.300"}
      boxShadow="0 1px 4px rgba(0,0,0,.06)" _hover={{ boxShadow: "md" }} transition="box-shadow .15s">
      <Flex justify="space-between" align="flex-start" mb={2}>
        <Text fontSize="11px" fontWeight="800" color="gray.400">#{order.id}</Text>
        <PaymentBadge paymentStatus={order.payment_status} />
      </Flex>
      <Text fontWeight="700" fontSize="13px" noOfLines={1}>{order.customer_name}</Text>
      <Text fontSize="12px" color={textMuted} noOfLines={1} mt="1px">{order.product_name}</Text>
      <HStack justify="space-between" mt={2}>
        <Text fontSize="12px" color={textMuted}>
          ×{Number(order.quantity).toFixed(0)} {order.product_unit}
        </Text>
        <Text fontSize="13px" fontWeight="700" color="green.600">
          LKR {Number(order.total_amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}
        </Text>
      </HStack>
      <Text fontSize="11px" color={textMuted} mt={1}>
        {new Date(order.order_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
        {order.delivery_date &&
          ` → ${new Date(order.delivery_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
      </Text>
      <HStack mt={3} spacing={1} justify="flex-end">
        <Tooltip label="Edit">
          <IconButton icon={<FiEdit2 />} size="xs" variant="ghost" colorScheme="gray"
            onClick={() => onEdit(order)} aria-label="Edit" />
        </Tooltip>
        {nextList.filter((s) => s !== "CANCELLED").map((s) => (
          <Button key={s} size="xs" colorScheme={STATUS_CONFIG[s]?.scheme}
            borderRadius="6px" fontWeight="700" fontSize="10px"
            onClick={() => onStatusMove(order.id, s)}>
            {STATUS_CONFIG[s]?.label}
          </Button>
        ))}
        {order.status !== "CANCELLED" && order.status !== "FULFILLED" && (
          <Tooltip label="Cancel">
            <IconButton icon={<FiX />} size="xs" variant="ghost" colorScheme="red"
              onClick={() => onCancel(order)} aria-label="Cancel" />
          </Tooltip>
        )}
      </HStack>
    </Box>
  );
}

function OrderForm({ form, setForm, products, isEdit, inputBg, borderColor }) {
  const liveTotal =
    form.quantity && form.unit_price && parseFloat(form.unit_price) > 0
      ? (parseFloat(form.quantity) * parseFloat(form.unit_price)).toFixed(2)
      : null;

  return (
    <VStack spacing={4}>
      <SimpleGrid columns={2} spacing={4} w="full">
        <FormControl isRequired gridColumn="span 2">
          <FormLabel fontSize="sm" fontWeight="600">Customer Name</FormLabel>
          <Input value={form.customer_name}
            onChange={(e) => setForm((f) => ({ ...f, customer_name: e.target.value }))}
            placeholder="Full name" borderRadius="10px" fontSize="sm" bg={inputBg} />
        </FormControl>
        <FormControl>
          <FormLabel fontSize="sm" fontWeight="600">Phone</FormLabel>
          <Input value={form.customer_phone}
            onChange={(e) => setForm((f) => ({ ...f, customer_phone: e.target.value }))}
            placeholder="+94 77…" borderRadius="10px" fontSize="sm" bg={inputBg} />
        </FormControl>
        <FormControl>
          <FormLabel fontSize="sm" fontWeight="600">Email</FormLabel>
          <Input type="email" value={form.customer_email}
            onChange={(e) => setForm((f) => ({ ...f, customer_email: e.target.value }))}
            placeholder="customer@email.com" borderRadius="10px" fontSize="sm" bg={inputBg} />
        </FormControl>
      </SimpleGrid>

      <Divider />

      <SimpleGrid columns={2} spacing={4} w="full">
        <FormControl isRequired gridColumn="span 2">
          <FormLabel fontSize="sm" fontWeight="600">Product</FormLabel>
          <Select value={form.product}
            onChange={(e) => {
              const prod = products.find((p) => String(p.id) === e.target.value);
              setForm((f) => ({
                ...f, product: e.target.value,
                unit_price: prod?.selling_price != null ? String(prod.selling_price) : f.unit_price,
              }));
            }}
            placeholder="Select product…" borderRadius="10px" fontSize="sm" bg={inputBg}>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.unit}) — LKR {Number(p.selling_price).toFixed(2)}
              </option>
            ))}
          </Select>
        </FormControl>
        <FormControl isRequired>
          <FormLabel fontSize="sm" fontWeight="600">Quantity</FormLabel>
          <NumberInput value={form.quantity} min={0.01}
            onChange={(v) => setForm((f) => ({ ...f, quantity: v }))}>
            <NumberInputField placeholder="0" borderRadius="10px" fontSize="sm" bg={inputBg} />
          </NumberInput>
        </FormControl>
        <FormControl isRequired>
          <FormLabel fontSize="sm" fontWeight="600">Unit Price (LKR)</FormLabel>
          <NumberInput value={form.unit_price} min={0}
            onChange={(v) => setForm((f) => ({ ...f, unit_price: v }))}>
            <NumberInputField placeholder="0.00" borderRadius="10px" fontSize="sm" bg={inputBg} />
          </NumberInput>
        </FormControl>
        {liveTotal && (
          <Box gridColumn="span 2" p={3} bg="green.50" borderRadius="10px"
            border="1px solid" borderColor="green.200">
            <Text fontSize="11px" fontWeight="700" color="green.600">Order Total</Text>
            <Text fontSize="22px" fontWeight="800" color="green.700">
              LKR {Number(liveTotal).toLocaleString("en-US", { minimumFractionDigits: 2 })}
            </Text>
          </Box>
        )}
      </SimpleGrid>

      <Divider />

      <SimpleGrid columns={2} spacing={4} w="full">
        <FormControl isRequired>
          <FormLabel fontSize="sm" fontWeight="600">Order Date</FormLabel>
          <Input type="date" value={form.order_date}
            onChange={(e) => setForm((f) => ({ ...f, order_date: e.target.value }))}
            borderRadius="10px" fontSize="sm" bg={inputBg} />
        </FormControl>
        <FormControl>
          <FormLabel fontSize="sm" fontWeight="600">Delivery Date</FormLabel>
          <Input type="date" value={form.delivery_date}
            onChange={(e) => setForm((f) => ({ ...f, delivery_date: e.target.value }))}
            borderRadius="10px" fontSize="sm" bg={inputBg} />
        </FormControl>
        {isEdit && (
          <FormControl>
            <FormLabel fontSize="sm" fontWeight="600">Order Status</FormLabel>
            <Select value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              borderRadius="10px" fontSize="sm" bg={inputBg}>
              {STATUS_KEYS.map((s) => (
                <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
              ))}
            </Select>
          </FormControl>
        )}
        <FormControl>
          <FormLabel fontSize="sm" fontWeight="600">Payment Status</FormLabel>
          <Select value={form.payment_status}
            onChange={(e) => setForm((f) => ({ ...f, payment_status: e.target.value }))}
            borderRadius="10px" fontSize="sm" bg={inputBg}>
            {Object.entries(PAYMENT_CONFIG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </Select>
        </FormControl>
        {form.payment_status === "PARTIAL" && (
          <FormControl>
            <FormLabel fontSize="sm" fontWeight="600">Amount Paid (LKR)</FormLabel>
            <NumberInput value={form.payment_amount} min={0}
              onChange={(v) => setForm((f) => ({ ...f, payment_amount: v }))}>
              <NumberInputField placeholder="0.00" borderRadius="10px" fontSize="sm" bg={inputBg} />
            </NumberInput>
          </FormControl>
        )}
      </SimpleGrid>

      <FormControl>
        <FormLabel fontSize="sm" fontWeight="600">Shipping Address</FormLabel>
        <Textarea value={form.shipping_address}
          onChange={(e) => setForm((f) => ({ ...f, shipping_address: e.target.value }))}
          placeholder="Delivery address…" rows={2} borderRadius="10px" fontSize="sm" bg={inputBg} />
      </FormControl>
      <FormControl>
        <FormLabel fontSize="sm" fontWeight="600">Notes</FormLabel>
        <Textarea value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          placeholder="Special instructions…" rows={2} borderRadius="10px" fontSize="sm" bg={inputBg} />
      </FormControl>
    </VStack>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function OrdersPage() {
  const cardBg         = useColorModeValue("white", "#1E293B");
  const borderColor    = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg      = useColorModeValue("gray.50", "#0F172A");
  const hoverBg        = useColorModeValue("gray.50", "gray.750");
  const textMuted      = useColorModeValue("gray.500", "gray.400");
  const tabBorderColor = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");
  const inputBg        = useColorModeValue("white", "#0D1A2D");

  // ── Page data ─────────────────────────────────────────────────────────────
  const [orders,       setOrders]       = useState([]);
  const [totalCount,   setTotalCount]   = useState(0);
  const [products,     setProducts]     = useState([]);
  const [statusCounts, setStatusCounts] = useState({});
  const [kanbanOrders, setKanbanOrders] = useState([]);

  // ── Loading flags ──────────────────────────────────────────────────────────
  const [loading,          setLoading]          = useState(true);
  const [loadError,        setLoadError]        = useState(null);
  const [kanbanLoading,    setKanbanLoading]    = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [saving,           setSaving]           = useState(false);

  // ── UI state ───────────────────────────────────────────────────────────────
  const [activeTab,     setActiveTab]     = useState(0);
  const [currentPage,   setCurrentPage]   = useState(1);
  const [filterStatus,  setFilterStatus]  = useState("ALL");
  const [searchDraft,   setSearchDraft]   = useState("");
  const [search,        setSearch]        = useState("");
  const [analytics,     setAnalytics]     = useState(null);
  const [analyticsDays, setAnalyticsDays] = useState(30);

  // ── Report filters ─────────────────────────────────────────────────────────
  const [rptStatus,   setRptStatus]   = useState("");
  const [rptProduct,  setRptProduct]  = useState("");
  const [rptCustomer, setRptCustomer] = useState("");
  const [rptDateFrom, setRptDateFrom] = useState("");
  const [rptDateTo,   setRptDateTo]   = useState("");
  const [rptOrders,   setRptOrders]   = useState([]);
  const [rptLoading,  setRptLoading]  = useState(false);

  // ── Modals / refs ──────────────────────────────────────────────────────────
  const [editOrder,    setEditOrder]    = useState(null);
  const [editForm,     setEditForm]     = useState(EMPTY_FORM);
  const [createForm,   setCreateForm]   = useState(EMPTY_FORM);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const cancelRef   = useRef();
  const deleteRef   = useRef();
  const createModal = useDisclosure();
  const editModal   = useDisclosure();
  const cancelDlg   = useDisclosure();
  const deleteDlg   = useDisclosure();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const toast       = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() {
    confirmDisc.onClose();
    confirmState?.action();
  }

  // ── Debounce search input ─────────────────────────────────────────────────
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchDraft);
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchDraft]);

  // Reset page when filter changes
  useEffect(() => { setCurrentPage(1); }, [filterStatus]);

  // ── Loaders ───────────────────────────────────────────────────────────────
  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = { page: currentPage, page_size: PAGE_SIZE };
      if (filterStatus !== "ALL") params.status = filterStatus;
      if (search.trim()) params.search = search.trim();

      const [oRes, sRes] = await Promise.all([
        ordersApi.list(params),
        ordersApi.summary(),
      ]);

      setOrders(oRes.data.results || []);
      setTotalCount(oRes.data.count || 0);
      setStatusCounts(sRes.data.by_status || {});
    } catch (err) {
      const msg = err?.code === "ECONNABORTED"
        ? "Request timed out — is the backend running?"
        : err?.response
          ? `Server error ${err.response.status}`
          : "Cannot reach server — run: python manage.py runserver";
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [currentPage, filterStatus, search]);

  const loadProducts = useCallback(async () => {
    try {
      const { data } = await productsApi.list();
      setProducts(Array.isArray(data) ? data : (data?.results || []));
    } catch (_err) {
      // non-blocking
    }
  }, []);

  const loadKanban = useCallback(async () => {
    setKanbanLoading(true);
    try {
      const { data } = await ordersApi.kanban();
      setKanbanOrders(data.results || []);
    } catch (err) {
      toast({ title: "Failed to load kanban", status: "error", duration: 3000 });
    } finally {
      setKanbanLoading(false);
    }
  }, [toast]);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setAnalytics(null);
    try {
      const { data } = await ordersApi.analytics(analyticsDays);
      setAnalytics(data);
    } catch (err) {
      toast({ title: "Failed to load analytics", status: "error", duration: 3000 });
    } finally {
      setAnalyticsLoading(false);
    }
  }, [analyticsDays, toast]);

  const loadReport = useCallback(async () => {
    setRptLoading(true);
    try {
      const params = {};
      if (rptStatus)   params.status   = rptStatus;
      if (rptProduct)  params.product  = rptProduct;
      if (rptDateFrom) params.date_from = rptDateFrom;
      if (rptDateTo)   params.date_to   = rptDateTo;
      if (rptCustomer.trim()) params.search = rptCustomer.trim();
      const { data } = await ordersApi.export(params);
      setRptOrders(data.results || []);
    } catch (err) {
      toast({ title: "Failed to load report", status: "error", duration: 3000 });
    } finally {
      setRptLoading(false);
    }
  }, [rptStatus, rptProduct, rptCustomer, rptDateFrom, rptDateTo, toast]);

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => { loadOrders(); }, [loadOrders]);
  useEffect(() => { loadProducts(); }, [loadProducts]);
  useEffect(() => {
    if (activeTab === 1) loadKanban();
    if (activeTab === 2) loadAnalytics();
    if (activeTab === 3) loadReport();
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (activeTab === 2) loadAnalytics();
  }, [analyticsDays]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Pagination helpers ────────────────────────────────────────────────────
  const totalPages  = Math.ceil(totalCount / PAGE_SIZE) || 1;
  const startRecord = (currentPage - 1) * PAGE_SIZE + 1;
  const endRecord   = Math.min(currentPage * PAGE_SIZE, totalCount);

  // ── CRUD ──────────────────────────────────────────────────────────────────
  async function createOrder() {
    setSaving(true);
    try {
      await ordersApi.create({
        ...createForm,
        unit_price:     parseFloat(createForm.unit_price) || 0,
        quantity:       parseFloat(createForm.quantity),
        payment_amount: parseFloat(createForm.payment_amount) || 0,
        delivery_date:  createForm.delivery_date || null,
      });
      toast({ title: "Order created", status: "success", duration: 2000 });
      createModal.onClose();
      setCreateForm(EMPTY_FORM);
      loadOrders();
    } catch (err) {
      toast({ title: drfError(err, "Failed to create order"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  function openEdit(order) {
    setEditOrder(order);
    setEditForm({
      customer_name:    order.customer_name,
      customer_phone:   order.customer_phone  || "",
      customer_email:   order.customer_email  || "",
      product:          String(order.product),
      quantity:         String(order.quantity),
      unit_price:       String(order.unit_price),
      order_date:       order.order_date,
      delivery_date:    order.delivery_date   || "",
      status:           order.status,
      payment_status:   order.payment_status,
      payment_amount:   String(order.payment_amount || 0),
      shipping_address: order.shipping_address || "",
      notes:            order.notes           || "",
    });
    editModal.onOpen();
  }

  async function saveEdit() {
    setSaving(true);
    try {
      await ordersApi.update(editOrder.id, {
        ...editForm,
        unit_price:     parseFloat(editForm.unit_price) || 0,
        quantity:       parseFloat(editForm.quantity),
        payment_amount: parseFloat(editForm.payment_amount) || 0,
        delivery_date:  editForm.delivery_date || null,
      });
      toast({ title: "Order updated", status: "success", duration: 2000 });
      editModal.onClose();
      loadOrders();
    } catch (err) {
      toast({ title: drfError(err, "Failed to update order"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusMove(id, newStatus) {
    try {
      await ordersApi.updateStatus(id, newStatus);
      toast({ title: `Moved to ${STATUS_CONFIG[newStatus]?.label}`, status: "success", duration: 1800 });
      loadOrders();
      if (activeTab === 1) loadKanban();
    } catch (err) {
      toast({ title: drfError(err, "Status update failed"), status: "error", duration: 3000 });
    }
  }

  async function confirmCancel() {
    setSaving(true);
    try {
      await ordersApi.updateStatus(cancelTarget.id, "CANCELLED");
      toast({ title: `Order #${cancelTarget.id} cancelled`, status: "info", duration: 2000 });
      cancelDlg.onClose();
      loadOrders();
      if (activeTab === 1) loadKanban();
    } catch (err) {
      toast({ title: drfError(err, "Cancel failed"), status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await ordersApi.remove(deleteTarget.id);
      toast({ title: `Order #${deleteTarget.id} deleted`, status: "success", duration: 2000 });
      deleteDlg.onClose();
      loadOrders();
      if (activeTab === 1) loadKanban();
    } catch (err) {
      toast({ title: drfError(err, "Delete failed"), status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  // ── CSV export ────────────────────────────────────────────────────────────
  function exportCSV() {
    const headers = [
      "Order#","Customer","Phone","Email","Product","Qty",
      "Unit Price","Total (LKR)","Order Date","Delivery Date",
      "Status","Payment Status","Amount Paid","Shipping","Notes",
    ];
    const rows = rptOrders.map((o) => [
      o.id, o.customer_name, o.customer_phone || "", o.customer_email || "",
      o.product_name, Number(o.quantity).toFixed(2),
      Number(o.unit_price).toFixed(2), Number(o.total_amount).toFixed(2),
      o.order_date, o.delivery_date || "",
      o.status, o.payment_status,
      Number(o.payment_amount || 0).toFixed(2),
      o.shipping_address || "", o.notes || "",
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    saveAs(
      new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }),
      `orders-${new Date().toISOString().slice(0, 10)}.csv`
    );
  }

  // ── Error / loading states ────────────────────────────────────────────────
  if (loading && orders.length === 0) {
    return (
      <Flex justify="center" align="center" minH="300px" direction="column" gap={3}>
        <Spinner size="xl" color="blue.500" thickness="3px" />
        <Text color="gray.400" fontSize="sm">Loading orders…</Text>
      </Flex>
    );
  }

  if (loadError && orders.length === 0) {
    return (
      <Flex justify="center" align="center" minH="300px" direction="column" gap={4}>
        <Text fontSize="3xl">⚠️</Text>
        <Text fontWeight="700" fontSize="md" color="red.500">Failed to load orders</Text>
        <Text fontSize="sm" color="gray.500" textAlign="center" maxW="400px">{loadError}</Text>
        <Button colorScheme="blue" borderRadius="10px" onClick={loadOrders}>Retry</Button>
      </Flex>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="Order Management"
        description="Track and manage customer orders from creation to fulfillment"
      >
        <Button leftIcon={<FiPlus />} colorScheme="blue" borderRadius="10px" fontWeight="700"
          onClick={() => { setCreateForm(EMPTY_FORM); createModal.onOpen(); }}>
          New Order
        </Button>
      </PageHeader>

      <Tabs index={activeTab} onChange={setActiveTab} isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorderColor}>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiFileText}     mr={2} />Customer Orders</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiChevronRight} mr={2} />Order Workflow</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiBarChart2}    mr={2} />Analytics</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiList}         mr={2} />Reports</Tab>
        </TabList>

        <TabPanels>

          {/* ── Tab 1: Customer Orders (paginated) ──────────────────────── */}
          <TabPanel px={0} pt={5}>
            {/* Filters */}
            <Flex gap={2} mb={4} wrap="wrap" align="center">
              {["ALL", ...STATUS_KEYS].map((s) => {
                const cfg = s === "ALL" ? { label: "All", scheme: "gray" } : STATUS_CONFIG[s];
                const cnt = s === "ALL"
                  ? Object.values(statusCounts).reduce((a, b) => a + b, 0)
                  : (statusCounts[s] ?? 0);
                return (
                  <Button key={s} size="sm" borderRadius="full" fontWeight="700"
                    colorScheme={filterStatus === s ? cfg.scheme : "gray"}
                    variant={filterStatus === s ? "solid" : "outline"}
                    onClick={() => setFilterStatus(s)}>
                    {cfg.label}
                    <Badge ml={2} borderRadius="full" fontSize="10px"
                      bg={filterStatus === s ? "whiteAlpha.300" : "gray.100"}
                      color={filterStatus === s ? "white" : "gray.600"}>
                      {cnt}
                    </Badge>
                  </Button>
                );
              })}
              <HStack ml="auto" spacing={2}>
                <InputGroup maxW="220px">
                  <InputLeftElement pointerEvents="none" pl={1} pt={1}>
                    <Icon as={FiSearch} color="gray.400" ml={3} />
                  </InputLeftElement>
                  <Input
                    value={searchDraft}
                    onChange={(e) => setSearchDraft(e.target.value)}
                    placeholder="Search customer / phone…"
                    borderRadius="10px" bg={inputBg} fontSize="sm" pl="40px"
                  />
                </InputGroup>
                <IconButton icon={<FiRefreshCw />} variant="ghost" size="sm"
                  onClick={loadOrders} aria-label="Refresh"
                  isLoading={loading} />
              </HStack>
            </Flex>

            {/* Table */}
            <SectionCard noPadding>
              <TableContainer>
                <Table variant="simple" size="sm">
                  <Thead>
                    <Tr bg={subduedBg}>
                      <Th>#</Th>
                      <Th>Customer</Th>
                      <Th>Product</Th>
                      <Th isNumeric>Qty</Th>
                      <Th isNumeric>Total (LKR)</Th>
                      <Th>Order Date</Th>
                      <Th>Delivery</Th>
                      <Th>Status</Th>
                      <Th>Payment</Th>
                      <Th>Actions</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {loading ? (
                      <Tr><Td colSpan={10}>
                        <Center py={6}><Spinner size="md" color="blue.400" /></Center>
                      </Td></Tr>
                    ) : orders.length === 0 ? (
                      <Tr><Td colSpan={10}>
                        <Center py={8} color="gray.400">
                          <VStack spacing={1}>
                            <Text fontSize="sm">No orders match your filter.</Text>
                            {(search || filterStatus !== "ALL") && (
                              <Button size="xs" variant="link" colorScheme="blue"
                                onClick={() => { setSearchDraft(""); setSearch(""); setFilterStatus("ALL"); }}>
                                Clear filters
                              </Button>
                            )}
                          </VStack>
                        </Center>
                      </Td></Tr>
                    ) : orders.map((o) => {
                      const cfg      = STATUS_CONFIG[o.status] || {};
                      const nextList = cfg.next || [];
                      return (
                        <Tr key={o.id} _hover={{ bg: hoverBg }}>
                          <Td fontWeight="700" fontSize="12px" color={textMuted}>#{o.id}</Td>
                          <Td>
                            <Text fontSize="13px" fontWeight="600">{o.customer_name}</Text>
                            {o.customer_phone && (
                              <Text fontSize="11px" color={textMuted}>{o.customer_phone}</Text>
                            )}
                          </Td>
                          <Td fontSize="13px" fontWeight="600">{o.product_name}</Td>
                          <Td isNumeric fontSize="12px">
                            {Number(o.quantity).toFixed(0)} {o.product_unit}
                          </Td>
                          <Td isNumeric>
                            <Text fontSize="13px" fontWeight="700">
                              {Number(o.total_amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}
                            </Text>
                          </Td>
                          <Td fontSize="12px" color={textMuted}>{o.order_date}</Td>
                          <Td fontSize="12px" color={textMuted}>{o.delivery_date || "—"}</Td>
                          <Td><StatusBadge status={o.status} /></Td>
                          <Td><PaymentBadge paymentStatus={o.payment_status} /></Td>
                          <Td>
                            <HStack spacing={1}>
                              <Tooltip label="Edit">
                                <IconButton icon={<FiEdit2 />} size="xs" variant="ghost"
                                  colorScheme="gray" onClick={() => openEdit(o)} aria-label="Edit" />
                              </Tooltip>
                              {nextList.length > 0 && (
                                <Menu>
                                  <MenuButton as={Button} size="xs" rightIcon={<FiChevronDown />}
                                    colorScheme="blue" variant="outline" borderRadius="6px">
                                    Move
                                  </MenuButton>
                                  <MenuList fontSize="sm" minW="130px">
                                    {nextList.map((s) => (
                                      <MenuItem key={s} onClick={() => handleStatusMove(o.id, s)}>
                                        <Badge colorScheme={STATUS_CONFIG[s].scheme} mr={2}>
                                          {STATUS_CONFIG[s].label}
                                        </Badge>
                                      </MenuItem>
                                    ))}
                                  </MenuList>
                                </Menu>
                              )}
                              {o.status !== "CANCELLED" && o.status !== "FULFILLED" && (
                                <Tooltip label="Cancel order">
                                  <IconButton icon={<FiX />} size="xs" variant="ghost"
                                    colorScheme="red"
                                    onClick={() => { setCancelTarget(o); cancelDlg.onOpen(); }}
                                    aria-label="Cancel" />
                                </Tooltip>
                              )}
                              <Tooltip label="Delete order">
                                <IconButton icon={<FiTrash2 />} size="xs" variant="ghost"
                                  colorScheme="red"
                                  onClick={() => { setDeleteTarget(o); deleteDlg.onOpen(); }}
                                  aria-label="Delete order" />
                              </Tooltip>
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </TableContainer>
            </SectionCard>

            {/* Pagination */}
            {totalCount > PAGE_SIZE && (
              <Flex justify="space-between" align="center" mt={4} wrap="wrap" gap={2}>
                <Text fontSize="13px" color={textMuted}>
                  Showing {startRecord}–{endRecord} of {totalCount.toLocaleString()} orders
                </Text>
                <HStack spacing={2}>
                  <Button size="sm" leftIcon={<FiChevronLeft />} borderRadius="8px"
                    isDisabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => p - 1)}>
                    Prev
                  </Button>
                  <Text fontSize="13px" color={textMuted} minW="80px" textAlign="center">
                    Page {currentPage} / {totalPages}
                  </Text>
                  <Button size="sm" rightIcon={<FiChevronRight />} borderRadius="8px"
                    isDisabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => p + 1)}>
                    Next
                  </Button>
                </HStack>
              </Flex>
            )}
          </TabPanel>

          {/* ── Tab 2: Order Workflow (Kanban — active orders only) ──────── */}
          <TabPanel px={0} pt={5}>
            <Flex justify="space-between" align="center" mb={5}>
              <Text fontSize="sm" color={textMuted}>
                Active orders (Pending + Confirmed) — up to 300 shown
              </Text>
              <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost"
                onClick={loadKanban} isLoading={kanbanLoading}>
                Refresh
              </Button>
            </Flex>

            {kanbanLoading ? (
              <Flex justify="center" py={16}><Spinner size="lg" color="blue.400" /></Flex>
            ) : (
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
                {["PENDING","CONFIRMED"].map((statusKey) => {
                  const cfg     = STATUS_CONFIG[statusKey];
                  const colOrds = kanbanOrders.filter((o) => o.status === statusKey);
                  const colRev  = colOrds.reduce((s, o) => s + parseFloat(o.total_amount || 0), 0);
                  return (
                    <Box key={statusKey}>
                      <Flex justify="space-between" align="center" mb={3} px={3} py={2.5}
                        borderRadius="10px" bg={`${cfg.color}14`}
                        borderBottom="2px solid" borderColor={cfg.color}>
                        <Text fontWeight="800" fontSize="sm" color={cfg.color}>{cfg.label}</Text>
                        <Badge colorScheme={cfg.scheme} borderRadius="full" px={2}>
                          {colOrds.length}
                        </Badge>
                      </Flex>
                      {colOrds.length > 0 && (
                        <Text fontSize="11px" color={textMuted} mb={2} ml={1}>
                          LKR {colRev.toLocaleString("en-US", { maximumFractionDigits: 0 })} total
                        </Text>
                      )}
                      <VStack spacing={3} align="stretch" maxH="70vh" overflowY="auto">
                        {colOrds.length === 0 ? (
                          <Center py={8} color="gray.300" flexDirection="column" gap={2}>
                            <Icon as={FiFileText} boxSize={7} />
                            <Text fontSize="12px">No {cfg.label.toLowerCase()} orders</Text>
                          </Center>
                        ) : colOrds.map((o) => (
                          <OrderKanbanCard key={o.id} order={o}
                            onEdit={openEdit} onStatusMove={handleStatusMove}
                            onCancel={(ord) => { setCancelTarget(ord); cancelDlg.onOpen(); }}
                            textMuted={textMuted} cardBg={cardBg} borderColor={borderColor} />
                        ))}
                      </VStack>
                    </Box>
                  );
                })}
              </SimpleGrid>
            )}
          </TabPanel>

          {/* ── Tab 3: Analytics ─────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Flex justify="space-between" align="center" mb={5} wrap="wrap" gap={3}>
              <Text fontWeight="700" fontSize="sm">Order & Revenue Analytics</Text>
              <HStack spacing={2}>
                <Text fontSize="12px" color={textMuted}>Period:</Text>
                {[7,30,90].map((d) => (
                  <Button key={d} size="sm" borderRadius="full" fontWeight="600"
                    colorScheme={analyticsDays === d ? "blue" : "gray"}
                    variant={analyticsDays === d ? "solid" : "outline"}
                    onClick={() => setAnalyticsDays(d)}>{d}d</Button>
                ))}
                <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={loadAnalytics}>
                  Refresh
                </Button>
              </HStack>
            </Flex>

            {analyticsLoading ? (
              <Flex justify="center" py={16} direction="column" align="center" gap={3}>
                <Spinner size="lg" color="blue.400" />
                <Text color="gray.400" fontSize="sm">Loading analytics…</Text>
              </Flex>
            ) : !analytics ? null : (
              <VStack align="stretch" spacing={6}>
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                  <KpiCard label="Revenue (Period)" icon={FiTrendingUp} color="#75B841"
                    value={`LKR ${Number(analytics.summary.period_revenue).toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
                    sub={`Last ${analyticsDays} days`} cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Orders (Period)" icon={FiFileText} color="#3F51B5"
                    value={analytics.summary.period_orders}
                    sub={`Last ${analyticsDays} days`} cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Avg Order Value" icon={FiBarChart2} color="#7B1FA2"
                    value={`LKR ${Number(analytics.summary.avg_order_value).toLocaleString("en-US", { maximumFractionDigits: 0 })}`}
                    sub="Confirmed + Fulfilled" cardBg={cardBg} borderColor={borderColor} />
                  <KpiCard label="Pending" icon={FiClock} color="#E65100"
                    value={analytics.summary.pending_count}
                    sub="Awaiting confirmation" cardBg={cardBg} borderColor={borderColor} />
                </SimpleGrid>

                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
                  {STATUS_KEYS.map((s) => {
                    const cfg = STATUS_CONFIG[s];
                    const cnt = analytics.by_status[s] || 0;
                    return (
                      <Box key={s} bg={cardBg} borderRadius="12px" p={3}
                        border="1px solid" borderColor={borderColor}
                        borderLeft="3px solid" borderLeftColor={cfg.color}>
                        <Text fontSize="20px" fontWeight="800">{cnt.toLocaleString()}</Text>
                        <Text fontSize="12px" color={textMuted}>{cfg.label}</Text>
                      </Box>
                    );
                  })}
                </SimpleGrid>

                {analytics.daily_trend.length > 0 && (
                  <SectionCard title={`Daily Revenue Trend — Last ${analyticsDays} days`}>
                    <ResponsiveContainer width="100%" height={220}>
                      <AreaChart data={analytics.daily_trend}
                        margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                        <defs>
                          <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%"  stopColor="#3F51B5" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#3F51B5" stopOpacity={0}    />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#D1D5DB" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }}
                          tickFormatter={(d) =>
                            new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" })} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <ReTooltip content={<ChartTip />} />
                        <Area type="monotone" dataKey="revenue" name="Revenue (LKR)"
                          stroke="#3F51B5" fill="url(#revGrad)" strokeWidth={2} dot={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </SectionCard>
                )}

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
                  {analytics.monthly_revenue.length > 0 && (
                    <SectionCard title="Monthly Revenue (12 months)">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={analytics.monthly_revenue}
                          margin={{ top: 5, right: 10, left: 10, bottom: 25 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#D1D5DB" />
                          <XAxis dataKey="month_label" tick={{ fontSize: 9 }} angle={-35} textAnchor="end" />
                          <YAxis tick={{ fontSize: 10 }} />
                          <ReTooltip content={<ChartTip />} />
                          <Bar dataKey="revenue" name="Revenue (LKR)" radius={[4,4,0,0]}>
                            {analytics.monthly_revenue.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </SectionCard>
                  )}

                  {analytics.top_customers.length > 0 && (
                    <SectionCard title="Top 10 Customers by Revenue">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart layout="vertical"
                          data={analytics.top_customers.map((c) => ({
                            name: c.customer_name.length > 14 ? c.customer_name.slice(0,13)+"…" : c.customer_name,
                            revenue: c.total_revenue,
                          }))}
                          margin={{ top: 5, right: 50, left: 110, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#D1D5DB" />
                          <XAxis type="number" tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={110} />
                          <ReTooltip content={<ChartTip />} />
                          <Bar dataKey="revenue" name="Revenue (LKR)" radius={[0,4,4,0]}>
                            {analytics.top_customers.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </SectionCard>
                  )}

                  {analytics.top_products.length > 0 && (
                    <SectionCard title="Top Products by Revenue">
                      <ResponsiveContainer width="100%" height={220}>
                        <BarChart layout="vertical"
                          data={analytics.top_products.map((p) => ({
                            name: p.name.length > 14 ? p.name.slice(0,13)+"…" : p.name,
                            revenue: p.total_revenue,
                          }))}
                          margin={{ top: 5, right: 50, left: 110, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#D1D5DB" />
                          <XAxis type="number" tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={110} />
                          <ReTooltip content={<ChartTip />} />
                          <Bar dataKey="revenue" name="Revenue (LKR)" radius={[0,4,4,0]}>
                            {analytics.top_products.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </SectionCard>
                  )}

                  <SectionCard title="Payment Status Breakdown">
                    <VStack align="stretch" spacing={3}>
                      {Object.entries(PAYMENT_CONFIG).map(([k, cfg]) => {
                        const cnt  = analytics.by_payment[k] || 0;
                        const tot  = Object.values(analytics.by_payment).reduce((a,b)=>a+b,0) || 1;
                        const pct  = Math.round((cnt / tot) * 100);
                        const barColor = k==="PAID" ? "green.400" : k==="PARTIAL" ? "orange.400" :
                                         k==="REFUNDED" ? "purple.400" : "red.400";
                        return (
                          <Box key={k}>
                            <Flex justify="space-between" mb={1}>
                              <Badge colorScheme={cfg.scheme} fontSize="9px">{cfg.label}</Badge>
                              <Text fontSize="12px" color={textMuted}>{cnt.toLocaleString()} ({pct}%)</Text>
                            </Flex>
                            <Box h="6px" borderRadius="full" bg="gray.100">
                              <Box h="6px" borderRadius="full" w={`${pct}%`} bg={barColor} />
                            </Box>
                          </Box>
                        );
                      })}
                    </VStack>
                  </SectionCard>
                </SimpleGrid>
              </VStack>
            )}
          </TabPanel>

          {/* ── Tab 4: Reports ───────────────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Flex gap={3} mb={4} wrap="wrap" align="flex-end">
              <FormControl w="180px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Customer</FormLabel>
                <Input size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  placeholder="Search name…" value={rptCustomer}
                  onChange={(e) => setRptCustomer(e.target.value)} />
              </FormControl>
              <FormControl w="150px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Status</FormLabel>
                <Select size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  value={rptStatus} onChange={(e) => setRptStatus(e.target.value)}>
                  <option value="">All Statuses</option>
                  {STATUS_KEYS.map((s) => (
                    <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                  ))}
                </Select>
              </FormControl>
              <FormControl w="180px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>Product</FormLabel>
                <Select size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  value={rptProduct} onChange={(e) => setRptProduct(e.target.value)}>
                  <option value="">All Products</option>
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>{p.name}</option>
                  ))}
                </Select>
              </FormControl>
              <FormControl w="140px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>From</FormLabel>
                <Input type="date" size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  value={rptDateFrom} onChange={(e) => setRptDateFrom(e.target.value)} />
              </FormControl>
              <FormControl w="140px">
                <FormLabel fontSize="11px" fontWeight="600" mb={1}>To</FormLabel>
                <Input type="date" size="sm" borderRadius="8px" bg={inputBg} fontSize="12px"
                  value={rptDateTo} onChange={(e) => setRptDateTo(e.target.value)} />
              </FormControl>
              <Button size="sm" colorScheme="blue" borderRadius="8px"
                onClick={loadReport} isLoading={rptLoading}>
                Apply Filters
              </Button>
              <Button size="sm" leftIcon={<FiDownload />} colorScheme="green"
                borderRadius="8px" onClick={exportCSV} isDisabled={rptOrders.length === 0}>
                Export CSV
              </Button>
              {(rptStatus || rptProduct || rptCustomer || rptDateFrom || rptDateTo) && (
                <Button size="sm" leftIcon={<FiX />} variant="ghost" colorScheme="red"
                  onClick={() => {
                    setRptStatus(""); setRptProduct(""); setRptCustomer("");
                    setRptDateFrom(""); setRptDateTo("");
                    setRptOrders([]);
                  }}>
                  Clear
                </Button>
              )}
            </Flex>

            {rptOrders.length > 0 && (
              <Text fontSize="12px" color={textMuted} mb={3}>
                {rptOrders.length} order{rptOrders.length !== 1 ? "s" : ""} found · LKR{" "}
                {rptOrders
                  .filter((o) => ["CONFIRMED","FULFILLED"].includes(o.status))
                  .reduce((s, o) => s + parseFloat(o.total_amount || 0), 0)
                  .toLocaleString("en-US", { maximumFractionDigits: 0 })}{" "}
                confirmed revenue
              </Text>
            )}

            <SectionCard noPadding>
              <TableContainer>
                <Table variant="simple" size="sm">
                  <Thead>
                    <Tr bg={subduedBg}>
                      <Th>#</Th>
                      <Th>Customer</Th>
                      <Th>Product</Th>
                      <Th isNumeric>Qty</Th>
                      <Th isNumeric>Unit Price</Th>
                      <Th isNumeric>Total (LKR)</Th>
                      <Th>Order Date</Th>
                      <Th>Delivery</Th>
                      <Th>Status</Th>
                      <Th>Payment</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {rptLoading ? (
                      <Tr><Td colSpan={10}>
                        <Center py={6}><Spinner size="md" color="blue.400" /></Center>
                      </Td></Tr>
                    ) : rptOrders.length === 0 ? (
                      <Tr><Td colSpan={10}>
                        <Center py={8} color="gray.400">
                          <Text fontSize="sm">Set filters above and click Apply Filters to search.</Text>
                        </Center>
                      </Td></Tr>
                    ) : rptOrders.map((o) => (
                      <Tr key={o.id} _hover={{ bg: hoverBg }}>
                        <Td fontWeight="700" fontSize="12px" color={textMuted}>#{o.id}</Td>
                        <Td>
                          <Text fontSize="13px" fontWeight="600">{o.customer_name}</Text>
                          {o.customer_phone && (
                            <Text fontSize="10px" color={textMuted}>{o.customer_phone}</Text>
                          )}
                        </Td>
                        <Td fontSize="13px">{o.product_name}</Td>
                        <Td isNumeric fontSize="12px">{Number(o.quantity).toFixed(0)} {o.product_unit}</Td>
                        <Td isNumeric fontSize="12px">{Number(o.unit_price).toFixed(2)}</Td>
                        <Td isNumeric>
                          <Text fontSize="13px" fontWeight="700">
                            {Number(o.total_amount).toLocaleString("en-US", { maximumFractionDigits: 0 })}
                          </Text>
                        </Td>
                        <Td fontSize="12px" color={textMuted}>{o.order_date}</Td>
                        <Td fontSize="12px" color={textMuted}>{o.delivery_date || "—"}</Td>
                        <Td><StatusBadge status={o.status} /></Td>
                        <Td><PaymentBadge paymentStatus={o.payment_status} /></Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            </SectionCard>
          </TabPanel>

        </TabPanels>
      </Tabs>

      {/* ── Create Order Modal ──────────────────────────────────────────────── */}
      <Modal isOpen={createModal.isOpen} onClose={createModal.onClose} size="xl"
        isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" maxH="92vh">
          <ModalHeader bg="linear-gradient(135deg,#001840,#204491)" color="white"
            fontSize="md" fontWeight="700" py={4}>New Customer Order</ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={5} overflowY="auto" onKeyDown={(e) => {
            if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
              e.preventDefault();
              if (!createForm.customer_name || !createForm.product || !createForm.quantity || !createForm.order_date) return;
              askConfirm(
                "Create Order",
                `Create a new order for "${createForm.customer_name}"?`,
                createOrder, "Create Order", "blue"
              );
            }
          }}>
            <OrderForm form={createForm} setForm={setCreateForm}
              products={products} isEdit={false} inputBg={inputBg} borderColor={borderColor} />
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor={borderColor}>
            <Button variant="ghost" onClick={createModal.onClose} size="sm">Cancel</Button>
            <Button colorScheme="blue" leftIcon={<FiPlus />}
              isDisabled={!createForm.customer_name || !createForm.product ||
                          !createForm.quantity || !createForm.order_date}
              onClick={() => askConfirm(
                "Create Order",
                `Create a new order for "${createForm.customer_name}"?`,
                createOrder, "Create Order", "blue"
              )}>
              Create Order
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Edit Order Modal ────────────────────────────────────────────────── */}
      <Modal isOpen={editModal.isOpen} onClose={editModal.onClose} size="xl"
        isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" maxH="92vh">
          <ModalHeader bg="linear-gradient(135deg,#001840,#204491)" color="white"
            fontSize="md" fontWeight="700" py={4}>
            Edit Order #{editOrder?.id} — {editOrder?.customer_name}
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={5} overflowY="auto" onKeyDown={(e) => {
            if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
              e.preventDefault();
              askConfirm(
                "Save Order Changes",
                `Save changes to Order #${editOrder?.id}?`,
                saveEdit, "Save Changes", "blue"
              );
            }
          }}>
            <OrderForm form={editForm} setForm={setEditForm}
              products={products} isEdit inputBg={inputBg} borderColor={borderColor} />
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor={borderColor}>
            <Button variant="ghost" onClick={editModal.onClose} size="sm">Cancel</Button>
            <Button colorScheme="blue" leftIcon={<FiEdit2 />}
              onClick={() => askConfirm(
                "Save Order Changes",
                `Save changes to Order #${editOrder?.id}?`,
                saveEdit, "Save Changes", "blue"
              )}>Save Changes</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Cancel Confirmation ─────────────────────────────────────────────── */}
      <AlertDialog isOpen={cancelDlg.isOpen} onClose={cancelDlg.onClose}
        leastDestructiveRef={cancelRef} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="16px">
            <AlertDialogHeader fontSize="md" fontWeight="700">Cancel Order</AlertDialogHeader>
            <AlertDialogBody fontSize="sm">
              Cancel <strong>Order #{cancelTarget?.id}</strong> for{" "}
              <strong>{cancelTarget?.customer_name}</strong>?
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={cancelRef} onClick={cancelDlg.onClose} size="sm">Keep Order</Button>
              <Button colorScheme="red" onClick={confirmCancel} isLoading={saving} size="sm">
                Yes, Cancel
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>

      {/* ── Delete Confirmation ─────────────────────────────────────────────── */}
      <AlertDialog isOpen={deleteDlg.isOpen} onClose={deleteDlg.onClose}
        leastDestructiveRef={deleteRef} isCentered>
        <AlertDialogOverlay backdropFilter="blur(4px)">
          <AlertDialogContent borderRadius="16px">
            <AlertDialogHeader fontSize="md" fontWeight="700">Delete Order</AlertDialogHeader>
            <AlertDialogBody fontSize="sm">
              Permanently delete <strong>Order #{deleteTarget?.id}</strong> for{" "}
              <strong>{deleteTarget?.customer_name}</strong>? This cannot be undone.
            </AlertDialogBody>
            <AlertDialogFooter gap={3}>
              <Button ref={deleteRef} onClick={deleteDlg.onClose} size="sm">Keep Order</Button>
              <Button colorScheme="red" onClick={confirmDelete} isLoading={saving} size="sm">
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
