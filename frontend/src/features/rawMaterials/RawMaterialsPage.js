import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Badge, IconButton, HStack, VStack, Text, Alert, AlertIcon, AlertDescription,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, FormControl, FormLabel, Input, Select, Textarea,
  NumberInput, NumberInputField, useDisclosure, useToast, Spinner,
  Flex, Tooltip,
} from "@chakra-ui/react";
import { FiPlus, FiEdit2, FiArrowUp, FiArrowDown, FiList, FiCamera } from "react-icons/fi";
import { rawMaterialsApi } from "../../api/rawMaterials";
import BarcodeScanner from "../../components/BarcodeScanner";

const UNITS = ["kg", "g", "L", "ml", "units", "bags"];

const EMPTY_FORM = { name: "", unit: "kg", description: "", reorder_level: "" };
const EMPTY_MOVEMENT = { movement_type: "IN", quantity: "", date: "", reason: "" };

function StockBadge({ material }) {
  if (material.current_stock <= 0) {
    return <Badge colorScheme="red">Out of Stock</Badge>;
  }
  if (material.is_low_stock) {
    return <Badge colorScheme="orange">Low Stock</Badge>;
  }
  return <Badge colorScheme="green">OK</Badge>;
}

export default function RawMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [movementTarget, setMovementTarget] = useState(null);
  const [movement, setMovement] = useState(EMPTY_MOVEMENT);
  const [movementHistory, setMovementHistory] = useState([]);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);

  const matModal  = useDisclosure();
  const moveModal = useDisclosure();
  const histModal = useDisclosure();
  const toast     = useToast();

  const load = useCallback(async () => {
    try {
      const { data } = await rawMaterialsApi.list();
      setMaterials(data);
    } catch {
      toast({ title: "Failed to load materials", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const lowStockItems = materials.filter((m) => m.is_low_stock);

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    matModal.onOpen();
  }

  function openEdit(mat) {
    setEditing(mat);
    setForm({
      name: mat.name,
      unit: mat.unit,
      description: mat.description,
      reorder_level: mat.reorder_level,
    });
    matModal.onOpen();
  }

  async function saveMaterial() {
    setSaving(true);
    try {
      if (editing) {
        await rawMaterialsApi.update(editing.id, form);
        toast({ title: "Material updated", status: "success", duration: 2000 });
      } else {
        await rawMaterialsApi.create(form);
        toast({ title: "Material added", status: "success", duration: 2000 });
      }
      matModal.onClose();
      load();
    } catch (err) {
      const msg = err?.response?.data?.name?.[0] || "Save failed";
      toast({ title: msg, status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  function openMovement(mat) {
    setMovementTarget(mat);
    setMovement({ ...EMPTY_MOVEMENT, date: new Date().toISOString().slice(0, 10) });
    moveModal.onOpen();
  }

  async function saveMovement() {
    setSaving(true);
    try {
      await rawMaterialsApi.addMovement(movementTarget.id, movement);
      toast({
        title: `Stock ${movement.movement_type === "IN" ? "added" : "deducted"}`,
        status: "success",
        duration: 2000,
      });
      moveModal.onClose();
      load();
    } catch (err) {
      const msg =
        err?.response?.data?.non_field_errors?.[0] ||
        err?.response?.data?.quantity?.[0] ||
        "Movement failed";
      toast({ title: msg, status: "error", duration: 4000 });
    } finally {
      setSaving(false);
    }
  }

  function handleBarcodeScan(code) {
    // Match scanned barcode against material name (case-insensitive) or exact match
    const matched = materials.find(
      m => m.name.toLowerCase().includes(code.toLowerCase()) || m.id.toString() === code
    );
    if (matched) {
      toast({ title: `Scanned: ${matched.name}`, status: "info", duration: 2000 });
      openMovement(matched);
      setMovement(m => ({ ...m, movement_type: "IN" }));
    } else {
      toast({
        title: `Barcode "${code}" not matched`,
        description: "No material found for this code.",
        status: "warning", duration: 3000,
      });
    }
  }

  async function openHistory(mat) {
    setHistoryTarget(mat);
    histModal.onOpen();
    setLoadingHistory(true);
    try {
      const { data } = await rawMaterialsApi.movements(mat.id);
      setMovementHistory(data);
    } catch {
      toast({ title: "Failed to load history", status: "error", duration: 3000 });
    } finally {
      setLoadingHistory(false);
    }
  }

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="200px">
        <Spinner size="xl" color="spice.500" />
      </Flex>
    );
  }

  return (
    <VStack align="stretch" spacing={6}>
      {/* Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg">Raw Materials</Heading>
          <Text color="gray.500">{materials.length} materials tracked</Text>
        </Box>
        <HStack>
          <Tooltip label="Scan barcode to record stock-in">
            <Button leftIcon={<FiCamera />} colorScheme="blue" variant="outline"
              size="sm" onClick={() => setScannerOpen(true)}>
              Scan Barcode
            </Button>
          </Tooltip>
          <Button leftIcon={<FiPlus />} colorScheme="spice" onClick={openAdd}>
            Add Material
          </Button>
        </HStack>
      </Flex>

      {/* Low-stock alert */}
      {lowStockItems.length > 0 && (
        <Alert status="warning" borderRadius="lg">
          <AlertIcon />
          <AlertDescription>
            <strong>{lowStockItems.length} material(s) below reorder level:</strong>{" "}
            {lowStockItems.map((m) => m.name).join(", ")}
          </AlertDescription>
        </Alert>
      )}

      {/* Table */}
      <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm">
        <TableContainer>
          <Table variant="simple" size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>Name</Th>
                <Th>Unit</Th>
                <Th isNumeric>Stock</Th>
                <Th isNumeric>Reorder at</Th>
                <Th>Status</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {materials.map((mat) => (
                <Tr key={mat.id} _hover={{ bg: "gray.50" }}>
                  <Td fontWeight="medium">{mat.name}</Td>
                  <Td>{mat.unit}</Td>
                  <Td isNumeric>{Number(mat.current_stock).toFixed(2)}</Td>
                  <Td isNumeric>{Number(mat.reorder_level).toFixed(2)}</Td>
                  <Td><StockBadge material={mat} /></Td>
                  <Td>
                    <HStack spacing={1}>
                      <Tooltip label="Stock In">
                        <IconButton
                          icon={<FiArrowUp />}
                          size="xs"
                          colorScheme="green"
                          variant="ghost"
                          onClick={() => { openMovement(mat); setMovement((m) => ({ ...m, movement_type: "IN" })); }}
                        />
                      </Tooltip>
                      <Tooltip label="Stock Out">
                        <IconButton
                          icon={<FiArrowDown />}
                          size="xs"
                          colorScheme="red"
                          variant="ghost"
                          onClick={() => { openMovement(mat); setMovement((m) => ({ ...m, movement_type: "OUT" })); }}
                        />
                      </Tooltip>
                      <Tooltip label="Movement History">
                        <IconButton
                          icon={<FiList />}
                          size="xs"
                          variant="ghost"
                          onClick={() => openHistory(mat)}
                        />
                      </Tooltip>
                      <Tooltip label="Edit">
                        <IconButton
                          icon={<FiEdit2 />}
                          size="xs"
                          variant="ghost"
                          onClick={() => openEdit(mat)}
                        />
                      </Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}
              {materials.length === 0 && (
                <Tr>
                  <Td colSpan={6} textAlign="center" py={8} color="gray.400">
                    No raw materials yet. Click "Add Material" to get started.
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>

      {/* Add / Edit Material Modal */}
      <Modal isOpen={matModal.isOpen} onClose={matModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{editing ? "Edit Material" : "Add Raw Material"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Name</FormLabel>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Chilli Powder"
                />
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Unit</FormLabel>
                <Select
                  value={form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                >
                  {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </FormControl>
              <FormControl>
                <FormLabel>Reorder Level</FormLabel>
                <NumberInput
                  value={form.reorder_level}
                  onChange={(val) => setForm((f) => ({ ...f, reorder_level: val }))}
                  min={0}
                >
                  <NumberInputField placeholder="0" />
                </NumberInput>
              </FormControl>
              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={2}
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={matModal.onClose}>Cancel</Button>
            <Button colorScheme="spice" isLoading={saving} onClick={saveMaterial}>
              {editing ? "Save Changes" : "Add Material"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Record Movement Modal */}
      <Modal isOpen={moveModal.isOpen} onClose={moveModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Record Stock Movement — {movementTarget?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Type</FormLabel>
                <Select
                  value={movement.movement_type}
                  onChange={(e) => setMovement((m) => ({ ...m, movement_type: e.target.value }))}
                >
                  <option value="IN">Stock In (Received)</option>
                  <option value="OUT">Stock Out (Used / Disposed)</option>
                </Select>
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Quantity ({movementTarget?.unit})</FormLabel>
                <NumberInput
                  value={movement.quantity}
                  onChange={(val) => setMovement((m) => ({ ...m, quantity: val }))}
                  min={0.001}
                >
                  <NumberInputField placeholder="0" />
                </NumberInput>
                {movementTarget && (
                  <Text fontSize="xs" color="gray.500" mt={1}>
                    Current stock: {Number(movementTarget.current_stock).toFixed(2)} {movementTarget.unit}
                  </Text>
                )}
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Date</FormLabel>
                <Input
                  type="date"
                  value={movement.date}
                  onChange={(e) => setMovement((m) => ({ ...m, date: e.target.value }))}
                />
              </FormControl>
              <FormControl>
                <FormLabel>Reason / Notes</FormLabel>
                <Input
                  value={movement.reason}
                  onChange={(e) => setMovement((m) => ({ ...m, reason: e.target.value }))}
                  placeholder="e.g. Supplier delivery, Production use…"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={moveModal.onClose}>Cancel</Button>
            <Button colorScheme="spice" isLoading={saving} onClick={saveMovement}>
              Record Movement
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Movement History Modal */}
      <Modal isOpen={histModal.isOpen} onClose={histModal.onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Movement History — {historyTarget?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            {loadingHistory ? (
              <Flex justify="center" py={6}><Spinner color="spice.500" /></Flex>
            ) : movementHistory.length === 0 ? (
              <Text color="gray.400" textAlign="center" py={4}>No movements recorded yet.</Text>
            ) : (
              <TableContainer>
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th>Date</Th>
                      <Th>Type</Th>
                      <Th isNumeric>Qty</Th>
                      <Th>Reason</Th>
                      <Th>By</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {movementHistory.map((mv) => (
                      <Tr key={mv.id}>
                        <Td>{mv.date}</Td>
                        <Td>
                          <Badge colorScheme={mv.movement_type === "IN" ? "green" : "red"}>
                            {mv.movement_type}
                          </Badge>
                        </Td>
                        <Td isNumeric>{Number(mv.quantity).toFixed(2)}</Td>
                        <Td maxW="200px" isTruncated>{mv.reason || "—"}</Td>
                        <Td>{mv.recorded_by_name || "—"}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            )}
          </ModalBody>
          <ModalFooter>
            <Button onClick={histModal.onClose}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
      {/* Barcode Scanner */}
      <BarcodeScanner
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleBarcodeScan}
        title="Scan Raw Material Barcode"
      />
    </VStack>
  );
}
