import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  HStack, VStack, Text, Badge, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton, FormControl,
  FormLabel, Input, Select, Textarea, NumberInput, NumberInputField,
  useDisclosure, useToast, Spinner, Flex, Menu, MenuButton, MenuList, MenuItem,
  IconButton,
} from "@chakra-ui/react";
import { FiPlus, FiChevronDown } from "react-icons/fi";
import { ordersApi } from "../../api/orders";
import { productsApi } from "../../api/products";

const STATUS_COLORS = { PENDING: "yellow", CONFIRMED: "blue", FULFILLED: "green", CANCELLED: "red" };
const STATUS_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["FULFILLED", "CANCELLED"],
  FULFILLED: [],
  CANCELLED: [],
};

const EMPTY_FORM = { customer_name: "", customer_phone: "", product: "", quantity: "", order_date: "", notes: "" };

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [filterStatus, setFilterStatus] = useState("ALL");

  const modal = useDisclosure();
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const [oRes, pRes] = await Promise.all([ordersApi.list(), productsApi.list()]);
      setOrders(oRes.data);
      setProducts(pRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  async function createOrder() {
    setSaving(true);
    try {
      await ordersApi.create(form);
      toast({ title: "Order created", status: "success", duration: 2000 });
      modal.onClose(); setForm(EMPTY_FORM); load();
    } catch (err) {
      toast({ title: "Failed to create order", status: "error", duration: 3000 });
    } finally { setSaving(false); }
  }

  async function changeStatus(orderId, newStatus) {
    try {
      await ordersApi.updateStatus(orderId, newStatus);
      toast({ title: `Status → ${newStatus}`, status: "success", duration: 1500 });
      load();
    } catch {
      toast({ title: "Failed to update status", status: "error", duration: 3000 });
    }
  }

  const visible = filterStatus === "ALL" ? orders : orders.filter(o => o.status === filterStatus);
  const counts = orders.reduce((acc, o) => { acc[o.status] = (acc[o.status] || 0) + 1; return acc; }, {});

  if (loading) return <Flex justify="center" align="center" minH="200px"><Spinner size="xl" color="spice.500" /></Flex>;

  return (
    <VStack align="stretch" spacing={6}>
      {/* Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg">Orders</Heading>
          <Text color="gray.500">{orders.length} total orders</Text>
        </Box>
        <HStack>
          <Select size="sm" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} w="160px">
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending ({counts.PENDING || 0})</option>
            <option value="CONFIRMED">Confirmed ({counts.CONFIRMED || 0})</option>
            <option value="FULFILLED">Fulfilled ({counts.FULFILLED || 0})</option>
            <option value="CANCELLED">Cancelled ({counts.CANCELLED || 0})</option>
          </Select>
          <Button colorScheme="spice" leftIcon={<FiPlus />} onClick={() => { setForm({ ...EMPTY_FORM, order_date: new Date().toISOString().slice(0, 10) }); modal.onOpen(); }}>
            New Order
          </Button>
        </HStack>
      </Flex>

      {/* Summary badges */}
      <HStack spacing={3} flexWrap="wrap">
        {Object.entries(STATUS_COLORS).map(([s, color]) => (
          <Badge key={s} colorScheme={color} px={3} py={1} borderRadius="md" cursor="pointer"
            onClick={() => setFilterStatus(filterStatus === s ? "ALL" : s)}>
            {s}: {counts[s] || 0}
          </Badge>
        ))}
      </HStack>

      {/* Table */}
      <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm">
        <TableContainer>
          <Table variant="simple" size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>#</Th>
                <Th>Customer</Th>
                <Th>Product</Th>
                <Th isNumeric>Qty</Th>
                <Th>Date</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {visible.slice(0, 100).map((o) => (
                <Tr key={o.id} _hover={{ bg: "gray.50" }}>
                  <Td fontFamily="mono" color="gray.400">#{o.id}</Td>
                  <Td>
                    <Text fontWeight="medium">{o.customer_name}</Text>
                    {o.customer_phone && <Text fontSize="xs" color="gray.400">{o.customer_phone}</Text>}
                  </Td>
                  <Td>{o.product_name}</Td>
                  <Td isNumeric>{Number(o.quantity).toFixed(0)}</Td>
                  <Td color="gray.500">{o.order_date}</Td>
                  <Td><Badge colorScheme={STATUS_COLORS[o.status]}>{o.status}</Badge></Td>
                  <Td>
                    {STATUS_TRANSITIONS[o.status].length > 0 && (
                      <Menu>
                        <MenuButton as={Button} size="xs" variant="outline" rightIcon={<FiChevronDown />}>
                          Move to
                        </MenuButton>
                        <MenuList>
                          {STATUS_TRANSITIONS[o.status].map(s => (
                            <MenuItem key={s} onClick={() => changeStatus(o.id, s)}>
                              <Badge colorScheme={STATUS_COLORS[s]} mr={2}>{s}</Badge>
                            </MenuItem>
                          ))}
                        </MenuList>
                      </Menu>
                    )}
                  </Td>
                </Tr>
              ))}
              {visible.length === 0 && (
                <Tr><Td colSpan={7} textAlign="center" py={8} color="gray.400">No orders match the filter.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </TableContainer>
        {visible.length > 100 && (
          <Text textAlign="center" py={2} color="gray.400" fontSize="sm">
            Showing first 100 of {visible.length} orders.
          </Text>
        )}
      </Box>

      {/* New Order Modal */}
      <Modal isOpen={modal.isOpen} onClose={modal.onClose} size="md">
        <ModalOverlay /><ModalContent>
          <ModalHeader>New Order</ModalHeader><ModalCloseButton />
          <ModalBody><VStack spacing={4}>
            <FormControl isRequired><FormLabel>Customer Name</FormLabel><Input value={form.customer_name} onChange={e => setForm(f => ({ ...f, customer_name: e.target.value }))} /></FormControl>
            <FormControl><FormLabel>Customer Phone</FormLabel><Input value={form.customer_phone} onChange={e => setForm(f => ({ ...f, customer_phone: e.target.value }))} /></FormControl>
            <FormControl isRequired><FormLabel>Product</FormLabel>
              <Select value={form.product} onChange={e => setForm(f => ({ ...f, product: e.target.value }))} placeholder="Select product">
                {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </FormControl>
            <FormControl isRequired><FormLabel>Quantity</FormLabel>
              <NumberInput value={form.quantity} onChange={v => setForm(f => ({ ...f, quantity: v }))} min={1}><NumberInputField /></NumberInput>
            </FormControl>
            <FormControl isRequired><FormLabel>Order Date</FormLabel><Input type="date" value={form.order_date} onChange={e => setForm(f => ({ ...f, order_date: e.target.value }))} /></FormControl>
            <FormControl><FormLabel>Notes</FormLabel><Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></FormControl>
          </VStack></ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={modal.onClose}>Cancel</Button>
            <Button colorScheme="spice" isLoading={saving} onClick={createOrder} isDisabled={!form.customer_name || !form.product || !form.quantity || !form.order_date}>Create Order</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
