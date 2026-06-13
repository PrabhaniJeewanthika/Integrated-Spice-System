import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Text, VStack, HStack, Flex, Spinner, Button,
  Badge, Icon, IconButton, Divider, useToast, Tooltip,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure, Select,
  NumberInput, NumberInputField, FormControl, FormLabel,
} from "@chakra-ui/react";
import {
  FiBell, FiAlertTriangle, FiSend, FiCheck, FiTrash2,
  FiRefreshCw, FiCheckSquare,
} from "react-icons/fi";
import { notificationsApi } from "../../api/notifications";
import { rawMaterialsApi } from "../../api/rawMaterials";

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
  const [materials, setMaterials]         = useState([]);
  const [loading, setLoading]             = useState(true);
  const [scanning, setScanning]           = useState(false);
  const [filter, setFilter]               = useState("");
  const [smsTarget, setSmsTarget]         = useState(null);
  const [requiredQty, setRequiredQty]     = useState("50");
  const [sending, setSending]             = useState(false);

  const smsModal = useDisclosure();
  const toast    = useToast();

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

  function openSms(materialId, materialName) {
    setSmsTarget({ id: materialId, name: materialName });
    setRequiredQty("50");
    smsModal.onOpen();
  }

  async function sendSms() {
    setSending(true);
    try {
      const { data } = await notificationsApi.sendSms(smsTarget.id, parseFloat(requiredQty));
      if (data.ok) {
        toast({
          title: `SMS sent to ${data.supplier}`,
          description: `Phone: ${data.phone}`,
          status: "success", duration: 4000,
        });
        smsModal.onClose();
        load();
      } else {
        toast({ title: "SMS failed", description: data.error, status: "error", duration: 4000 });
      }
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
      {/* Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <HStack>
            <Heading size="lg">Notifications</Heading>
            {unread > 0 && (
              <Badge colorScheme="red" borderRadius="full" px={2} fontSize="sm">{unread} unread</Badge>
            )}
          </HStack>
          <Text color="gray.500">Low-stock alerts and supplier SMS log</Text>
        </Box>
        <HStack>
          <Select size="sm" w="140px" value={filter}
            onChange={e => setFilter(e.target.value)} focusBorderColor="#4CAF1A">
            <option value="">All</option>
            <option value="UNREAD">Unread</option>
            <option value="READ">Read</option>
            <option value="SENT">SMS Sent</option>
            <option value="FAILED">Failed</option>
          </Select>
          <Tooltip label="Scan for low stock now">
            <Button size="sm" leftIcon={<FiRefreshCw />} colorScheme="orange" variant="outline"
              isLoading={scanning} onClick={scanLowStock}>
              Scan Stock
            </Button>
          </Tooltip>
          {unread > 0 && (
            <Button size="sm" leftIcon={<FiCheckSquare />} variant="ghost"
              onClick={markAllRead}>
              Mark all read
            </Button>
          )}
        </HStack>
      </Flex>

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
      <Modal isOpen={smsModal.isOpen} onClose={smsModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Send Supply SMS</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <Text fontSize="sm" color="gray.600">
                An SMS will be sent to the best-ranked supplier for <b>{smsTarget?.name}</b>.
                The supplier with IN_STOCK status and lowest price will be selected automatically.
              </Text>
              <Divider />
              <FormControl isRequired>
                <FormLabel>Required Quantity</FormLabel>
                <HStack>
                  <NumberInput value={requiredQty} onChange={setRequiredQty} min={1} flex={1}>
                    <NumberInputField focusBorderColor="#4CAF1A" />
                  </NumberInput>
                  <Text color="gray.500">kg / units</Text>
                </HStack>
              </FormControl>
              <Box bg="blue.50" borderRadius="lg" p={3}>
                <Text fontSize="xs" color="blue.700">
                  In development mode (no Twilio keys set), the SMS will be printed to the server
                  console instead of being sent. Set TWILIO_* env vars for real SMS.
                </Text>
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={smsModal.onClose}>Cancel</Button>
            <Button colorScheme="blue" leftIcon={<FiSend />}
              isLoading={sending} onClick={sendSms}>
              Send SMS
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
