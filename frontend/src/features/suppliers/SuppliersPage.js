import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  IconButton, HStack, VStack, Text, Badge, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton, FormControl, FormLabel,
  Input, Textarea, Select, NumberInput, NumberInputField, useDisclosure,
  useToast, Spinner, Flex, Divider, Progress, Tooltip, SimpleGrid,
} from "@chakra-ui/react";
import { FiPlus, FiEdit2, FiDollarSign, FiStar, FiMessageSquare, FiTrash2 } from "react-icons/fi";
import { suppliersApi } from "../../api/suppliers";
import { rawMaterialsApi } from "../../api/rawMaterials";

const AVAIL_OPTIONS = [
  { value: "IN_STOCK", label: "In Stock" },
  { value: "LIMITED", label: "Limited" },
  { value: "OUT_OF_STOCK", label: "Out of Stock" },
];

const AVAIL_COLORS = { IN_STOCK: "green", LIMITED: "orange", OUT_OF_STOCK: "red" };

function ReliabilityBar({ score }) {
  const val = Number(score);
  const color = val >= 8 ? "green" : val >= 6 ? "orange" : "red";
  return (
    <HStack spacing={2} minW="120px">
      <Progress value={val * 10} colorScheme={color} size="sm" flex={1} borderRadius="full" />
      <Text fontSize="xs" fontWeight="bold" color={`${color}.600`}>{val}/10</Text>
    </HStack>
  );
}

const EMPTY_FORM = { name: "", phone: "", email: "", address: "", reliability_score: "8.0", notes: "" };
const EMPTY_PRICE = { material: "", unit_price: "", availability: "IN_STOCK", lead_time_days: "3" };

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [priceTarget, setPriceTarget] = useState(null);
  const [prices, setPrices] = useState([]);
  const [newPrice, setNewPrice] = useState(EMPTY_PRICE);
  const [smsLogs, setSmsLogs] = useState([]);

  const supModal = useDisclosure();
  const priceModal = useDisclosure();
  const smsModal = useDisclosure();
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const [sRes, mRes] = await Promise.all([suppliersApi.list(), rawMaterialsApi.list()]);
      setSuppliers(sRes.data);
      setMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  function openAdd() { setEditing(null); setForm(EMPTY_FORM); supModal.onOpen(); }
  function openEdit(s) { setEditing(s); setForm({ name: s.name, phone: s.phone, email: s.email, address: s.address, reliability_score: String(s.reliability_score), notes: s.notes }); supModal.onOpen(); }

  async function saveSupplier() {
    setSaving(true);
    try {
      editing ? await suppliersApi.update(editing.id, form) : await suppliersApi.create(form);
      toast({ title: editing ? "Updated" : "Created", status: "success", duration: 2000 });
      supModal.onClose(); load();
    } catch (err) {
      toast({ title: err?.response?.data?.name?.[0] || "Save failed", status: "error", duration: 3000 });
    } finally { setSaving(false); }
  }

  async function openPrices(sup) {
    setPriceTarget(sup); setNewPrice(EMPTY_PRICE);
    priceModal.onOpen();
    const { data } = await suppliersApi.getPrices(sup.id);
    setPrices(data);
  }

  async function addPrice() {
    setSaving(true);
    try {
      await suppliersApi.addPrice(priceTarget.id, newPrice);
      const { data } = await suppliersApi.getPrices(priceTarget.id);
      setPrices(data); setNewPrice(EMPTY_PRICE);
      toast({ title: "Price added", status: "success", duration: 2000 });
    } catch (err) {
      toast({ title: err?.response?.data?.non_field_errors?.[0] || "Failed", status: "error", duration: 3000 });
    } finally { setSaving(false); }
  }

  async function deletePrice(priceId) {
    await suppliersApi.deletePrice(priceTarget.id, priceId);
    const { data } = await suppliersApi.getPrices(priceTarget.id);
    setPrices(data);
  }

  async function openSmsLogs() {
    const { data } = await suppliersApi.smsLogs();
    setSmsLogs(data); smsModal.onOpen();
  }

  if (loading) return <Flex justify="center" align="center" minH="200px"><Spinner size="xl" color="spice.500" /></Flex>;

  return (
    <VStack align="stretch" spacing={6}>
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg">Suppliers</Heading>
          <Text color="gray.500">{suppliers.filter(s => s.is_active).length} active suppliers</Text>
        </Box>
        <HStack>
          <Button variant="outline" colorScheme="spice" leftIcon={<FiMessageSquare />} onClick={openSmsLogs}>SMS History</Button>
          <Button colorScheme="spice" leftIcon={<FiPlus />} onClick={openAdd}>Add Supplier</Button>
        </HStack>
      </Flex>

      <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm">
        <TableContainer>
          <Table variant="simple" size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>Name</Th>
                <Th>Phone</Th>
                <Th>Materials</Th>
                <Th>Reliability</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {suppliers.map((s) => (
                <Tr key={s.id} _hover={{ bg: "gray.50" }} opacity={s.is_active ? 1 : 0.5}>
                  <Td fontWeight="medium">{s.name}</Td>
                  <Td color="gray.600">{s.phone}</Td>
                  <Td><Badge colorScheme="blue">{s.material_count} materials</Badge></Td>
                  <Td><ReliabilityBar score={s.reliability_score} /></Td>
                  <Td><Badge colorScheme={s.is_active ? "green" : "gray"}>{s.is_active ? "Active" : "Inactive"}</Badge></Td>
                  <Td>
                    <HStack spacing={1}>
                      <Tooltip label="Manage Prices"><IconButton icon={<FiDollarSign />} size="xs" colorScheme="blue" variant="ghost" onClick={() => openPrices(s)} /></Tooltip>
                      <Tooltip label="Edit"><IconButton icon={<FiEdit2 />} size="xs" variant="ghost" onClick={() => openEdit(s)} /></Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}
              {suppliers.length === 0 && (
                <Tr><Td colSpan={6} textAlign="center" py={8} color="gray.400">No suppliers yet.</Td></Tr>
              )}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>

      {/* Add / Edit Supplier Modal */}
      <Modal isOpen={supModal.isOpen} onClose={supModal.onClose} size="md">
        <ModalOverlay /><ModalContent>
          <ModalHeader>{editing ? "Edit Supplier" : "Add Supplier"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody><VStack spacing={3}>
            <FormControl isRequired><FormLabel>Name</FormLabel><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></FormControl>
            <FormControl isRequired><FormLabel>Phone</FormLabel><Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+94711234567" /></FormControl>
            <FormControl><FormLabel>Email</FormLabel><Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} type="email" /></FormControl>
            <FormControl><FormLabel>Address</FormLabel><Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} /></FormControl>
            <FormControl>
              <FormLabel>Reliability Score (0–10)</FormLabel>
              <NumberInput value={form.reliability_score} onChange={v => setForm(f => ({ ...f, reliability_score: v }))} min={0} max={10} step={0.1}>
                <NumberInputField />
              </NumberInput>
            </FormControl>
            <FormControl><FormLabel>Notes</FormLabel><Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} /></FormControl>
          </VStack></ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={supModal.onClose}>Cancel</Button>
            <Button colorScheme="spice" isLoading={saving} onClick={saveSupplier}>{editing ? "Save" : "Create"}</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Material Prices Modal */}
      <Modal isOpen={priceModal.isOpen} onClose={priceModal.onClose} size="xl">
        <ModalOverlay /><ModalContent>
          <ModalHeader>Material Prices — {priceTarget?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody><VStack align="stretch" spacing={4}>
            {prices.length === 0 ? (
              <Text color="gray.400" textAlign="center" py={2}>No prices set yet.</Text>
            ) : (
              <Table size="sm" variant="simple">
                <Thead><Tr><Th>Material</Th><Th isNumeric>Price/unit</Th><Th>Availability</Th><Th>Lead (days)</Th><Th></Th></Tr></Thead>
                <Tbody>
                  {prices.map(p => (
                    <Tr key={p.id}>
                      <Td>{p.material_name} <Text as="span" color="gray.400" fontSize="xs">/{p.material_unit}</Text></Td>
                      <Td isNumeric>LKR {Number(p.unit_price).toLocaleString()}</Td>
                      <Td><Badge colorScheme={AVAIL_COLORS[p.availability]}>{p.availability.replace("_", " ")}</Badge></Td>
                      <Td>{p.lead_time_days}d</Td>
                      <Td><IconButton icon={<FiTrash2 />} size="xs" colorScheme="red" variant="ghost" onClick={() => deletePrice(p.id)} /></Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
            <Divider />
            <Text fontWeight="semibold" fontSize="sm">Add Price</Text>
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
              <FormControl><FormLabel fontSize="xs">Material</FormLabel>
                <Select size="sm" value={newPrice.material} onChange={e => setNewPrice(p => ({ ...p, material: e.target.value }))} placeholder="Select">
                  {materials.map(m => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                </Select>
              </FormControl>
              <FormControl><FormLabel fontSize="xs">Price / unit (LKR)</FormLabel>
                <NumberInput size="sm" value={newPrice.unit_price} onChange={v => setNewPrice(p => ({ ...p, unit_price: v }))} min={0}><NumberInputField placeholder="0" /></NumberInput>
              </FormControl>
              <FormControl><FormLabel fontSize="xs">Availability</FormLabel>
                <Select size="sm" value={newPrice.availability} onChange={e => setNewPrice(p => ({ ...p, availability: e.target.value }))}>
                  {AVAIL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Select>
              </FormControl>
              <FormControl><FormLabel fontSize="xs">Lead Time (days)</FormLabel>
                <NumberInput size="sm" value={newPrice.lead_time_days} onChange={v => setNewPrice(p => ({ ...p, lead_time_days: v }))} min={1}><NumberInputField /></NumberInput>
              </FormControl>
            </SimpleGrid>
            <Button size="sm" colorScheme="spice" leftIcon={<FiPlus />} isLoading={saving} onClick={addPrice} isDisabled={!newPrice.material || !newPrice.unit_price}>Add Price</Button>
          </VStack></ModalBody>
          <ModalFooter><Button onClick={priceModal.onClose}>Done</Button></ModalFooter>
        </ModalContent>
      </Modal>

      {/* SMS History Modal */}
      <Modal isOpen={smsModal.isOpen} onClose={smsModal.onClose} size="xl">
        <ModalOverlay /><ModalContent>
          <ModalHeader>SMS Notification History</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {smsLogs.length === 0 ? (
              <Text color="gray.400" textAlign="center" py={4}>No SMS notifications sent yet.</Text>
            ) : (
              <VStack align="stretch" spacing={3} maxH="400px" overflowY="auto">
                {smsLogs.map(log => (
                  <Box key={log.id} p={3} borderWidth="1px" borderColor="gray.200" borderRadius="lg">
                    <HStack justify="space-between" mb={1}>
                      <Text fontWeight="medium" fontSize="sm">{log.supplier_name} — {log.phone}</Text>
                      <Badge colorScheme={log.status === "SENT" ? "green" : "red"}>{log.status}</Badge>
                    </HStack>
                    {log.material_name && <Text fontSize="xs" color="spice.500" mb={1}>Material: {log.material_name}</Text>}
                    <Text fontSize="xs" color="gray.600" whiteSpace="pre-wrap">{log.message}</Text>
                    <Text fontSize="xs" color="gray.400" mt={1}>{new Date(log.sent_at).toLocaleString()}</Text>
                  </Box>
                ))}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter><Button onClick={smsModal.onClose}>Close</Button></ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
