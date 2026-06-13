import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  VStack, HStack, Text, Badge, Spinner, Flex, Divider, Progress,
  Select, FormControl, FormLabel, NumberInput, NumberInputField,
  Alert, AlertIcon, AlertDescription, useToast, IconButton,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton, useDisclosure, Textarea,
  Stat, StatLabel, StatNumber, StatHelpText, SimpleGrid, Tooltip,
} from "@chakra-ui/react";
import { FiPlay, FiSend, FiMessageSquare, FiInfo } from "react-icons/fi";
import { predictionsApi } from "../../api/predictions";
import { productsApi } from "../../api/products";
import { suppliersApi } from "../../api/suppliers";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

function ConfidenceBar({ value }) {
  const color = value >= 70 ? "green" : value >= 40 ? "orange" : "red";
  return (
    <HStack spacing={2}>
      <Progress value={value} colorScheme={color} size="sm" flex={1} borderRadius="full" />
      <Text fontSize="xs" fontWeight="bold" color={`${color}.600`}>{value}%</Text>
    </HStack>
  );
}

function ScoreBar({ value, max = 35 }) {
  return (
    <HStack spacing={1} minW="80px">
      <Progress value={(value / max) * 100} colorScheme="spice" size="xs" flex={1} borderRadius="full" />
      <Text fontSize="xs">{value}</Text>
    </HStack>
  );
}

function SupplyRow({ item, onSendSms }) {
  const isSufficient = Number(item.shortfall) <= 0;
  const topSupplier = item.ranked_suppliers?.[0];

  return (
    <Box
      p={4}
      borderWidth="1px"
      borderColor={isSufficient ? "green.200" : "red.200"}
      borderRadius="lg"
      bg={isSufficient ? "green.50" : "red.50"}
    >
      <Flex justify="space-between" align="flex-start" wrap="wrap" gap={2}>
        <Box>
          <HStack>
            <Text fontWeight="semibold">{item.material_name}</Text>
            <Badge colorScheme={isSufficient ? "green" : "red"}>
              {isSufficient ? "Sufficient" : "Shortfall"}
            </Badge>
          </HStack>
          <HStack spacing={4} mt={1} fontSize="sm" color="gray.600">
            <Text>Need: <strong>{Number(item.required_qty).toFixed(2)} {item.material_unit}</strong></Text>
            <Text>Have: <strong>{Number(item.current_stock).toFixed(2)} {item.material_unit}</strong></Text>
            {!isSufficient && (
              <Text color="red.600">Gap: <strong>{Number(item.shortfall).toFixed(2)} {item.material_unit}</strong></Text>
            )}
          </HStack>
        </Box>

        {/* Ranking + SMS (only for shortfalls) */}
        {!isSufficient && topSupplier && (
          <Box minW="240px">
            <Text fontSize="xs" color="gray.500" mb={1}>Top-ranked supplier:</Text>
            <Flex justify="space-between" align="center">
              <Box>
                <Text fontWeight="semibold" fontSize="sm">{topSupplier.supplier_name}</Text>
                <HStack spacing={2} fontSize="xs" color="gray.500">
                  <Text>LKR {topSupplier.unit_price.toLocaleString()}/{item.material_unit}</Text>
                  <Text>· {topSupplier.lead_time_days}d</Text>
                  <Badge colorScheme={topSupplier.availability === "IN_STOCK" ? "green" : "orange"} fontSize="xs">
                    {topSupplier.availability.replace("_", " ")}
                  </Badge>
                </HStack>
                <HStack spacing={1} mt={1}>
                  <Text fontSize="xs" color="gray.400">Score:</Text>
                  <Progress value={topSupplier.score} colorScheme="spice" size="xs" w="60px" borderRadius="full" />
                  <Text fontSize="xs" fontWeight="bold" color="spice.600">{topSupplier.score}</Text>
                </HStack>
              </Box>
              <Button
                size="xs"
                colorScheme="spice"
                leftIcon={<FiSend />}
                onClick={() => onSendSms(topSupplier, item)}
              >
                SMS
              </Button>
            </Flex>

            {/* Score breakdown */}
            {item.ranked_suppliers.length > 1 && (
              <Box mt={2} pt={2} borderTopWidth="1px" borderColor="red.100">
                <Text fontSize="xs" color="gray.400" mb={1}>All ranked suppliers:</Text>
                {item.ranked_suppliers.slice(0, 3).map((s, i) => (
                  <Flex key={s.supplier_id} justify="space-between" align="center" mb={1}>
                    <Text fontSize="xs">{i + 1}. {s.supplier_name}</Text>
                    <HStack spacing={1}>
                      <Badge colorScheme={i === 0 ? "green" : "gray"} fontSize="xs">{s.score}</Badge>
                      <IconButton icon={<FiSend />} size="xs" variant="ghost" colorScheme="spice"
                        onClick={() => onSendSms(s, item)} title="Send SMS to this supplier" />
                    </HStack>
                  </Flex>
                ))}
              </Box>
            )}
          </Box>
        )}
      </Flex>
    </Box>
  );
}

export default function PredictionsPage() {
  const today = new Date();
  const nextMonth = today.getMonth() === 11 ? 1 : today.getMonth() + 2;
  const nextYear = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();

  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loadingHist, setLoadingHist] = useState(true);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [mlStatus, setMlStatus] = useState(null);  // ML model info

  const [selProduct, setSelProduct] = useState("");
  const [selYear, setSelYear] = useState(String(nextYear));
  const [selMonth, setSelMonth] = useState(String(nextMonth));

  const smsModal = useDisclosure();
  const [smsTarget, setSmsTarget] = useState(null);
  const [smsMessage, setSmsMessage] = useState("");
  const [sendingEmail, setSendingSms] = useState(false);

  const toast = useToast();

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await predictionsApi.list();
      setHistory(data);
    } finally { setLoadingHist(false); }
  }, []);

  useEffect(() => {
    productsApi.list().then(r => {
      setProducts(r.data);
      if (r.data.length) setSelProduct(String(r.data[0].id));
    });
    loadHistory();
    predictionsApi.modelStatus().then(r => setMlStatus(r.data)).catch(() => {});
  }, [loadHistory]);

  async function runPrediction() {
    setRunning(true); setResult(null);
    try {
      const { data } = await predictionsApi.run({
        product: Number(selProduct),
        year: Number(selYear),
        month: Number(selMonth),
      });
      setResult(data);
      loadHistory();
      toast({ title: "Prediction complete", status: "success", duration: 2000 });
    } catch (err) {
      toast({ title: err?.response?.data?.detail || "Prediction failed", status: "error", duration: 4000 });
    } finally { setRunning(false); }
  }

  function openSmsPreview(supplier, item) {
    const msg =
      `Dear ${supplier.supplier_name},\n\n` +
      `Spice Paradise requires ${Number(item.shortfall).toFixed(2)} ${item.material_unit} ` +
      `of ${item.material_name} for upcoming production.\n\n` +
      `Please confirm availability and earliest delivery date.\n` +
      `Contact: orders@spiceparadise.lk | +94 11 234 5678\n\nThank you.`;
    setSmsTarget({ supplier, item });
    setSmsMessage(msg);
    smsModal.onOpen();
  }

  async function sendSms() {
    setSendingSms(true);
    try {
      await suppliersApi.sendSms(smsTarget.supplier.supplier_id, {
        material_id: smsTarget.item.material,
        required_qty: Number(smsTarget.item.shortfall).toFixed(2),
      });
      toast({ title: `SMS sent to ${smsTarget.supplier.supplier_name}`, status: "success", duration: 3000 });
      smsModal.onClose();
    } catch {
      toast({ title: "SMS failed", status: "error", duration: 3000 });
    } finally { setSendingSms(false); }
  }

  const years = [nextYear - 1, nextYear, nextYear + 1];

  return (
    <VStack align="stretch" spacing={6}>
      <Flex justify="space-between" align="flex-start" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg" color="#1E293B">Demand &amp; Supply Prediction</Heading>
          <Text color="#64748B">
            EWMA + Seasonal model · Gemini AI enhanced · Auto-rank suppliers · SMS notification
          </Text>
        </Box>
        <HStack spacing={2}>
          <Badge colorScheme="purple" variant="subtle" px={3} py={1} borderRadius="md" fontSize="xs">
            AI-Enhanced
          </Badge>
          <Badge colorScheme="green" variant="subtle" px={3} py={1} borderRadius="md" fontSize="xs">
            Gemini 1.5 Flash
          </Badge>
        </HStack>
      </Flex>

      {/* ML Model Status Banner */}
      {mlStatus && (
        <Box
          bg={mlStatus.status === "trained" ? "#002B6B" : "gray.700"}
          borderRadius="xl"
          p={4}
          color="white"
        >
          <Flex align="center" justify="space-between" wrap="wrap" gap={3}>
            <HStack spacing={4}>
              <Box>
                <Text fontSize="xs" color="whiteAlpha.700" textTransform="uppercase" letterSpacing="wide">
                  Active Prediction Model
                </Text>
                <Text fontWeight="bold" fontSize="md">{mlStatus.best_model}</Text>
              </Box>
              {mlStatus.status === "trained" && (
                <>
                  <Box borderLeftWidth="1px" borderColor="whiteAlpha.300" pl={4}>
                    <Text fontSize="xs" color="whiteAlpha.700">MAPE (error)</Text>
                    <Text fontWeight="bold" color={mlStatus.mape < 20 ? "#4CAF1A" : mlStatus.mape < 35 ? "#F39C12" : "#E74C3C"}>
                      {mlStatus.mape}%
                    </Text>
                  </Box>
                  <Box borderLeftWidth="1px" borderColor="whiteAlpha.300" pl={4}>
                    <Text fontSize="xs" color="whiteAlpha.700">Trained on</Text>
                    <Text fontWeight="bold">{mlStatus.n_products} products × {mlStatus.n_months} months</Text>
                  </Box>
                </>
              )}
            </HStack>
            <HStack spacing={2}>
              <Badge colorScheme={mlStatus.status === "trained" ? "green" : "gray"} variant="solid">
                {mlStatus.status === "trained" ? "ML Active" : "Fallback Mode"}
              </Badge>
              <Badge colorScheme="purple" variant="solid">70% ML + 30% EWMA</Badge>
            </HStack>
          </Flex>
        </Box>
      )}

      {/* Run Prediction Panel */}
      <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm" p={6}>
        <Heading size="sm" mb={4}>Run Prediction</Heading>
        <SimpleGrid columns={{ base: 1, sm: 3, md: 4 }} spacing={4} alignItems="flex-end">
          <FormControl>
            <FormLabel fontSize="sm">Product</FormLabel>
            <Select value={selProduct} onChange={e => setSelProduct(e.target.value)} size="sm">
              {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Month</FormLabel>
            <Select value={selMonth} onChange={e => setSelMonth(e.target.value)} size="sm">
              {MONTHS.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="sm">Year</FormLabel>
            <Select value={selYear} onChange={e => setSelYear(e.target.value)} size="sm">
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </Select>
          </FormControl>
          <Button
            colorScheme="spice" leftIcon={<FiPlay />} isLoading={running}
            loadingText="Running…" onClick={runPrediction} isDisabled={!selProduct} size="sm"
          >
            Run Prediction
          </Button>
        </SimpleGrid>
      </Box>

      {/* Result */}
      {running && <Flex justify="center" py={8}><Spinner size="xl" color="spice.500" /></Flex>}

      {result && !running && (
        <VStack align="stretch" spacing={4}>
          {/* Demand Summary */}
          <Box bg="white" borderWidth="1px" borderColor="spice.200" borderRadius="xl" boxShadow="sm" p={6}>
            <HStack justify="space-between" mb={4} wrap="wrap" gap={3}>
              <Heading size="sm">
                Demand Forecast — {result.product_name} for {MONTHS[result.month - 1]} {result.year}
              </Heading>
              <Badge
                colorScheme={result.model_used?.includes("AI") ? "purple" : "green"}
                px={3} py={1} fontSize="sm"
              >
                {result.model_used}
              </Badge>
            </HStack>
            <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={5}>
              <Stat>
                <StatLabel>Predicted Demand</StatLabel>
                <StatNumber color="spice.600">{Number(result.predicted_qty).toFixed(0)} units</StatNumber>
                <StatHelpText>Next month forecast</StatHelpText>
              </Stat>
              <Stat>
                <StatLabel>Model Confidence</StatLabel>
                <StatNumber>{result.confidence}%</StatNumber>
                <ConfidenceBar value={result.confidence} />
              </Stat>
              <Stat>
                <StatLabel>12-Month History</StatLabel>
                <StatNumber>{result.history_used.filter(v => v > 0).length} months</StatNumber>
                <StatHelpText>of data used</StatHelpText>
              </Stat>
            </SimpleGrid>

            {result.confidence < 40 && (
              <Alert status="warning" mt={4} borderRadius="lg">
                <AlertIcon />
                <AlertDescription>
                  Low confidence — fewer than 5 months of order history. Add more orders to improve accuracy.
                </AlertDescription>
              </Alert>
            )}
          </Box>

          {/* Supply Analysis */}
          {result.supply_items.length > 0 && (
            <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm" p={6}>
              <HStack mb={4}>
                <Heading size="sm">Supply Analysis</Heading>
                <Tooltip label="Based on predicted demand × recipe (BOM). Ranked suppliers shown for shortfalls.">
                  <Box color="gray.400"><FiInfo /></Box>
                </Tooltip>
              </HStack>
              <VStack align="stretch" spacing={3}>
                {result.supply_items.map(item => (
                  <SupplyRow key={item.id} item={item} onSendSms={openSmsPreview} />
                ))}
              </VStack>

              {result.supply_items.every(i => Number(i.shortfall) <= 0) && (
                <Alert status="success" mt={4} borderRadius="lg">
                  <AlertIcon />
                  <AlertDescription>All raw materials are sufficiently stocked for this forecast.</AlertDescription>
                </Alert>
              )}
            </Box>
          )}

          {result.supply_items.length === 0 && (
            <Alert status="info" borderRadius="lg">
              <AlertIcon />
              <AlertDescription>No recipe (BOM) defined for this product — add ingredients in the Products page first.</AlertDescription>
            </Alert>
          )}
        </VStack>
      )}

      {/* Prediction History */}
      <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm">
        <Box px={5} py={3} borderBottomWidth="1px" borderColor="gray.100">
          <Text fontWeight="semibold">Prediction History</Text>
        </Box>
        {loadingHist ? (
          <Flex justify="center" py={6}><Spinner color="spice.500" /></Flex>
        ) : (
          <TableContainer>
            <Table variant="simple" size="sm">
              <Thead bg="gray.50">
                <Tr>
                  <Th>Product</Th>
                  <Th>Month</Th>
                  <Th isNumeric>Predicted</Th>
                  <Th isNumeric>Actual</Th>
                  <Th>Error (MAPE)</Th>
                  <Th>Confidence</Th>
                  <Th>Model</Th>
                </Tr>
              </Thead>
              <Tbody>
                {history.map(p => (
                  <Tr key={p.id} _hover={{ bg: "gray.50" }}>
                    <Td fontWeight="medium">{p.product_name}</Td>
                    <Td>{p.month_label}</Td>
                    <Td isNumeric>{Number(p.predicted_qty).toFixed(0)}</Td>
                    <Td isNumeric>{p.actual_qty != null ? Number(p.actual_qty).toFixed(0) : "—"}</Td>
                    <Td>
                      {p.mape != null
                        ? <Badge colorScheme={p.mape < 10 ? "green" : p.mape < 25 ? "orange" : "red"}>{p.mape}%</Badge>
                        : <Text color="gray.400">—</Text>}
                    </Td>
                    <Td><ConfidenceBar value={p.confidence} /></Td>
                    <Td><Badge variant="outline">{p.model_used}</Badge></Td>
                  </Tr>
                ))}
                {history.length === 0 && (
                  <Tr><Td colSpan={7} textAlign="center" py={6} color="gray.400">
                    No predictions yet. Run one above.
                  </Td></Tr>
                )}
              </Tbody>
            </Table>
          </TableContainer>
        )}
      </Box>

      {/* SMS Preview Modal */}
      <Modal isOpen={smsModal.isOpen} onClose={smsModal.onClose} size="md">
        <ModalOverlay /><ModalContent>
          <ModalHeader>SMS Preview — {smsTarget?.supplier?.supplier_name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={3} align="stretch">
              <HStack>
                <Badge colorScheme="blue">To:</Badge>
                <Text fontSize="sm">{smsTarget?.supplier?.supplier_phone || "—"}</Text>
              </HStack>
              <FormControl>
                <FormLabel fontSize="sm">Message</FormLabel>
                <Textarea
                  value={smsMessage}
                  onChange={e => setSmsMessage(e.target.value)}
                  rows={8}
                  fontSize="sm"
                />
              </FormControl>
              <Alert status="info" borderRadius="lg" fontSize="sm">
                <AlertIcon />
                <AlertDescription>SMS will be logged even in demo mode (no real API cost).</AlertDescription>
              </Alert>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={smsModal.onClose}>Cancel</Button>
            <Button colorScheme="spice" leftIcon={<FiMessageSquare />} isLoading={sendingEmail} onClick={sendSms}>
              Send SMS
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
