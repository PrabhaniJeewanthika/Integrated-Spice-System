import { useEffect, useState, useCallback } from "react";
import {
  Box, Text, VStack, HStack, Flex, Spinner, Button,
  Badge, Icon, IconButton, Divider, Tooltip,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure, Select,
  NumberInput, NumberInputField, FormControl, FormLabel,
  Alert, AlertIcon, AlertTitle, AlertDescription, Input,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiBell, FiAlertTriangle, FiSend, FiCheck, FiTrash2,
  FiRefreshCw, FiCheckSquare, FiAlertCircle,
} from "react-icons/fi";
import { notificationsApi } from "../../api/notifications";
import { rawMaterialsApi } from "../../api/rawMaterials";
import { suppliersApi } from "../../api/suppliers";
import PageHeader from "../../components/PageHeader";
import ConfirmDialog from "../../components/ConfirmDialog";

const TYPE_META = {
  LOW_STOCK:    { color: "orange", icon: FiAlertTriangle, label: "Low Stock" },
  SUPPLY_ORDER: { color: "blue",   icon: FiSend,          label: "Supply Order" },
  SYSTEM:       { color: "gray",   icon: FiBell,          label: "System" },
};

const STATUS_COLOR = {
  UNREAD: "red", READ: "gray", SENT: "green", FAILED: "red",
};

function NotifCard({ notif, onMarkRead, onDelete, onSendSms }) {
  const meta = TYPE_META[notif.type] || TYPE_META.SYSTEM;
  const isUnread = notif.status === "UNREAD";

  return (
    <Box
      bg="white"
      borderRadius="xl"
      p={4}
      boxShadow="sm"
      borderLeftWidth={4}
      borderLeftColor={isUnread ? meta.color + ".400" : "gray.200"}
      opacity={isUnread ? 1 : 0.75}
      _hover={{ boxShadow: "md" }}
      transition="all 0.15s"
    >
      <HStack justify="space-between" align="flex-start">
        <HStack align="flex-start" spacing={3}>
          <Flex w={9} h={9} align="center" justify="center"
            bg={meta.color + ".50"} borderRadius="lg" flexShrink={0}>
            <Icon as={meta.icon} color={meta.color + ".500"} boxSize={4} />
          </Flex>
          <Box>
            <HStack spacing={2} mb={1}>
              <Text fontWeight="semibold" fontSize="sm">{notif.title}</Text>
              <Badge colorScheme={STATUS_COLOR[notif.status]} fontSize="xs" variant="subtle">
                {notif.status}
              </Badge>
              <Badge colorScheme={meta.color} fontSize="xs" variant="outline">
                {meta.label}
              </Badge>
            </HStack>
            <Text fontSize="xs" color="gray.500" noOfLines={2}>{notif.message}</Text>
            <HStack mt={1} spacing={3} fontSize="xs" color="gray.400">
              <Text>{new Date(notif.created_at).toLocaleString()}</Text>
              {notif.supplier_name && <Text>→ {notif.supplier_name}</Text>}
            </HStack>
          </Box>
        </HStack>

        <HStack spacing={1} flexShrink={0}>
          {notif.type === "LOW_STOCK" && notif.material && (
            <Tooltip label="Send SMS to best supplier">
              <IconButton icon={<FiSend />} size="xs" colorScheme="blue" variant="ghost"
                onClick={() => onSendSms(notif.material, notif.material_name)} />
            </Tooltip>
          )}
          {isUnread && (
            <Tooltip label="Mark as read">
              <IconButton icon={<FiCheck />} size="xs" colorScheme="green" variant="ghost"
                onClick={() => onMarkRead(notif.id)} />
            </Tooltip>
          )}
          <Tooltip label="Delete">
            <IconButton icon={<FiTrash2 />} size="xs" colorScheme="red" variant="ghost"
              onClick={() => onDelete(notif.id)} />
          </Tooltip>
        </HStack>
      </HStack>
    </Box>
  );
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [, setMaterials]                  = useState([]);
  const [loading, setLoading]             = useState(true);
  const [scanning, setScanning]           = useState(false);
  const [filter, setFilter]               = useState("");
  const [smsTarget, setSmsTarget]         = useState(null);
  const [requiredQty, setRequiredQty]     = useState("50");
  const [sending, setSending]             = useState(false);
  const [smsError, setSmsError]           = useState(null);
  const [bestSupplier, setBestSupplier]   = useState(null);
  const [loadingSupplier, setLoadingSupplier] = useState(false);
  const [phone, setPhone]                 = useState("");
  const [smsSent, setSmsSent]             = useState(null);

  const smsModal    = useDisclosure();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const toast = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }

  const load = useCallback(async () => {
    try {
      const [nRes, mRes] = await Promise.all([
        notificationsApi.list(filter ? { status: filter } : {}),
        rawMaterialsApi.list(),
      ]);
      setNotifications(nRes.data);
      setMaterials(mRes.data);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  async function scanLowStock() {
    setScanning(true);
    try {
      const { data } = await notificationsApi.scanLowStock();
      toast({ title: data.message, status: data.created > 0 ? "warning" : "success", duration: 3000 });
      load();
    } finally {
      setScanning(false);
    }
  }

  async function markRead(id) {
    await notificationsApi.markRead(id);
    setNotifications(ns => ns.map(n => n.id === id ? { ...n, status: "READ" } : n));
  }

  async function markAllRead() {
    await notificationsApi.markAllRead();
    setNotifications(ns => ns.map(n => ({ ...n, status: "READ" })));
    toast({ title: "All marked as read", status: "success", duration: 2000 });
  }

  async function deleteNotif(id) {
    await notificationsApi.remove(id);
    setNotifications(ns => ns.filter(n => n.id !== id));
  }

  async function openSms(materialId, materialName) {
    setSmsTarget({ id: materialId, name: materialName });
    setRequiredQty("50");
    setSmsError(null);
    setSmsSent(null);
    setPhone("");
    setBestSupplier(null);
    smsModal.onOpen();

    // Pre-fetch best supplier so user sees the phone number before sending
    setLoadingSupplier(true);
    try {
      const { data } = await suppliersApi.ranking(materialId);
      const top = data.ranked_suppliers?.[0];
      if (top) {
        setBestSupplier(top);
        setPhone(top.supplier_phone || "");
      } else {
        setSmsError("No supplier found for this material. Add a supplier price in the Suppliers page first.");
      }
    } catch {
      setSmsError("Could not load supplier info.");
    } finally {
      setLoadingSupplier(false);
    }
  }

  async function sendSms() {
    if (!phone.trim()) {
      setSmsError("Please enter a phone number.");
      return;
    }
    setSending(true);
    setSmsError(null);
    try {
      const { data } = await notificationsApi.sendSms(
        smsTarget.id,
        parseFloat(requiredQty),
        phone.trim()
      );
      if (data.ok) {
        setSmsSent({ supplier: data.supplier, phone: data.phone, message: data.message });
        load();
      } else {
        setSmsError(data.error || "Failed to send SMS.");
      }
    } catch (err) {
      setSmsError(err?.response?.data?.error || err?.message || "An unexpected error occurred.");
    } finally {
      setSending(false);
    }
  }

  const unread = notifications.filter(n => n.status === "UNREAD").length;

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="300px">
        <Spinner size="xl" color="spice.500" />
      </Flex>
    );
  }

  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="Notifications"
        description="Low-stock alerts and inventory warning notifications"
      >
        <Select size="sm" w="140px" value={filter}
          onChange={e => setFilter(e.target.value)} focusBorderColor="#75B841">
          <option value="">All</option>
          <option value="UNREAD">Unread</option>
          <option value="READ">Read</option>
          <option value="SENT">SMS Sent</option>
          <option value="FAILED">Failed</option>
        </Select>
        <Tooltip label="Scan for low stock now">
          <Button size="sm" leftIcon={<FiRefreshCw />} colorScheme="orange" variant="outline"
            isLoading={scanning}
            onClick={() => askConfirm("Scan Low Stock", "Scan inventory and create low-stock alerts for materials below reorder level?", scanLowStock, "Scan Now", "orange")}>
            Scan Stock
          </Button>
        </Tooltip>
        {unread > 0 && (
          <Button size="sm" leftIcon={<FiCheckSquare />} variant="ghost"
            onClick={markAllRead}>
            Mark all read
          </Button>
        )}
      </PageHeader>

      {/* Notification list */}
      {notifications.length === 0 ? (
        <Flex direction="column" align="center" py={16} gap={3} color="gray.400">
          <Icon as={FiBell} boxSize={10} />
          <Text>No notifications. Click "Scan Stock" to check for low-stock alerts.</Text>
        </Flex>
      ) : (
        <VStack align="stretch" spacing={2}>
          {notifications.map(n => (
            <NotifCard key={n.id} notif={n}
              onMarkRead={markRead}
              onDelete={deleteNotif}
              onSendSms={openSms} />
          ))}
        </VStack>
      )}

      {/* Send SMS Modal */}
      <Modal isOpen={smsModal.isOpen} onClose={smsModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700" pb={2}>
            <HStack spacing={2}>
              <Box as={FiSend} color="blue.500" />
              <Text>Send Supply SMS</Text>
            </HStack>
            <Text fontSize="sm" fontWeight="normal" color="gray.500" mt={1}>
              Material: <b>{smsTarget?.name}</b>
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />

          <ModalBody py={5}>
            {/* ── Success state ── */}
            {smsSent ? (
              <VStack spacing={4} align="stretch">
                <Alert status="success" borderRadius="xl" variant="left-accent">
                  <AlertIcon />
                  <Box>
                    <AlertTitle>SMS Sent Successfully!</AlertTitle>
                    <AlertDescription fontSize="sm" display="block" mt={1}>
                      Message delivered to <b>{smsSent.supplier}</b> at <b>{smsSent.phone}</b>
                    </AlertDescription>
                  </Box>
                </Alert>
                {smsSent.message && (
                  <Box bg="gray.50" borderRadius="lg" p={4} borderWidth="1px" borderColor="gray.200">
                    <Text fontSize="xs" fontWeight="700" color="gray.500" mb={2} textTransform="uppercase" letterSpacing="wide">
                      Message Sent
                    </Text>
                    <Text fontSize="sm" whiteSpace="pre-line" color="gray.600">{smsSent.message}</Text>
                  </Box>
                )}
              </VStack>
            ) : (
              <VStack spacing={4} align="stretch" onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!phone.trim() || loadingSupplier) return;
                  askConfirm(
                    "Send Supply SMS",
                    `Send SMS to ${bestSupplier?.supplier_name || phone} for ${requiredQty} units of ${smsTarget?.name}?`,
                    sendSms,
                    "Send SMS",
                    "blue"
                  );
                }
              }}>
                {/* Loading supplier */}
                {loadingSupplier && (
                  <Flex justify="center" align="center" py={4} gap={3} color="gray.500">
                    <Spinner size="sm" />
                    <Text fontSize="sm">Finding best supplier…</Text>
                  </Flex>
                )}

                {/* Supplier info card */}
                {bestSupplier && !loadingSupplier && (
                  <Box bg="blue.50" borderRadius="xl" p={4} borderWidth="1px" borderColor="blue.100">
                    <Text fontSize="xs" fontWeight="700" color="blue.600" mb={2} textTransform="uppercase" letterSpacing="wide">
                      Best Supplier (Auto-selected)
                    </Text>
                    <HStack justify="space-between">
                      <VStack align="flex-start" spacing={0}>
                        <Text fontWeight="700" color="blue.800">{bestSupplier.supplier_name}</Text>
                        <Text fontSize="xs" color="blue.600">
                          Score: {bestSupplier.score}/100 · {bestSupplier.availability.replace("_", " ")}
                        </Text>
                      </VStack>
                      <Badge colorScheme="blue" variant="solid" borderRadius="lg" px={2}>
                        #{1} Ranked
                      </Badge>
                    </HStack>
                  </Box>
                )}

                {/* Error alert */}
                {smsError && (
                  <Alert status="error" borderRadius="xl" variant="left-accent">
                    <AlertIcon as={FiAlertCircle} />
                    <Box>
                      <AlertTitle fontSize="sm">Cannot Send SMS</AlertTitle>
                      <AlertDescription fontSize="sm" display="block" mt={1}>{smsError}</AlertDescription>
                      {smsError.toLowerCase().includes("no supplier") && (
                        <Text fontSize="xs" color="red.600" mt={2}>
                          Go to <b>Suppliers</b> → select a supplier → <b>Add Price</b> for this material.
                        </Text>
                      )}
                    </Box>
                  </Alert>
                )}

                <Divider />

                {/* Phone number field */}
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">
                    Recipient Phone Number
                    <Text as="span" fontWeight="normal" color="gray.400" ml={2} fontSize="xs">
                      (E.164: +94XXXXXXXXX or 07XXXXXXXX)
                    </Text>
                  </FormLabel>
                  <Input
                    value={phone}
                    onChange={(e) => { setPhone(e.target.value); setSmsError(null); }}
                    placeholder="+94711234567 or 0711234567"
                    borderRadius="lg"
                    fontSize="md"
                    fontFamily="mono"
                  />
                  <Text fontSize="xs" color="gray.400" mt={1}>
                    Pre-filled from supplier record. You can change this to send to any number.
                  </Text>
                </FormControl>

                {/* Quantity */}
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Required Quantity</FormLabel>
                  <HStack>
                    <NumberInput
                      value={requiredQty}
                      onChange={(v) => { setRequiredQty(v); setSmsError(null); }}
                      min={1} flex={1}
                    >
                      <NumberInputField borderRadius="lg" focusBorderColor="blue.400" />
                    </NumberInput>
                    <Text color="gray.500" flexShrink={0}>kg / units</Text>
                  </HStack>
                </FormControl>

                <Box bg="blue.50" borderRadius="lg" p={3} borderWidth="1px" borderColor="blue.200">
                  <Text fontSize="xs" color="blue.700">
                    SMS will be sent via Notify.lk to the number above. An order log is created automatically.
                  </Text>
                </Box>
              </VStack>
            )}
          </ModalBody>

          <Divider />
          <ModalFooter gap={2}>
            {smsSent ? (
              <Button colorScheme="blue" onClick={smsModal.onClose} borderRadius="lg" w="full">
                Done
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={smsModal.onClose} borderRadius="lg">Cancel</Button>
                <Button
                  colorScheme="blue"
                  leftIcon={<FiSend />}
                  isLoading={sending}
                  loadingText="Sending…"
                  onClick={() => askConfirm(
                    "Send Supply SMS",
                    `Send SMS to ${bestSupplier?.supplier_name || phone} for ${requiredQty} units of ${smsTarget?.name}?`,
                    sendSms,
                    "Send SMS",
                    "blue"
                  )}
                  borderRadius="lg"
                  isDisabled={!phone.trim() || loadingSupplier}
                >
                  Send SMS
                </Button>
              </>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>
      <ConfirmDialog
        isOpen={confirmDisc.isOpen}
        onClose={confirmDisc.onClose}
        onConfirm={runConfirm}
        title={confirmState?.title}
        body={confirmState?.body}
        confirmLabel={confirmState?.label}
        colorScheme={confirmState?.scheme}
        isLoading={scanning || sending}
      />
    </VStack>
  );
}
