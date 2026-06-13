import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  VStack, HStack, Text, Badge, Spinner, Flex, Divider, SimpleGrid,
  FormControl, FormLabel, Input, Select, Textarea, NumberInput, NumberInputField,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, useDisclosure, useToast, IconButton, Tooltip,
  Alert, AlertIcon, AlertDescription, AlertTitle, useColorModeValue,
  Center, Tag, TagLabel,
} from "@chakra-ui/react";
import {
  FiPlus, FiTrash2, FiSend, FiCheckCircle, FiXCircle, FiEye,
  FiShoppingCart, FiPackage, FiDollarSign, FiTruck, FiClock,
} from "react-icons/fi";
import { purchasesApi } from "../../api/purchases";
import { suppliersApi } from "../../api/suppliers";
import { rawMaterialsApi } from "../../api/rawMaterials";

const STATUS_CFG = {
  DRAFT:     { color: "gray",   label: "Draft"     },
  SENT:      { color: "blue",   label: "Sent"      },
  CONFIRMED: { color: "purple", label: "Confirmed" },
  RECEIVED:  { color: "green",  label: "Received"  },
  CANCELLED: { color: "red",    label: "Cancelled" },
};

const EMPTY_PO = { supplier: "", order_date: new Date().toISOString().slice(0, 10), expected_delivery: "", notes: "" };
const EMPTY_ITEM = { material: "", quantity: "", unit_price: "" };

function formatLKR(val) {
  const n = Number(val || 0);
  if (n >= 1_000_000) return `LKR ${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `LKR ${(n / 1_000).toFixed(1)}K`;
  return `LKR ${n.toLocaleString()}`;
}

// ── Stat card ──────────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, accent, sub }) {
  const bg     = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("gray.100", "gray.700");
  return (
    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
      <Flex justify="space-between" align="flex-start">
        <Box>
          <Text fontSize="xs" fontWeight="600" color="gray.500" textTransform="uppercase" letterSpacing="wide">{label}</Text>
          <Text fontSize="2xl" fontWeight="800" mt={1} color={accent}>{value}</Text>
          {sub && <Text fontSize="xs" color="gray.400" mt={0.5}>{sub}</Text>}
        </Box>
        <Center w="40px" h="40px" borderRadius="lg" bg={`${accent}18`}>
          <Box as={Icon} size="20px" color={accent} />
        </Center>
      </Flex>
    </Box>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
export default function PurchasesPage() {
  const [orders, setOrders]       = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [form, setForm]           = useState(EMPTY_PO);
  const [newItem, setNewItem]     = useState(EMPTY_ITEM);
  const [viewPO, setViewPO]       = useState(null);
  const [filterStatus, setFilterStatus] = useState("");

  const createModal  = useDisclosure();
  const detailModal  = useDisclosure();
  const receiveModal = useDisclosure();
  const toast = useToast();

  // ── Colors ────────────────────────────────────────────────────────────
  const tableBg  = useColorModeValue("white", "#1E293B");
  const theadBg  = useColorModeValue("#F8FAFC", "#0F172A");
  const border   = useColorModeValue("gray.100", "gray.700");
  const rowHover = useColorModeValue("gray.50", "#1a2744");
  const muted    = useColorModeValue("gray.500", "gray.400");
  const thColor  = useColorModeValue("gray.500", "gray.400");
  const panelBg  = useColorModeValue("gray.50", "#0F172A");

  // ── Load ──────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const [oRes, sRes, mRes] = await Promise.all([
        purchasesApi.list(),
        suppliersApi.list(),
        rawMaterialsApi.list(),
      ]);
      setOrders(oRes.data);
      setSuppliers(sRes.data.filter(s => s.is_active));
      setMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // ── Derived stats ──────────────────────────────────────────────────────
  const totalValue   = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const draftCount   = orders.filter(o => o.status === "DRAFT").length;
  const pendingCount = orders.filter(o => ["SENT","CONFIRMED"].includes(o.status)).length;
  const recvCount    = orders.filter(o => o.status === "RECEIVED").length;

  const filtered = orders.filter(o => !filterStatus || o.status === filterStatus);

  // ── Create PO ─────────────────────────────────────────────────────────
  async function createPO() {
    if (!form.supplier || !form.order_date) {
      toast({ title: "Supplier and order date are required", status: "warning", duration: 2500 });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        supplier:          form.supplier,
        order_date:        form.order_date,
        expected_delivery: form.expected_delivery || null,
        notes:             form.notes || "",
      };
      const { data } = await purchasesApi.create(payload);
      toast({ title: "Purchase order created", status: "success", duration: 2000 });
      createModal.onClose();
      setForm(EMPTY_PO);
      load();
      setViewPO(data);
      detailModal.onOpen();
    } catch (err) {
      const msg = err?.response?.data?.detail
        || Object.values(err?.response?.data || {}).flat().join(" ")
        || "Create failed";
      toast({ title: msg, status: "error", duration: 4000 });
    } finally { setSaving(false); }
  }

  // ── Add item to PO ─────────────────────────────────────────────────────
  async function addItem() {
    if (!newItem.material || !newItem.quantity || !newItem.unit_price) {
      toast({ title: "Fill all item fields", status: "warning", duration: 2000 });
      return;
    }
    setSaving(true);
    try {
      const { data } = await purchasesApi.addItem(viewPO.id, newItem);
      // Refresh the PO detail
      const refreshed = await purchasesApi.list();
      const updated = refreshed.data.find(o => o.id === viewPO.id);
      setViewPO(updated);
      setOrders(refreshed.data);
      setNewItem(EMPTY_ITEM);
      toast({ title: "Item added", status: "success", duration: 1500 });
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "Failed to add item", status: "error", duration: 3000 });
    } finally { setSaving(false); }
  }

  // ── Remove item ────────────────────────────────────────────────────────
  async function removeItem(itemId) {
    await purchasesApi.removeItem(viewPO.id, itemId);
    const refreshed = await purchasesApi.list();
    const updated = refreshed.data.find(o => o.id === viewPO.id);
    setViewPO(updated);
    setOrders(refreshed.data);
  }

  // ── Status actions ─────────────────────────────────────────────────────
  async function markSent(po) {
    try {
      await purchasesApi.markSent(po.id);
      toast({ title: `PO #${po.id} sent to ${po.supplier_name}`, status: "success", duration: 2000 });
      load();
      if (viewPO?.id === po.id) {
        const r = await purchasesApi.list();
        setViewPO(r.data.find(o => o.id === po.id));
      }
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "Failed", status: "error", duration: 3000 });
    }
  }

  async function markReceived(po) {
    try {
      await purchasesApi.markReceived(po.id, []);
      toast({ title: `PO #${po.id} received — stock updated`, status: "success", duration: 3000 });
      load();
      receiveModal.onClose();
      detailModal.onClose();
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "Failed", status: "error", duration: 3000 });
    }
  }

  async function cancelPO(po) {
    try {
      await purchasesApi.cancel(po.id);
      toast({ title: `PO #${po.id} cancelled`, status: "info", duration: 2000 });
      load();
      if (detailModal.isOpen) detailModal.onClose();
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "Failed", status: "error", duration: 3000 });
    }
  }

  function openDetail(po) { setViewPO(po); detailModal.onOpen(); }

  if (loading) return (
    <Flex justify="center" align="center" minH="300px">
      <Spinner size="xl" color="blue.500" thickness="3px" />
    </Flex>
  );

  return (
    <VStack align="stretch" spacing={6}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <Flex justify="space-between" align="flex-end" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg" fontWeight="700">Purchase Orders</Heading>
          <Text color={muted} fontSize="sm" mt={0.5}>
            {orders.length} total · {formatLKR(totalValue)} total value
          </Text>
        </Box>
        <Button colorScheme="blue" leftIcon={<FiPlus />} onClick={() => { setForm(EMPTY_PO); createModal.onOpen(); }}>
          New Purchase Order
        </Button>
      </Flex>

      {/* ── Stat cards ──────────────────────────────────────────────────── */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <StatCard label="Total Orders"    value={orders.length}  icon={FiShoppingCart} accent="#3B82F6" sub="all time" />
        <StatCard label="Drafts"          value={draftCount}     icon={FiClock}        accent="#8B5CF6" sub="awaiting send" />
        <StatCard label="In Progress"     value={pendingCount}   icon={FiTruck}        accent="#F97316" sub="sent/confirmed" />
        <StatCard label="Received"        value={recvCount}      icon={FiCheckCircle}  accent="#22C55E" sub="stock updated" />
      </SimpleGrid>

      {/* ── Filter ──────────────────────────────────────────────────────── */}
      <HStack spacing={2} flexWrap="wrap">
        {["", "DRAFT", "SENT", "CONFIRMED", "RECEIVED", "CANCELLED"].map(s => (
          <Button key={s} size="sm" borderRadius="lg"
            variant={filterStatus === s ? "solid" : "outline"}
            colorScheme={filterStatus === s ? "blue" : "gray"}
            onClick={() => setFilterStatus(s)}>
            {s || "All"} {s && `(${orders.filter(o => o.status === s).length})`}
          </Button>
        ))}
      </HStack>

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <Box bg={tableBg} borderRadius="xl" borderWidth="1px" borderColor={border}
        boxShadow="sm" overflow="hidden">
        <TableContainer>
          <Table variant="simple" size="md">
            <Thead bg={theadBg}>
              <Tr>
                <Th color={thColor} fontSize="xs">PO #</Th>
                <Th color={thColor} fontSize="xs">Supplier</Th>
                <Th color={thColor} fontSize="xs">Order Date</Th>
                <Th color={thColor} fontSize="xs">Expected</Th>
                <Th color={thColor} fontSize="xs">Items</Th>
                <Th color={thColor} fontSize="xs" isNumeric>Total</Th>
                <Th color={thColor} fontSize="xs">Status</Th>
                <Th color={thColor} fontSize="xs" textAlign="right" pr={5}>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filtered.map(po => {
                const cfg = STATUS_CFG[po.status] || STATUS_CFG.DRAFT;
                return (
                  <Tr key={po.id} _hover={{ bg: rowHover }} cursor="pointer"
                    onClick={() => openDetail(po)}>
                    <Td fontWeight="700" fontSize="sm" color="blue.500">#{po.id}</Td>
                    <Td fontSize="sm" fontWeight="600">{po.supplier_name}</Td>
                    <Td fontSize="sm" color={muted}>{po.order_date}</Td>
                    <Td fontSize="sm" color={muted}>{po.expected_delivery || "—"}</Td>
                    <Td>
                      <Tag colorScheme="blue" size="sm" borderRadius="full">
                        <TagLabel>{po.item_count} items</TagLabel>
                      </Tag>
                    </Td>
                    <Td isNumeric fontWeight="700" fontSize="sm">{formatLKR(po.total_amount)}</Td>
                    <Td>
                      <Badge colorScheme={cfg.color} variant="subtle" borderRadius="md" px={2}>
                        {cfg.label}
                      </Badge>
                    </Td>
                    <Td pr={5} onClick={e => e.stopPropagation()}>
                      <HStack spacing={1} justify="flex-end">
                        {po.status === "DRAFT" && (
                          <Tooltip label="Send to Supplier">
                            <IconButton icon={<FiSend />} size="sm" colorScheme="blue"
                              variant="ghost" borderRadius="lg" onClick={() => markSent(po)} />
                          </Tooltip>
                        )}
                        {["SENT","CONFIRMED"].includes(po.status) && (
                          <Tooltip label="Mark Received">
                            <IconButton icon={<FiCheckCircle />} size="sm" colorScheme="green"
                              variant="ghost" borderRadius="lg" onClick={() => markReceived(po)} />
                          </Tooltip>
                        )}
                        {po.status !== "RECEIVED" && po.status !== "CANCELLED" && (
                          <Tooltip label="Cancel">
                            <IconButton icon={<FiXCircle />} size="sm" colorScheme="red"
                              variant="ghost" borderRadius="lg" onClick={() => cancelPO(po)} />
                          </Tooltip>
                        )}
                        <Tooltip label="View Details">
                          <IconButton icon={<FiEye />} size="sm" variant="ghost"
                            borderRadius="lg" onClick={() => openDetail(po)} />
                        </Tooltip>
                      </HStack>
                    </Td>
                  </Tr>
                );
              })}
              {filtered.length === 0 && (
                <Tr>
                  <Td colSpan={8} py={14} textAlign="center" color={muted}>
                    {filterStatus ? `No ${filterStatus} orders.` : "No purchase orders yet. Create one to get started."}
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>

      {/* ══ Create PO Modal ══════════════════════════════════════════════ */}
      <Modal isOpen={createModal.isOpen} onClose={createModal.onClose} size="lg" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">New Purchase Order</ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Supplier</FormLabel>
                <Select value={form.supplier} borderRadius="lg"
                  onChange={e => setForm(f => ({ ...f, supplier: e.target.value }))}
                  placeholder="Select supplier…">
                  {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </FormControl>
              <HStack spacing={3} w="full">
                <FormControl isRequired flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Order Date</FormLabel>
                  <Input type="date" value={form.order_date} borderRadius="lg"
                    onChange={e => setForm(f => ({ ...f, order_date: e.target.value }))} />
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Expected Delivery</FormLabel>
                  <Input type="date" value={form.expected_delivery} borderRadius="lg"
                    onChange={e => setForm(f => ({ ...f, expected_delivery: e.target.value }))} />
                </FormControl>
              </HStack>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Notes</FormLabel>
                <Textarea value={form.notes} borderRadius="lg" rows={2} resize="none"
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
              </FormControl>
              <Alert status="info" borderRadius="xl" fontSize="sm">
                <AlertIcon />
                <AlertDescription>
                  After creating, you can add line items (materials) to this order.
                </AlertDescription>
              </Alert>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={createModal.onClose} borderRadius="lg">Cancel</Button>
            <Button colorScheme="blue" isLoading={saving} onClick={createPO} borderRadius="lg">
              Create Order
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ Detail / Items Modal ══════════════════════════════════════════ */}
      <Modal isOpen={detailModal.isOpen} onClose={detailModal.onClose} size="4xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          {viewPO && (() => {
            const cfg = STATUS_CFG[viewPO.status] || STATUS_CFG.DRAFT;
            const canEdit = viewPO.status === "DRAFT";
            return (
              <>
                <ModalHeader fontWeight="700" pb={1}>
                  <HStack spacing={3}>
                    <Box as={FiShoppingCart} color="blue.500" />
                    <Text>Purchase Order #{viewPO.id}</Text>
                    <Badge colorScheme={cfg.color} variant="subtle" borderRadius="md" px={2}>
                      {cfg.label}
                    </Badge>
                  </HStack>
                  <Text fontSize="sm" fontWeight="normal" color={muted} mt={1}>
                    {viewPO.supplier_name} · {viewPO.order_date}
                    {viewPO.expected_delivery && ` · Expected: ${viewPO.expected_delivery}`}
                  </Text>
                </ModalHeader>
                <ModalCloseButton />
                <Divider />
                <ModalBody py={5} maxH="70vh" overflowY="auto">
                  <VStack align="stretch" spacing={5}>

                    {/* Summary cards */}
                    <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
                      <Box bg={panelBg} borderRadius="xl" p={3} borderWidth="1px" borderColor={border} textAlign="center">
                        <Text fontSize="xs" color={muted}>Items</Text>
                        <Text fontWeight="800" fontSize="xl">{viewPO.item_count}</Text>
                      </Box>
                      <Box bg={panelBg} borderRadius="xl" p={3} borderWidth="1px" borderColor={border} textAlign="center">
                        <Text fontSize="xs" color={muted}>Total Value</Text>
                        <Text fontWeight="800" fontSize="lg" color="blue.500">{formatLKR(viewPO.total_amount)}</Text>
                      </Box>
                      <Box bg={panelBg} borderRadius="xl" p={3} borderWidth="1px" borderColor={border} textAlign="center">
                        <Text fontSize="xs" color={muted}>Created By</Text>
                        <Text fontWeight="700" fontSize="sm">{viewPO.created_by_name || "—"}</Text>
                      </Box>
                      <Box bg={panelBg} borderRadius="xl" p={3} borderWidth="1px" borderColor={border} textAlign="center">
                        <Text fontSize="xs" color={muted}>Status</Text>
                        <Badge colorScheme={cfg.color} variant="solid" borderRadius="md" px={2} mt={1}>
                          {cfg.label}
                        </Badge>
                      </Box>
                    </SimpleGrid>

                    {/* Line items table */}
                    <Box>
                      <Text fontWeight="700" fontSize="sm" mb={3}>Line Items</Text>
                      <Box borderRadius="xl" borderWidth="1px" borderColor={border} overflow="hidden">
                        <TableContainer>
                          <Table size="sm" variant="simple">
                            <Thead bg={theadBg}>
                              <Tr>
                                <Th color={thColor}>Material</Th>
                                <Th color={thColor} isNumeric>Quantity</Th>
                                <Th color={thColor} isNumeric>Unit Price</Th>
                                <Th color={thColor} isNumeric>Line Total</Th>
                                {viewPO.status === "RECEIVED" && <Th color={thColor} isNumeric>Received</Th>}
                                {canEdit && <Th></Th>}
                              </Tr>
                            </Thead>
                            <Tbody>
                              {viewPO.items?.map(item => (
                                <Tr key={item.id} _hover={{ bg: rowHover }}>
                                  <Td fontWeight="600">{item.material_name}
                                    <Text as="span" color={muted} fontSize="xs" ml={1}>/{item.material_unit}</Text>
                                  </Td>
                                  <Td isNumeric>{Number(item.quantity).toFixed(2)}</Td>
                                  <Td isNumeric>LKR {Number(item.unit_price).toLocaleString()}</Td>
                                  <Td isNumeric fontWeight="700">{formatLKR(item.line_total)}</Td>
                                  {viewPO.status === "RECEIVED" && (
                                    <Td isNumeric color="green.600" fontWeight="600">
                                      {item.received_qty != null ? Number(item.received_qty).toFixed(2) : "—"}
                                    </Td>
                                  )}
                                  {canEdit && (
                                    <Td>
                                      <IconButton icon={<FiTrash2 />} size="xs" colorScheme="red"
                                        variant="ghost" borderRadius="md" onClick={() => removeItem(item.id)} />
                                    </Td>
                                  )}
                                </Tr>
                              ))}
                              {(!viewPO.items || viewPO.items.length === 0) && (
                                <Tr>
                                  <Td colSpan={canEdit ? 5 : 4} textAlign="center" py={6} color={muted}>
                                    No items yet. Add materials below.
                                  </Td>
                                </Tr>
                              )}
                              {/* Total row */}
                              {viewPO.items?.length > 0 && (
                                <Tr bg={theadBg}>
                                  <Td colSpan={3} fontWeight="700" fontSize="sm">Total</Td>
                                  <Td isNumeric fontWeight="800" color="blue.600" fontSize="sm">
                                    {formatLKR(viewPO.total_amount)}
                                  </Td>
                                  {viewPO.status === "RECEIVED" && <Td />}
                                  {canEdit && <Td />}
                                </Tr>
                              )}
                            </Tbody>
                          </Table>
                        </TableContainer>
                      </Box>
                    </Box>

                    {/* Add item form (DRAFT only) */}
                    {canEdit && (
                      <Box bg={panelBg} borderRadius="xl" p={4} borderWidth="1px" borderColor={border}>
                        <Text fontWeight="700" fontSize="sm" mb={3}>Add Item</Text>
                        <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={3}>
                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="600">Material</FormLabel>
                            <Select size="sm" value={newItem.material} borderRadius="lg"
                              onChange={e => setNewItem(i => ({ ...i, material: e.target.value }))}
                              placeholder="Select…">
                              {materials.map(m => (
                                <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                              ))}
                            </Select>
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="600">Quantity</FormLabel>
                            <NumberInput size="sm" value={newItem.quantity} min={0.001}
                              onChange={v => setNewItem(i => ({ ...i, quantity: v }))}>
                              <NumberInputField placeholder="0.00" borderRadius="lg" />
                            </NumberInput>
                          </FormControl>
                          <FormControl>
                            <FormLabel fontSize="xs" fontWeight="600">Unit Price (LKR)</FormLabel>
                            <NumberInput size="sm" value={newItem.unit_price} min={0}
                              onChange={v => setNewItem(i => ({ ...i, unit_price: v }))}>
                              <NumberInputField placeholder="0.00" borderRadius="lg" />
                            </NumberInput>
                          </FormControl>
                        </SimpleGrid>
                        <Button size="sm" colorScheme="blue" leftIcon={<FiPlus />} mt={3}
                          borderRadius="lg" isLoading={saving}
                          isDisabled={!newItem.material || !newItem.quantity || !newItem.unit_price}
                          onClick={addItem}>
                          Add Item
                        </Button>
                      </Box>
                    )}

                    {/* Notes */}
                    {viewPO.notes && (
                      <Box bg={panelBg} borderRadius="xl" p={4} borderWidth="1px" borderColor={border}>
                        <Text fontSize="xs" fontWeight="700" color={muted} mb={1}>Notes</Text>
                        <Text fontSize="sm">{viewPO.notes}</Text>
                      </Box>
                    )}
                  </VStack>
                </ModalBody>
                <Divider />
                <ModalFooter gap={2} flexWrap="wrap">
                  <Button variant="ghost" onClick={detailModal.onClose} borderRadius="lg">Close</Button>
                  {viewPO.status === "DRAFT" && viewPO.item_count > 0 && (
                    <Button colorScheme="blue" leftIcon={<FiSend />} borderRadius="lg"
                      onClick={() => markSent(viewPO)}>
                      Send to Supplier
                    </Button>
                  )}
                  {["SENT","CONFIRMED"].includes(viewPO.status) && (
                    <Button colorScheme="green" leftIcon={<FiCheckCircle />} borderRadius="lg"
                      onClick={() => markReceived(viewPO)}>
                      Mark Received (Update Stock)
                    </Button>
                  )}
                  {viewPO.status !== "RECEIVED" && viewPO.status !== "CANCELLED" && (
                    <Button colorScheme="red" variant="ghost" leftIcon={<FiXCircle />} borderRadius="lg"
                      onClick={() => cancelPO(viewPO)}>
                      Cancel Order
                    </Button>
                  )}
                </ModalFooter>
              </>
            );
          })()}
        </ModalContent>
      </Modal>
    </VStack>
  );
}
