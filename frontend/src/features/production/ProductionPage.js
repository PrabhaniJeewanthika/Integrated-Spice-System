import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  IconButton, HStack, VStack, Text, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton, FormControl,
  FormLabel, Select, Textarea, NumberInput, NumberInputField,
  useDisclosure, useToast, Spinner, Flex, Badge, Alert, AlertIcon,
  AlertDescription,
} from "@chakra-ui/react";
import { FiPlus, FiChevronsRight, FiX, FiCheck } from "react-icons/fi";
import { productionApi } from "../../api/production";
import { productsApi } from "../../api/products";

const STAGE_COLORS = {
  MIXING: "blue",
  PACKAGING: "purple",
  QUALITY_CHECK: "orange",
  COMPLETED: "green",
  CANCELLED: "red",
};

const STAGE_LABELS = {
  MIXING: "Mixing",
  PACKAGING: "Packaging",
  QUALITY_CHECK: "Quality Check",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function StageBadge({ stage }) {
  return (
    <Badge colorScheme={STAGE_COLORS[stage] || "gray"}>
      {STAGE_LABELS[stage] || stage}
    </Badge>
  );
}

const EMPTY_FORM = { product: "", planned_qty: "", notes: "" };

export default function ProductionPage() {
  const [batches, setBatches] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [completingBatch, setCompletingBatch] = useState(null);
  const [actualQty, setActualQty] = useState("");

  const batchModal = useDisclosure();
  const completeModal = useDisclosure();
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const [bRes, pRes] = await Promise.all([
        productionApi.list(),
        productsApi.list(),
      ]);
      setBatches(bRes.data);
      setProducts(pRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  async function createBatch() {
    setSaving(true);
    try {
      await productionApi.create(form);
      toast({ title: "Production batch created", status: "success", duration: 2000 });
      batchModal.onClose();
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      const msg = err?.response?.data?.planned_qty?.[0] || "Failed to create batch";
      toast({ title: msg, status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  async function advance(batch) {
    // If advancing to COMPLETED, ask for actual_qty first
    if (batch.next_stage === "COMPLETED") {
      setCompletingBatch(batch);
      setActualQty(String(batch.planned_qty));
      completeModal.onOpen();
      return;
    }
    setSaving(true);
    try {
      await productionApi.advanceStage(batch.id, {});
      toast({ title: "Stage advanced", status: "success", duration: 2000 });
      load();
    } catch (err) {
      const msg = err?.response?.data?.detail || "Failed to advance stage";
      toast({ title: msg, status: "error", duration: 4000 });
    } finally {
      setSaving(false);
    }
  }

  async function completeBatch() {
    setSaving(true);
    try {
      await productionApi.advanceStage(completingBatch.id, { actual_qty: actualQty });
      toast({ title: "Batch completed! Raw materials deducted.", status: "success", duration: 3000 });
      completeModal.onClose();
      load();
    } catch (err) {
      const msg = err?.response?.data?.detail || "Completion failed";
      toast({ title: msg, status: "error", duration: 5000 });
    } finally {
      setSaving(false);
    }
  }

  async function cancelBatch(batch) {
    if (!window.confirm(`Cancel Batch #${batch.id}?`)) return;
    try {
      await productionApi.cancel(batch.id);
      toast({ title: "Batch cancelled", status: "info", duration: 2000 });
      load();
    } catch {
      toast({ title: "Failed to cancel batch", status: "error", duration: 3000 });
    }
  }

  const activeBatches = batches.filter((b) => b.stage !== "COMPLETED" && b.stage !== "CANCELLED");
  const doneBatches = batches.filter((b) => b.stage === "COMPLETED" || b.stage === "CANCELLED");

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
          <Heading size="lg">Production</Heading>
          <Text color="gray.500">
            {activeBatches.length} active batch{activeBatches.length !== 1 ? "es" : ""}
          </Text>
        </Box>
        <Button leftIcon={<FiPlus />} colorScheme="spice" onClick={batchModal.onOpen}>
          Start Batch
        </Button>
      </Flex>

      {activeBatches.length > 0 && (
        <Alert status="info" borderRadius="lg">
          <AlertIcon />
          <AlertDescription>
            Raw materials are automatically deducted from stock when a batch is completed.
          </AlertDescription>
        </Alert>
      )}

      {/* Active Batches */}
      {activeBatches.length > 0 && (
        <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm">
          <Box px={5} py={3} borderBottomWidth="1px" borderColor="gray.100">
            <Text fontWeight="semibold">Active Batches</Text>
          </Box>
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg="gray.50">
                <Tr>
                  <Th>Batch #</Th>
                  <Th>Product</Th>
                  <Th isNumeric>Planned Qty</Th>
                  <Th>Stage</Th>
                  <Th>Started</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {activeBatches.map((batch) => (
                  <Tr key={batch.id} _hover={{ bg: "gray.50" }}>
                    <Td fontFamily="mono" color="gray.500">#{batch.id}</Td>
                    <Td fontWeight="medium">{batch.product_name}</Td>
                    <Td isNumeric>{Number(batch.planned_qty).toFixed(0)}</Td>
                    <Td><StageBadge stage={batch.stage} /></Td>
                    <Td color="gray.500" fontSize="xs">
                      {new Date(batch.started_at).toLocaleDateString()}
                    </Td>
                    <Td>
                      <HStack spacing={1}>
                        {batch.next_stage && (
                          <Button
                            size="xs"
                            colorScheme={batch.next_stage === "COMPLETED" ? "green" : "blue"}
                            leftIcon={batch.next_stage === "COMPLETED" ? <FiCheck /> : <FiChevronsRight />}
                            onClick={() => advance(batch)}
                            isLoading={saving}
                          >
                            {batch.next_stage === "COMPLETED"
                              ? "Complete"
                              : `→ ${STAGE_LABELS[batch.next_stage]}`}
                          </Button>
                        )}
                        <IconButton
                          icon={<FiX />}
                          size="xs"
                          colorScheme="red"
                          variant="ghost"
                          title="Cancel batch"
                          onClick={() => cancelBatch(batch)}
                        />
                      </HStack>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {/* Completed / Cancelled */}
      {doneBatches.length > 0 && (
        <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm">
          <Box px={5} py={3} borderBottomWidth="1px" borderColor="gray.100">
            <Text fontWeight="semibold" color="gray.600">History</Text>
          </Box>
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg="gray.50">
                <Tr>
                  <Th>Batch #</Th>
                  <Th>Product</Th>
                  <Th isNumeric>Planned</Th>
                  <Th isNumeric>Actual</Th>
                  <Th>Status</Th>
                  <Th>Completed</Th>
                </Tr>
              </Thead>
              <Tbody>
                {doneBatches.map((batch) => (
                  <Tr key={batch.id} opacity={batch.stage === "CANCELLED" ? 0.6 : 1}>
                    <Td fontFamily="mono" color="gray.500">#{batch.id}</Td>
                    <Td>{batch.product_name}</Td>
                    <Td isNumeric>{Number(batch.planned_qty).toFixed(0)}</Td>
                    <Td isNumeric>
                      {batch.actual_qty != null ? Number(batch.actual_qty).toFixed(0) : "—"}
                    </Td>
                    <Td><StageBadge stage={batch.stage} /></Td>
                    <Td color="gray.500" fontSize="xs">
                      {batch.completed_at
                        ? new Date(batch.completed_at).toLocaleDateString()
                        : "—"}
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {batches.length === 0 && (
        <Box
          bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl"
          boxShadow="sm" py={16} textAlign="center"
        >
          <Text color="gray.400">No production batches yet. Click "Start Batch" to begin.</Text>
        </Box>
      )}

      {/* Create Batch Modal */}
      <Modal isOpen={batchModal.isOpen} onClose={batchModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Start Production Batch</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Product</FormLabel>
                <Select
                  value={form.product}
                  onChange={(e) => setForm((f) => ({ ...f, product: e.target.value }))}
                  placeholder="Select product"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.recipe.length} recipe item{p.recipe.length !== 1 ? "s" : ""}
                    </option>
                  ))}
                </Select>
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Planned Quantity (units)</FormLabel>
                <NumberInput
                  value={form.planned_qty}
                  onChange={(val) => setForm((f) => ({ ...f, planned_qty: val }))}
                  min={1}
                >
                  <NumberInputField placeholder="e.g. 100" />
                </NumberInput>
              </FormControl>
              <FormControl>
                <FormLabel>Notes</FormLabel>
                <Textarea
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={2}
                  placeholder="Any additional notes…"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={batchModal.onClose}>Cancel</Button>
            <Button
              colorScheme="spice"
              isLoading={saving}
              onClick={createBatch}
              isDisabled={!form.product || !form.planned_qty}
            >
              Start Batch
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Complete Batch Modal (confirm actual qty) */}
      <Modal isOpen={completeModal.isOpen} onClose={completeModal.onClose} size="sm">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Complete Batch #{completingBatch?.id}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <Text fontSize="sm" color="gray.600">
                Enter the actual quantity produced. Raw materials will be automatically
                deducted from stock based on the recipe.
              </Text>
              <FormControl>
                <FormLabel>Actual Quantity</FormLabel>
                <NumberInput
                  value={actualQty}
                  onChange={setActualQty}
                  min={0.001}
                >
                  <NumberInputField />
                </NumberInput>
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={completeModal.onClose}>Cancel</Button>
            <Button colorScheme="green" isLoading={saving} onClick={completeBatch}>
              Confirm &amp; Complete
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
