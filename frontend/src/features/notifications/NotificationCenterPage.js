import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Flex, VStack, HStack, Text, Heading, Button, Input,
  Textarea, Select, Icon, IconButton, Badge, Spinner, Center,
  SimpleGrid, Divider, Tooltip, FormControl, FormLabel,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Alert, AlertIcon, AlertTitle, AlertDescription,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  useToast, useColorModeValue, useDisclosure,
  Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton,
  AlertDialog, AlertDialogBody, AlertDialogFooter,
  AlertDialogHeader, AlertDialogContent, AlertDialogOverlay,
} from "@chakra-ui/react";
import {
  FiBell, FiAlertTriangle, FiRefreshCw, FiCheckCircle,
  FiXCircle, FiSend, FiTrash2, FiCheck, FiCheckSquare,
  FiMail, FiMessageSquare, FiPackage, FiTruck,
  FiActivity, FiBarChart2, FiZap, FiTarget,
  FiEye, FiFilter, FiAlertCircle,
} from "react-icons/fi";
import { notificationsApi } from "../../api/notifications";

// ── Constants ─────────────────────────────────────────────────────────────────

const COMPANY = "Paradise Spices & Herbs";

const TYPE_META = {
  LOW_STOCK:            { label: "Low Stock",         scheme: "orange", icon: FiAlertTriangle },
  SUPPLY_ORDER:         { label: "Supply Order",       scheme: "blue",   icon: FiSend         },
  PURCHASE_REQUEST:     { label: "Purchase Request",   scheme: "blue",   icon: FiPackage      },
  MATERIAL_REQUIREMENT: { label: "Material Req.",      scheme: "purple", icon: FiPackage      },
  DELIVERY_REMINDER:    { label: "Delivery Reminder",  scheme: "orange", icon: FiTruck        },
  PRODUCTION_ALERT:     { label: "Production Alert",   scheme: "red",    icon: FiActivity     },
  ORDER_ALERT:          { label: "Order Alert",        scheme: "green",  icon: FiMessageSquare },
  PREDICTION_ALERT:     { label: "Prediction Alert",   scheme: "purple", icon: FiTarget       },
  SYSTEM:               { label: "System",             scheme: "gray",   icon: FiBell         },
};

const STATUS_META = {
  UNREAD: { scheme: "red",   label: "Unread"  },
  READ:   { scheme: "gray",  label: "Read"    },
  SENT:   { scheme: "green", label: "Sent"    },
  FAILED: { scheme: "red",   label: "Failed"  },
};

const EMAIL_TEMPLATES = [
  { key: "low_stock",   label: "Low Stock Report",      subject: `[${COMPANY}] Low Stock Alert`,
    body: `Dear Manager,\n\nThis is an automated alert from the ${COMPANY} Operations System.\n\nSeveral raw materials have fallen below their reorder levels. Immediate action is required to avoid production delays.\n\nPlease log in to the system to view the full low stock report and arrange purchase orders.\n\nBest regards,\n${COMPANY} Operations System` },
  { key: "production",  label: "Production Status",     subject: `[${COMPANY}] Production Status Update`,
    body: `Dear Manager,\n\nThis is a production status update from ${COMPANY}.\n\nPlease review the current production pipeline. Some batches may require your attention.\n\nBest regards,\n${COMPANY} Operations System` },
  { key: "supplier",    label: "Supplier Follow-up",    subject: `[${COMPANY}] Supplier Action Required`,
    body: `Dear Procurement Team,\n\nThis is a reminder that some supplier-related actions are pending. Please review and follow up on outstanding purchase requests and delivery confirmations.\n\nBest regards,\n${COMPANY} Operations System` },
  { key: "prediction",  label: "Supply Forecast Alert", subject: `[${COMPANY}] Supply Shortfall Forecast`,
    body: `Dear Operations Manager,\n\nAI demand forecasting has identified upcoming supply shortfalls for several materials. Please review the Supply Plan module for details and take action to ensure adequate stock levels.\n\nBest regards,\n${COMPANY} Operations System` },
  { key: "custom",      label: "Custom Message",        subject: "", body: "" },
];

// ── Shared sub-components ────────────────────────────────────────────────────

function KpiCard({ label, value, sub, icon, color, cardBg, borderColor, loading }) {
  return (
    <Box bg={cardBg} borderRadius="14px" p={4} border="1px solid" borderColor={borderColor}
      boxShadow="0 1px 6px rgba(0,0,0,.05)">
      <HStack spacing={3} align="flex-start">
        <Flex w="42px" h="42px" borderRadius="12px" bg={`${color}18`}
          align="center" justify="center" flexShrink={0}>
          <Icon as={icon} color={color} fontSize="18px" />
        </Flex>
        <Box>
          {loading
            ? <Spinner size="sm" color={color} />
            : <Text fontSize="22px" fontWeight="800" lineHeight="1">{value}</Text>}
          <Text fontSize="12px" fontWeight="600" color="gray.500" mt="3px">{label}</Text>
          {sub && <Text fontSize="11px" color="gray.400" mt="1px">{sub}</Text>}
        </Box>
      </HStack>
    </Box>
  );
}

function NotifRow({ notif, onMarkRead, onDelete, showType = true }) {
  const meta      = TYPE_META[notif.type] || TYPE_META.SYSTEM;
  const statusMeta= STATUS_META[notif.status] || STATUS_META.READ;
  const textColor = useColorModeValue("#1E293B", "white");
  const subColor  = useColorModeValue("gray.500", "gray.400");
  const hoverBg   = useColorModeValue("gray.50", "gray.750");
  const isUnread  = notif.status === "UNREAD";

  return (
    <Tr _hover={{ bg: hoverBg }}
      borderLeftWidth={isUnread ? "3px" : "3px"}
      borderLeftColor={isUnread ? `${meta.scheme}.400` : "transparent"}>
      <Td>
        <Flex align="center" gap={2}>
          <Flex w="32px" h="32px" borderRadius="8px" bg={`${meta.scheme}.50`}
            align="center" justify="center" flexShrink={0}>
            <Icon as={meta.icon} color={`${meta.scheme}.500`} fontSize="14px" />
          </Flex>
          <Box minW={0}>
            <Text fontSize="13px" fontWeight={isUnread ? "700" : "500"} color={textColor}
              noOfLines={1}>{notif.title}</Text>
            <Text fontSize="11px" color={subColor} noOfLines={1}>{notif.message}</Text>
          </Box>
        </Flex>
      </Td>
      {showType && (
        <Td>
          <Badge colorScheme={meta.scheme} fontSize="9px" borderRadius="full" px={2}>
            {meta.label}
          </Badge>
        </Td>
      )}
      <Td>
        <Badge colorScheme={statusMeta.scheme} fontSize="9px" borderRadius="full" px={2} variant="subtle">
          {statusMeta.label}
        </Badge>
      </Td>
      <Td fontSize="11px" color={subColor} whiteSpace="nowrap">
        {new Date(notif.created_at).toLocaleString("en-US", {
          month: "short", day: "numeric",
          hour: "2-digit", minute: "2-digit",
        })}
      </Td>
      <Td>
        <HStack spacing={1}>
          {notif.status === "UNREAD" && (
            <Tooltip label="Mark read">
              <IconButton icon={<FiCheck />} size="xs" variant="ghost" colorScheme="green"
                onClick={() => onMarkRead(notif.id)} aria-label="Mark read" />
            </Tooltip>
          )}
          <Tooltip label="Delete">
            <IconButton icon={<FiTrash2 />} size="xs" variant="ghost" colorScheme="red"
              onClick={() => onDelete(notif.id)} aria-label="Delete" />
          </Tooltip>
        </HStack>
      </Td>
    </Tr>
  );
}

function ScanSection({ title, desc, scanFn, type, category, icon, color, cardBg, borderColor, subduedBg }) {
  const [items,    setItems]    = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [scanning, setScanning] = useState(false);
  const [stats,    setStats]    = useState({ total: 0, unread: 0, today: 0 });
  const toast = useToast();
  const textColor = useColorModeValue("#1E293B", "white");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (type)     params.type     = type;
      if (category) params.category = category;
      const { data } = await notificationsApi.list(params);
      const list = Array.isArray(data) ? data : (data?.results || []);
      setItems(list);
      const today = new Date().toDateString();
      setStats({
        total:  list.length,
        unread: list.filter(n => n.status === "UNREAD").length,
        today:  list.filter(n => new Date(n.created_at).toDateString() === today).length,
      });
    } catch (err) {
      toast({ title: "Failed to load notifications", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  }, [type, category, toast]);

  useEffect(() => { load(); }, [load]);

  async function handleScan() {
    setScanning(true);
    try {
      const { data } = await scanFn();
      toast({
        title: data.created > 0 ? `${data.created} new alert(s) generated` : "No new alerts found",
        status: data.created > 0 ? "success" : "info",
        duration: 3000,
      });
      await load();
    } catch (err) {
      toast({ title: "Scan failed", status: "error", duration: 2000 });
    } finally {
      setScanning(false);
    }
  }

  async function markRead(id) {
    await notificationsApi.markRead(id);
    setItems(prev => prev.map(n => n.id === id ? { ...n, status: "READ" } : n));
    setStats(s => ({ ...s, unread: Math.max(0, s.unread - 1) }));
  }

  async function deleteNotif(id) {
    await notificationsApi.remove(id);
    setItems(prev => prev.filter(n => n.id !== id));
    setStats(s => ({ ...s, total: s.total - 1 }));
  }

  const subColor = useColorModeValue("gray.500", "gray.400");

  return (
    <Box>
      <Flex justify="space-between" align="center" mb={5} wrap="wrap" gap={3}>
        <Box>
          <HStack spacing={2} mb={1}>
            <Flex w="30px" h="30px" borderRadius="8px" bg={`${color}18`}
              align="center" justify="center">
              <Icon as={icon} color={color} fontSize="15px" />
            </Flex>
            <Text fontWeight="700" fontSize="sm" color={textColor}>{title}</Text>
          </HStack>
          <Text fontSize="12px" color={subColor}>{desc}</Text>
        </Box>
        <HStack spacing={2}>
          <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost"
            onClick={load} isLoading={loading}>Refresh</Button>
          <Button size="sm" leftIcon={<FiZap />} colorScheme="blue"
            onClick={handleScan} isLoading={scanning} borderRadius="8px">
            Scan Now
          </Button>
        </HStack>
      </Flex>

      {/* KPI row */}
      <SimpleGrid columns={3} spacing={4} mb={5}>
        <KpiCard label="Total Alerts"  value={stats.total}  icon={FiBell}         color="#3F51B5" cardBg={cardBg} borderColor={borderColor} />
        <KpiCard label="Unread"        value={stats.unread} icon={FiAlertCircle}  color="#E53E3E" cardBg={cardBg} borderColor={borderColor} />
        <KpiCard label="Today"         value={stats.today}  icon={FiCheckCircle}  color="#38A169" cardBg={cardBg} borderColor={borderColor} />
      </SimpleGrid>

      {/* Table */}
      <Box bg={cardBg} borderRadius="14px" border="1px solid" borderColor={borderColor} overflow="hidden">
        <TableContainer>
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg={subduedBg}>
                <Th>Notification</Th>
                <Th>Status</Th>
                <Th>Date</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {loading ? (
                <Tr><Td colSpan={4}><Center py={6}><Spinner size="md" color={color} /></Center></Td></Tr>
              ) : items.length === 0 ? (
                <Tr><Td colSpan={4}>
                  <Center py={8} color="gray.400">
                    <VStack spacing={2}>
                      <Icon as={FiCheckCircle} boxSize={7} color="green.300" />
                      <Text fontSize="sm">No alerts. Click "Scan Now" to check for new ones.</Text>
                    </VStack>
                  </Center>
                </Td></Tr>
              ) : items.map(n => (
                <NotifRow key={n.id} notif={n} showType={false}
                  onMarkRead={markRead} onDelete={deleteNotif} />
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function NotificationCenterPage() {
  const cardBg      = useColorModeValue("white", "#1E293B");
  const borderColor = useColorModeValue("gray.100", "gray.700");
  const subduedBg   = useColorModeValue("gray.50", "#0F172A");
  const inputBg     = useColorModeValue("white", "gray.800");
  const textColor   = useColorModeValue("#1E293B", "white");
  const subColor    = useColorModeValue("gray.500", "gray.400");
  const tabBorder   = useColorModeValue("gray.200", "gray.700");
  const hoverBg     = useColorModeValue("gray.50", "gray.750");

  const [activeTab,    setActiveTab]    = useState(0);
  const [centerStats,  setCenterStats]  = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Dashboard notifications state
  const [dashItems,    setDashItems]    = useState([]);
  const [dashLoading,  setDashLoading]  = useState(false);
  const [dashFilter,   setDashFilter]   = useState("ALL");

  // Email state
  const [emailTemplate, setEmailTemplate]  = useState("low_stock");
  const [emailTo,       setEmailTo]        = useState("");
  const [emailSubject,  setEmailSubject]   = useState("");
  const [emailBody,     setEmailBody]      = useState("");
  const [recipientName, setRecipientName]  = useState("");
  const [emailSending,  setEmailSending]   = useState(false);
  const [emailResult,   setEmailResult]    = useState(null);
  const [emailHistory,  setEmailHistory]   = useState([]);
  const [emailHistLoading, setEmailHistLoading] = useState(false);

  const toast       = useToast();
  const deleteRef   = useRef();

  // ── Load center stats ─────────────────────────────────────────────────────
  const loadCenterStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const { data } = await notificationsApi.centerStats();
      setCenterStats(data);
    } catch (err) {
      // non-critical
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => { loadCenterStats(); }, [loadCenterStats]);

  // ── Dashboard tab ─────────────────────────────────────────────────────────
  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const params = { in_app: "true" };
      if (dashFilter !== "ALL") params.status = dashFilter;
      const { data } = await notificationsApi.list(params);
      setDashItems(Array.isArray(data) ? data : (data?.results || []));
    } catch (err) {
      toast({ title: "Failed to load notifications", status: "error", duration: 2000 });
    } finally {
      setDashLoading(false);
    }
  }, [dashFilter, toast]);

  useEffect(() => {
    if (activeTab === 1) loadDashboard();
  }, [activeTab, dashFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  async function markRead(id) {
    await notificationsApi.markRead(id);
    setDashItems(prev => prev.map(n => n.id === id ? { ...n, status: "READ" } : n));
  }
  async function deleteNotif(id) {
    await notificationsApi.remove(id);
    setDashItems(prev => prev.filter(n => n.id !== id));
  }
  async function markAllRead() {
    await notificationsApi.markAllRead();
    setDashItems(prev => prev.map(n => ({ ...n, status: "READ" })));
    toast({ title: "All notifications marked as read", status: "success", duration: 2000 });
  }

  // ── Email tab ─────────────────────────────────────────────────────────────
  const loadEmailHistory = useCallback(async () => {
    setEmailHistLoading(true);
    try {
      const { data } = await notificationsApi.list({ email_only: "true" });
      setEmailHistory(Array.isArray(data) ? data : (data?.results || []));
    } catch (err) {
      toast({ title: "Failed to load email history", status: "error", duration: 2000 });
    } finally {
      setEmailHistLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (activeTab === 2) loadEmailHistory();
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Apply email template
  useEffect(() => {
    const tpl = EMAIL_TEMPLATES.find(t => t.key === emailTemplate);
    if (tpl) {
      setEmailSubject(tpl.subject);
      setEmailBody(tpl.body);
    }
  }, [emailTemplate]);

  async function sendEmail() {
    if (!emailTo.trim() || !emailSubject.trim() || !emailBody.trim()) {
      toast({ title: "Fill in all required fields", status: "warning", duration: 2000 });
      return;
    }
    setEmailSending(true);
    setEmailResult(null);
    try {
      const { data } = await notificationsApi.sendEmail({
        email:          emailTo,
        subject:        emailSubject,
        message:        emailBody,
        recipient_name: recipientName,
      });
      setEmailResult(data);
      toast({
        title: data.ok ? "Email sent successfully!" : "Email failed",
        status: data.ok ? "success" : "error",
        duration: 3000,
      });
      if (data.ok) loadEmailHistory();
    } catch (err) {
      toast({ title: "Failed to send email", status: "error", duration: 2000 });
    } finally {
      setEmailSending(false);
    }
  }

  // ── Summary cards for header ───────────────────────────────────────────────
  const systemTotal = centerStats
    ? (centerStats.system.low_stock.unread + centerStats.system.production.unread +
       centerStats.system.supplier.unread  + centerStats.system.prediction.unread)
    : 0;
  const userUnread = centerStats ? centerStats.user.dashboard.unread : 0;

  return (
    <VStack align="stretch" spacing={6}>
      {/* Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg">Notification Center</Heading>
          <Text fontSize="sm" color={subColor}>
            Manage system alerts, in-app notifications, email and SMS channels
          </Text>
        </Box>
        <HStack spacing={2}>
          {systemTotal > 0 && (
            <Badge colorScheme="red" borderRadius="full" px={3} py={1} fontSize="12px">
              {systemTotal} system alert{systemTotal !== 1 ? "s" : ""}
            </Badge>
          )}
          {userUnread > 0 && (
            <Badge colorScheme="orange" borderRadius="full" px={3} py={1} fontSize="12px">
              {userUnread} unread
            </Badge>
          )}
          <IconButton icon={<FiRefreshCw />} size="sm" variant="ghost"
            onClick={loadCenterStats} isLoading={statsLoading} aria-label="Refresh stats" />
        </HStack>
      </Flex>

      {/* Overview KPI row */}
      {centerStats && (
        <SimpleGrid columns={{ base: 2, md: 4, lg: 7 }} spacing={3}>
          <KpiCard label="Low Stock"   value={centerStats.system.low_stock.unread}
            icon={FiAlertTriangle} color="#E65100" cardBg={cardBg} borderColor={borderColor} />
          <KpiCard label="Production"  value={centerStats.system.production.unread}
            icon={FiActivity}     color="#3F51B5" cardBg={cardBg} borderColor={borderColor} />
          <KpiCard label="Supplier"    value={centerStats.system.supplier.unread}
            icon={FiTruck}        color="#7B1FA2" cardBg={cardBg} borderColor={borderColor} />
          <KpiCard label="Prediction"  value={centerStats.system.prediction.unread}
            icon={FiTarget}       color="#00897B" cardBg={cardBg} borderColor={borderColor} />
          <KpiCard label="Dashboard"   value={centerStats.user.dashboard.unread}
            icon={FiBell}         color="#D69E2E" cardBg={cardBg} borderColor={borderColor} />
          <KpiCard label="Emails Sent" value={centerStats.user.email.total}
            icon={FiMail}         color="#38A169" cardBg={cardBg} borderColor={borderColor} />
          <KpiCard label="SMS Sent"    value={centerStats.user.sms.total}
            icon={FiMessageSquare} color="#E53E3E" cardBg={cardBg} borderColor={borderColor} />
        </SimpleGrid>
      )}

      <Tabs index={activeTab} onChange={setActiveTab} isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorder}>
          <Tab fontWeight="600" fontSize="sm">
            <Icon as={FiAlertCircle} mr={2} />System Notifications
          </Tab>
          <Tab fontWeight="600" fontSize="sm">
            <Icon as={FiBell} mr={2} />User Notifications
          </Tab>
        </TabList>

        <TabPanels>

          {/* ── Tab 1: System Notifications ──────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab><Icon as={FiAlertTriangle} mr={1} />Low Stock</Tab>
                <Tab><Icon as={FiActivity}      mr={1} />Production</Tab>
                <Tab><Icon as={FiTruck}         mr={1} />Supplier</Tab>
                <Tab><Icon as={FiTarget}        mr={1} />Prediction</Tab>
              </TabList>
              <TabPanels>

                {/* Low Stock */}
                <TabPanel px={0}>
                  <ScanSection
                    title="Low Stock Notifications"
                    desc="Automatically detects raw materials below reorder level"
                    scanFn={notificationsApi.scanLowStock}
                    type="LOW_STOCK"
                    icon={FiAlertTriangle}
                    color="#E65100"
                    cardBg={cardBg}
                    borderColor={borderColor}
                    subduedBg={subduedBg}
                  />
                </TabPanel>

                {/* Production */}
                <TabPanel px={0}>
                  <ScanSection
                    title="Production Notifications"
                    desc="Detects stalled batches (>2 days in same stage) and failed QC results"
                    scanFn={notificationsApi.scanProduction}
                    type="PRODUCTION_ALERT"
                    icon={FiActivity}
                    color="#3F51B5"
                    cardBg={cardBg}
                    borderColor={borderColor}
                    subduedBg={subduedBg}
                  />
                </TabPanel>

                {/* Supplier */}
                <TabPanel px={0}>
                  <ScanSection
                    title="Supplier Notifications"
                    desc="Detects low-stock materials with no linked supplier, or needing reorder"
                    scanFn={notificationsApi.scanSupplier}
                    category="SUPPLIER"
                    icon={FiTruck}
                    color="#7B1FA2"
                    cardBg={cardBg}
                    borderColor={borderColor}
                    subduedBg={subduedBg}
                  />
                </TabPanel>

                {/* Prediction */}
                <TabPanel px={0}>
                  <ScanSection
                    title="Prediction Notifications"
                    desc="Alerts on AI-forecasted supply shortfalls in upcoming months"
                    scanFn={notificationsApi.scanPredictions}
                    type="PREDICTION_ALERT"
                    icon={FiTarget}
                    color="#00897B"
                    cardBg={cardBg}
                    borderColor={borderColor}
                    subduedBg={subduedBg}
                  />
                </TabPanel>

              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Tab 2: User Notifications ─────────────────────────────────── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab><Icon as={FiBell}         mr={1} />Dashboard</Tab>
                <Tab><Icon as={FiMail}         mr={1} />Email</Tab>
                <Tab><Icon as={FiMessageSquare} mr={1} />SMS</Tab>
              </TabList>
              <TabPanels>

                {/* ── Dashboard Notifications ─────────────────────────────── */}
                <TabPanel px={0}>
                  <Flex justify="space-between" align="center" mb={5} wrap="wrap" gap={3}>
                    <Box>
                      <Text fontWeight="700" fontSize="sm" color={textColor}>
                        In-App (Dashboard) Notifications
                      </Text>
                      <Text fontSize="12px" color={subColor}>
                        These appear as bell alerts across the system
                      </Text>
                    </Box>
                    <HStack spacing={2} wrap="wrap">
                      <Select size="sm" borderRadius="8px" value={dashFilter} w="140px"
                        onChange={e => setDashFilter(e.target.value)} bg={inputBg}>
                        <option value="ALL">All Status</option>
                        <option value="UNREAD">Unread</option>
                        <option value="READ">Read</option>
                      </Select>
                      <Button size="sm" leftIcon={<FiCheckSquare />} variant="ghost"
                        onClick={markAllRead}>Mark All Read</Button>
                      <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost"
                        onClick={loadDashboard} isLoading={dashLoading}>Refresh</Button>
                    </HStack>
                  </Flex>

                  {/* Stats */}
                  {centerStats && (
                    <SimpleGrid columns={3} spacing={4} mb={5}>
                      <KpiCard label="Total"   value={centerStats.user.dashboard.total}
                        icon={FiBell}        color="#3F51B5" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Unread"  value={centerStats.user.dashboard.unread}
                        icon={FiAlertCircle} color="#E53E3E" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Today"   value={centerStats.user.dashboard.today}
                        icon={FiCheckCircle} color="#38A169" cardBg={cardBg} borderColor={borderColor} />
                    </SimpleGrid>
                  )}

                  <Box bg={cardBg} borderRadius="14px" border="1px solid"
                    borderColor={borderColor} overflow="hidden">
                    <TableContainer>
                      <Table variant="simple" size="sm">
                        <Thead>
                          <Tr bg={subduedBg}>
                            <Th>Notification</Th>
                            <Th>Type</Th>
                            <Th>Status</Th>
                            <Th>Date</Th>
                            <Th>Actions</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {dashLoading ? (
                            <Tr><Td colSpan={5}><Center py={6}><Spinner /></Center></Td></Tr>
                          ) : dashItems.length === 0 ? (
                            <Tr><Td colSpan={5}>
                              <Center py={8} color="gray.400">
                                <VStack spacing={2}>
                                  <Icon as={FiCheckCircle} boxSize={7} color="green.300" />
                                  <Text fontSize="sm">No notifications found</Text>
                                </VStack>
                              </Center>
                            </Td></Tr>
                          ) : dashItems.map(n => (
                            <NotifRow key={n.id} notif={n}
                              onMarkRead={markRead} onDelete={deleteNotif} />
                          ))}
                        </Tbody>
                      </Table>
                    </TableContainer>
                  </Box>
                  {dashItems.length > 0 && (
                    <Text fontSize="12px" color={subColor} mt={2} textAlign="right">
                      {dashItems.length} notification{dashItems.length !== 1 ? "s" : ""}
                    </Text>
                  )}
                </TabPanel>

                {/* ── Email Notifications ────────────────────────────────── */}
                <TabPanel px={0}>
                  {/* Stats row */}
                  {centerStats && (
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
                      <KpiCard label="Total Sent"  value={centerStats.user.email.total}
                        icon={FiMail}        color="#3F51B5" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Today"       value={centerStats.user.email.today}
                        icon={FiSend}        color="#38A169" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Successful"  value={centerStats.user.email.sent}
                        icon={FiCheckCircle} color="#00897B" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Failed"      value={centerStats.user.email.failed}
                        icon={FiXCircle}     color="#E53E3E" cardBg={cardBg} borderColor={borderColor} />
                    </SimpleGrid>
                  )}

                  <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
                    {/* Compose form */}
                    <Box bg={cardBg} borderRadius="16px" border="1px solid"
                      borderColor={borderColor} p={5}>
                      <Text fontWeight="700" fontSize="sm" mb={4}>Compose Email Notification</Text>
                      <VStack spacing={4} align="stretch">
                        <FormControl>
                          <FormLabel fontSize="sm" fontWeight="600">Template</FormLabel>
                          <Select value={emailTemplate} onChange={e => setEmailTemplate(e.target.value)}
                            borderRadius="10px" fontSize="sm" bg={inputBg}>
                            {EMAIL_TEMPLATES.map(t => (
                              <option key={t.key} value={t.key}>{t.label}</option>
                            ))}
                          </Select>
                        </FormControl>
                        <SimpleGrid columns={2} spacing={3}>
                          <FormControl isRequired>
                            <FormLabel fontSize="sm" fontWeight="600">Recipient Email</FormLabel>
                            <Input value={emailTo} onChange={e => setEmailTo(e.target.value)}
                              placeholder="manager@example.com" type="email"
                              borderRadius="10px" fontSize="sm" bg={inputBg} />
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="sm" fontWeight="600">Recipient Name</FormLabel>
                            <Input value={recipientName} onChange={e => setRecipientName(e.target.value)}
                              placeholder="Operations Manager"
                              borderRadius="10px" fontSize="sm" bg={inputBg} />
                          </FormControl>
                        </SimpleGrid>
                        <FormControl isRequired>
                          <FormLabel fontSize="sm" fontWeight="600">Subject</FormLabel>
                          <Input value={emailSubject} onChange={e => setEmailSubject(e.target.value)}
                            placeholder="Email subject" borderRadius="10px" fontSize="sm" bg={inputBg} />
                        </FormControl>
                        <FormControl isRequired>
                          <FormLabel fontSize="sm" fontWeight="600">Message Body</FormLabel>
                          <Textarea value={emailBody} onChange={e => setEmailBody(e.target.value)}
                            placeholder="Email body…" rows={8}
                            borderRadius="10px" fontSize="sm" bg={inputBg} />
                        </FormControl>

                        {emailResult && (
                          <Alert status={emailResult.ok ? "success" : "error"} borderRadius="10px">
                            <AlertIcon />
                            {emailResult.ok
                              ? `Email sent to ${emailResult.email}`
                              : `Failed: ${emailResult.error || "Check email settings"}`}
                          </Alert>
                        )}

                        <Button colorScheme="blue" leftIcon={<FiSend />} borderRadius="10px"
                          isLoading={emailSending} onClick={sendEmail}>
                          Send Email
                        </Button>
                      </VStack>
                    </Box>

                    {/* Email history */}
                    <Box>
                      <Flex justify="space-between" align="center" mb={3}>
                        <Text fontWeight="700" fontSize="sm" color={textColor}>Email History</Text>
                        <Button size="xs" leftIcon={<FiRefreshCw />} variant="ghost"
                          onClick={loadEmailHistory} isLoading={emailHistLoading}>
                          Refresh
                        </Button>
                      </Flex>
                      <Box bg={cardBg} borderRadius="14px" border="1px solid"
                        borderColor={borderColor} overflow="hidden">
                        <TableContainer>
                          <Table variant="simple" size="sm">
                            <Thead>
                              <Tr bg={subduedBg}>
                                <Th>Subject</Th>
                                <Th>Recipient</Th>
                                <Th>Status</Th>
                                <Th>Date</Th>
                              </Tr>
                            </Thead>
                            <Tbody>
                              {emailHistLoading ? (
                                <Tr><Td colSpan={4}><Center py={4}><Spinner /></Center></Td></Tr>
                              ) : emailHistory.length === 0 ? (
                                <Tr><Td colSpan={4}>
                                  <Center py={6} color="gray.400">
                                    <Text fontSize="sm">No emails sent yet</Text>
                                  </Center>
                                </Td></Tr>
                              ) : emailHistory.map(e => (
                                <Tr key={e.id} _hover={{ bg: hoverBg }}>
                                  <Td fontSize="12px" maxW="200px">
                                    <Text noOfLines={1} title={e.title}>{e.title}</Text>
                                  </Td>
                                  <Td fontSize="11px" color={subColor}>
                                    <Text>{e.recipient_name || "—"}</Text>
                                    <Text fontFamily="mono" fontSize="10px">{e.email_to}</Text>
                                  </Td>
                                  <Td>
                                    <Badge
                                      colorScheme={e.status === "SENT" ? "green" : "red"}
                                      fontSize="9px" borderRadius="full" px={2} variant="subtle">
                                      {e.status === "SENT" ? "Sent" : "Failed"}
                                    </Badge>
                                  </Td>
                                  <Td fontSize="11px" color={subColor} whiteSpace="nowrap">
                                    {new Date(e.created_at).toLocaleDateString("en-US", {
                                      month: "short", day: "numeric",
                                    })}
                                  </Td>
                                </Tr>
                              ))}
                            </Tbody>
                          </Table>
                        </TableContainer>
                      </Box>
                      <Box mt={4} p={4} bg={subduedBg} borderRadius="12px"
                        border="1px solid" borderColor={borderColor}>
                        <Text fontSize="12px" fontWeight="600" color={textColor} mb={2}>
                          Email Setup
                        </Text>
                        <VStack align="stretch" spacing={1} fontSize="11px" color={subColor}>
                          <Text>• In development, emails print to the Django console.</Text>
                          <Text>• For production, set EMAIL_HOST, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD in .env</Text>
                          <Text>• Set EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend for live sending.</Text>
                        </VStack>
                      </Box>
                    </Box>
                  </SimpleGrid>
                </TabPanel>

                {/* ── SMS Notifications ──────────────────────────────────── */}
                <TabPanel px={0}>
                  {centerStats && (
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={6}>
                      <KpiCard label="Total SMS"   value={centerStats.user.sms.total}
                        icon={FiMessageSquare} color="#3F51B5" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Today"       value={centerStats.user.sms.today}
                        icon={FiSend}          color="#38A169" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Delivered"   value={centerStats.user.sms.sent}
                        icon={FiCheckCircle}   color="#00897B" cardBg={cardBg} borderColor={borderColor} />
                      <KpiCard label="Failed"      value={centerStats.user.sms.failed}
                        icon={FiXCircle}       color="#E53E3E" cardBg={cardBg} borderColor={borderColor} />
                    </SimpleGrid>
                  )}

                  {/* SMS log */}
                  <SmsLog cardBg={cardBg} borderColor={borderColor}
                    subduedBg={subduedBg} hoverBg={hoverBg} subColor={subColor} textColor={textColor} />
                </TabPanel>

              </TabPanels>
            </Tabs>
          </TabPanel>

        </TabPanels>
      </Tabs>
    </VStack>
  );
}

// ── SMS log sub-component ─────────────────────────────────────────────────────
function SmsLog({ cardBg, borderColor, subduedBg, hoverBg, subColor, textColor }) {
  const [items,   setItems]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const toast = useToast();
  const inputBg = useColorModeValue("white", "gray.800");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { sms_only: "true" };
      if (typeFilter)   params.type   = typeFilter;
      if (statusFilter) params.status = statusFilter;
      const { data } = await notificationsApi.list(params);
      setItems(Array.isArray(data) ? data : (data?.results || []));
    } catch (err) {
      toast({ title: "Failed to load SMS log", status: "error", duration: 2000 });
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, toast]);

  useEffect(() => { load(); }, [load]);

  return (
    <Box>
      <Flex gap={3} mb={4} wrap="wrap" align="flex-end">
        <FormControl w="180px">
          <FormLabel fontSize="11px" fontWeight="600" mb={1}>Type</FormLabel>
          <Select size="sm" borderRadius="8px" bg={inputBg} value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            {Object.entries(TYPE_META).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </Select>
        </FormControl>
        <FormControl w="140px">
          <FormLabel fontSize="11px" fontWeight="600" mb={1}>Status</FormLabel>
          <Select size="sm" borderRadius="8px" bg={inputBg} value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}>
            <option value="">All</option>
            <option value="SENT">Sent</option>
            <option value="FAILED">Failed</option>
          </Select>
        </FormControl>
        <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={load} isLoading={loading}>
          Refresh
        </Button>
      </Flex>

      <Box bg={cardBg} borderRadius="14px" border="1px solid" borderColor={borderColor} overflow="hidden">
        <TableContainer>
          <Table variant="simple" size="sm">
            <Thead>
              <Tr bg={subduedBg}>
                <Th>Title</Th>
                <Th>Type</Th>
                <Th>Recipient</Th>
                <Th>Phone</Th>
                <Th>Status</Th>
                <Th>Date</Th>
              </Tr>
            </Thead>
            <Tbody>
              {loading ? (
                <Tr><Td colSpan={6}><Center py={6}><Spinner /></Center></Td></Tr>
              ) : items.length === 0 ? (
                <Tr><Td colSpan={6}>
                  <Center py={8} color="gray.400">
                    <VStack spacing={2}>
                      <Icon as={FiMessageSquare} boxSize={7} />
                      <Text fontSize="sm">No SMS records. Use the SMS page to send messages.</Text>
                    </VStack>
                  </Center>
                </Td></Tr>
              ) : items.map(s => {
                const meta = TYPE_META[s.type] || TYPE_META.SYSTEM;
                return (
                  <Tr key={s.id} _hover={{ bg: hoverBg }}>
                    <Td fontSize="12px" maxW="200px">
                      <Text noOfLines={1} title={s.title}>{s.title}</Text>
                    </Td>
                    <Td>
                      <Badge colorScheme={meta.scheme} fontSize="9px" borderRadius="full" px={2}>
                        {meta.label}
                      </Badge>
                    </Td>
                    <Td fontSize="12px">{s.recipient_name || "—"}</Td>
                    <Td fontSize="11px" fontFamily="mono" color={subColor}>{s.sms_to}</Td>
                    <Td>
                      <Badge
                        colorScheme={s.status === "SENT" ? "green" : "red"}
                        fontSize="9px" borderRadius="full" px={2} variant="subtle">
                        {s.status === "SENT" ? "Sent" : "Failed"}
                      </Badge>
                    </Td>
                    <Td fontSize="11px" color={subColor} whiteSpace="nowrap">
                      {new Date(s.created_at).toLocaleString("en-US", {
                        month: "short", day: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })}
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>
      {items.length > 0 && (
        <Text fontSize="12px" color={subColor} mt={2} textAlign="right">
          {items.length} record{items.length !== 1 ? "s" : ""}
        </Text>
      )}
    </Box>
  );
}
