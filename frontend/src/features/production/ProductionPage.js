import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Box, Flex, HStack, VStack, Text, Heading, Button,
  Icon, IconButton, Badge, Spinner,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody,
  ModalFooter, ModalCloseButton,
  FormControl, FormLabel, Select, Textarea,
  NumberInput, NumberInputField,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  SimpleGrid, Tooltip, useDisclosure, useToast,
  Alert, AlertIcon, AlertDescription,
  Divider, Progress,
} from "@chakra-ui/react";
import {
  FiPlus, FiCheck, FiX, FiClock, FiPackage,
  FiActivity, FiShield, FiCheckCircle,
  FiChevronRight, FiList, FiAlertTriangle, FiAlertCircle,
} from "react-icons/fi";
import { GiFactory, GiHerbsBundle } from "react-icons/gi";
import { productionApi } from "../../api/production";
import { productsApi } from "../../api/products";
import { rawMaterialsApi } from "../../api/rawMaterials";

// Extract a readable message from any DRF error shape
function drfError(err, fallback = "Something went wrong.") {
  const d = err?.response?.data;
  if (!d) return fallback;
  if (typeof d === "string") return d;
  if (d.detail) return Array.isArray(d.detail) ? d.detail[0] : d.detail;
  if (Array.isArray(d)) return d[0];
  if (d.non_field_errors) return d.non_field_errors[0];
  const first = Object.values(d)[0];
  return Array.isArray(first) ? first[0] : first || fallback;
}

// ── Stage config ──────────────────────────────────────────────────────────────
const STAGES = [
  { key: "MIXING",        label: "Mixing",        short: "Mix",  icon: FiActivity,     color: "#3F51B5", light: "#E8EAF6" },
  { key: "PACKAGING",     label: "Packaging",     short: "Pack", icon: FiPackage,      color: "#7B1FA2", light: "#F3E5F5" },
  { key: "QUALITY_CHECK", label: "Quality Check", short: "QC",  icon: FiShield,       color: "#E65100", light: "#FBE9E7" },
  { key: "COMPLETED",     label: "Completed",     short: "Done", icon: FiCheckCircle, color: "#2E7D32", light: "#E8F5E9" },
];
const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.key, s]));

// ── Stage pipeline ────────────────────────────────────────────────────────────
function StagePipeline({ stage }) {
  const activeIdx = STAGES.findIndex((s) => s.key === stage);
  return (
    <Flex align="flex-start" w="full">
      {STAGES.map((s, idx) => {
        const isDone   = idx < activeIdx;
        const isActive = idx === activeIdx;
        const dotColor = isDone ? "#4CAF1A" : isActive ? s.color : "#E2E8F0";
        const textColor = isDone ? "green.600" : isActive ? s.color : "gray.300";

        return (
          <Flex key={s.key} align="flex-start" flex={idx < STAGES.length - 1 ? "1" : "0"}>
            <Flex direction="column" align="center" minW="52px">
              <Box
                w="36px" h="36px" borderRadius="full" bg={dotColor}
                display="flex" alignItems="center" justifyContent="center"
                border="2px solid" borderColor={dotColor}
                boxShadow={isActive ? `0 0 0 5px ${s.color}22` : "none"}
                transition="all .3s" flexShrink={0}
              >
                <Icon as={isDone ? FiCheck : s.icon} color={isDone || isActive ? "white" : "gray.300"} fontSize="15px" />
              </Box>
              <Text fontSize="10px" fontWeight={isActive ? "700" : "500"} color={textColor}
                mt="5px" textAlign="center" lineHeight="1.2" whiteSpace="nowrap">
                {s.short}
              </Text>
              {isActive && <Text fontSize="9px" color={s.color} fontWeight="600" mt="2px">Active</Text>}
            </Flex>
            {idx < STAGES.length - 1 && (
              <Box flex="1" h="2px" bg={isDone ? "#4CAF1A" : "#E2E8F0"} mt="17px" mx="2px" transition="background .3s" />
            )}
          </Flex>
        );
      })}
    </Flex>
  );
}

// ── Stage badge ───────────────────────────────────────────────────────────────
function StageBadge({ stage }) {
  if (stage === "CANCELLED") return <Badge colorScheme="red" borderRadius="full" px={2}>Cancelled</Badge>;
  const s = STAGE_MAP[stage];
  if (!s) return <Badge>{stage}</Badge>;
  return (
    <Badge px={2} borderRadius="full" fontSize="11px" bg={s.light} color={s.color} fontWeight="700">
      {s.label}
    </Badge>
  );
}

// ── KPI card ──────────────────────────────────────────────────────────────────
function KpiCard({ label, value, icon, color, sub }) {
  return (
    <Box bg="white" borderRadius="14px" p={4} border="1px solid" borderColor="gray.100"
      boxShadow="0 1px 6px rgba(0,0,0,.05)">
      <HStack spacing={3} align="flex-start">
        <Flex w="40px" h="40px" borderRadius="12px" bg={`${color}18`} align="center" justify="center" flexShrink={0}>
          <Icon as={icon} color={color} fontSize="18px" />
        </Flex>
        <Box>
          <Text fontSize="22px" fontWeight="800" lineHeight="1" color="#1E293B">{value}</Text>
          <Text fontSize="12px" fontWeight="600" color="gray.500" mt="3px">{label}</Text>
          {sub && <Text fontSize="11px" color="gray.400" mt="1px">{sub}</Text>}
        </Box>
      </HStack>
    </Box>
  );
}

// ── Batch card ────────────────────────────────────────────────────────────────
function BatchCard({ batch, onAdvance, onCancel, saving }) {
  const s = STAGE_MAP[batch.stage] || {};
  const started  = new Date(batch.started_at);
  const hoursAgo = Math.round((Date.now() - started) / 36e5);
  const timeLabel = hoursAgo < 1 ? "Just started"
    : hoursAgo < 24 ? `${hoursAgo}h ago`
    : `${Math.floor(hoursAgo / 24)}d ago`;
  const nextMeta = batch.next_stage ? STAGE_MAP[batch.next_stage] : null;

  return (
    <Box bg="white" borderRadius="16px" border="1px solid" borderColor="gray.100"
      overflow="hidden" boxShadow="0 2px 12px rgba(0,0,0,.06)"
      transition="box-shadow .2s" _hover={{ boxShadow: "0 4px 20px rgba(0,0,0,.1)" }}>
      <Flex px={5} py={3} align="center" justify="space-between"
        bg={s.light || "gray.50"} borderBottom="1px solid" borderColor="gray.100">
        <HStack spacing={3}>
          <Flex w="32px" h="32px" borderRadius="9px" bg={s.color || "#999"} align="center" justify="center">
            <Icon as={s.icon || FiActivity} color="white" fontSize="15px" />
          </Flex>
          <Box>
            <Text fontSize="13px" fontWeight="800" color="#1E293B" lineHeight="1.2">{batch.product_name}</Text>
            <Text fontSize="11px" color="gray.400">Batch #{batch.id}</Text>
          </Box>
        </HStack>
        <HStack spacing={2}>
          <Badge bg={s.color} color="white" borderRadius="full" px={2} fontSize="10px">{s.label || batch.stage}</Badge>
          <Tooltip label="Cancel batch" placement="top">
            <IconButton icon={<FiX />} size="xs" variant="ghost" colorScheme="red"
              borderRadius="full" onClick={() => onCancel(batch)} aria-label="Cancel" />
          </Tooltip>
        </HStack>
      </Flex>

      <Box px={5} pt={5} pb={3}><StagePipeline stage={batch.stage} /></Box>
      <Divider />

      <Flex px={5} py={3} justify="space-between" align="center" wrap="wrap" gap={2}>
        <HStack spacing={4} fontSize="12px" color="gray.500">
          <HStack spacing={1}>
            <Icon as={FiClock} fontSize="11px" />
            <Text>{timeLabel}</Text>
          </HStack>
          <HStack spacing={1}>
            <Icon as={FiPackage} fontSize="11px" />
            <Text fontWeight="600" color="#1E293B">{Number(batch.planned_qty).toFixed(0)} units planned</Text>
          </HStack>
        </HStack>
        {batch.next_stage && (
          <Button size="sm" borderRadius="10px" fontWeight="700" fontSize="12px"
            bg={batch.next_stage === "COMPLETED" ? "#4CAF1A" : nextMeta?.color || "blue.500"}
            color="white" _hover={{ opacity: 0.88 }}
            leftIcon={batch.next_stage === "COMPLETED" ? <FiCheck /> : <FiChevronRight />}
            onClick={() => onAdvance(batch)} isLoading={saving}>
            {batch.next_stage === "COMPLETED"
              ? "Mark Complete"
              : `Advance to ${STAGE_MAP[batch.next_stage]?.label || batch.next_stage}`}
          </Button>
        )}
      </Flex>
      {batch.notes && (
        <Box px={5} pb={3}>
          <Text fontSize="11px" color="gray.400" fontStyle="italic">Note: {batch.notes}</Text>
        </Box>
      )}
    </Box>
  );
}

// ── Production requirements panel ─────────────────────────────────────────────
function ProductionRequirements({ product, plannedQty, stockMap }) {
  const qty = parseFloat(plannedQty) || 0;
  if (!product || !qty) return null;

  const items = (product.recipe || []).map((r) => {
    const needed  = r.quantity_per_unit * qty;
    const inStock = stockMap[r.material] ?? 0;
    const pct     = inStock > 0 ? Math.min((inStock / needed) * 100, 100) : 0;
    const status  = inStock >= needed ? "ok" : inStock > 0 ? "low" : "out";
    return { ...r, needed, inStock, pct, status };
  });

  const insufficient = items.filter((i) => i.status !== "ok").length;
  const canProduce   = insufficient === 0;

  // Max units producible given current stock
  const maxUnits = items.length === 0 ? 0 :
    Math.floor(Math.min(...items.map((i) =>
      i.quantity_per_unit > 0 ? i.inStock / i.quantity_per_unit : Infinity
    )));

  const STATUS_CONFIG = {
    ok:  { color: "green.600",  bg: "#F0FDF4", bar: "green",  icon: FiCheckCircle,   label: "OK"           },
    low: { color: "orange.600", bg: "#FFF7ED", bar: "orange", icon: FiAlertTriangle, label: "Insufficient" },
    out: { color: "red.600",    bg: "#FFF5F5", bar: "red",    icon: FiAlertCircle,   label: "No Stock"     },
  };

  return (
    <Box
      border="1px solid"
      borderColor={canProduce ? "green.200" : "orange.200"}
      borderRadius="14px"
      overflow="hidden"
      mt={1}
    >
      {/* Header */}
      <Flex
        align="center"
        justify="space-between"
        px={4}
        py={3}
        bg={canProduce ? "green.50" : "orange.50"}
        borderBottom="1px solid"
        borderColor={canProduce ? "green.100" : "orange.100"}
      >
        <HStack spacing={2}>
          <Icon as={GiHerbsBundle} color={canProduce ? "green.600" : "orange.600"} fontSize="16px" />
          <Text fontSize="12px" fontWeight="700" color={canProduce ? "green.700" : "orange.700"}>
            Raw Material Requirements
          </Text>
        </HStack>
        <HStack spacing={2}>
          {!canProduce && (
            <Badge colorScheme="orange" borderRadius="full" fontSize="10px">
              {insufficient} shortage{insufficient > 1 ? "s" : ""}
            </Badge>
          )}
          <Badge colorScheme={canProduce ? "green" : "gray"} borderRadius="full" fontSize="10px">
            Max: {maxUnits.toLocaleString()} units
          </Badge>
        </HStack>
      </Flex>

      {/* Items */}
      <Box bg="white">
        {items.length === 0 ? (
          <Flex align="center" justify="center" py={5} color="gray.400">
            <Text fontSize="sm">No recipe defined for this product.</Text>
          </Flex>
        ) : (
          items.map((item, idx) => {
            const cfg = STATUS_CONFIG[item.status];
            return (
              <Box
                key={item.id}
                px={4}
                py={3}
                bg={item.status !== "ok" ? cfg.bg : "white"}
                borderBottom={idx < items.length - 1 ? "1px solid" : "none"}
                borderColor="gray.100"
              >
                <Flex align="center" justify="space-between" mb="6px">
                  <HStack spacing={2}>
                    <Icon as={cfg.icon} color={cfg.color} fontSize="13px" />
                    <Text fontSize="13px" fontWeight="700" color="#1E293B">
                      {item.material_name}
                    </Text>
                    <Badge
                      fontSize="9px"
                      bg={cfg.bg}
                      color={cfg.color}
                      border="1px solid"
                      borderColor={item.status === "ok" ? "green.200" : item.status === "low" ? "orange.200" : "red.200"}
                      borderRadius="full"
                      px={2}
                    >
                      {cfg.label}
                    </Badge>
                  </HStack>
                  <HStack spacing={3} fontSize="12px">
                    <Box textAlign="right">
                      <Text fontWeight="700" color={cfg.color}>
                        {item.needed % 1 === 0 ? item.needed.toFixed(0) : item.needed.toFixed(2)} {item.material_unit}
                      </Text>
                      <Text color="gray.400" fontSize="10px">needed</Text>
                    </Box>
                    <Box textAlign="right">
                      <Text fontWeight="600" color={item.status === "ok" ? "gray.700" : cfg.color}>
                        {item.inStock % 1 === 0 ? item.inStock.toFixed(0) : item.inStock.toFixed(2)} {item.material_unit}
                      </Text>
                      <Text color="gray.400" fontSize="10px">in stock</Text>
                    </Box>
                  </HStack>
                </Flex>
                {/* Stock bar */}
                <Box>
                  <Progress
                    value={item.pct}
                    size="xs"
                    colorScheme={cfg.bar}
                    borderRadius="full"
                    bg="gray.100"
                  />
                  <Text fontSize="9px" color="gray.400" mt="2px">
                    {item.pct.toFixed(0)}% available · {item.quantity_per_unit} {item.material_unit} per unit
                  </Text>
                </Box>
              </Box>
            );
          })
        )}
      </Box>

      {/* Footer summary */}
      {items.length > 0 && (
        <Flex
          px={4} py={3}
          bg={canProduce ? "green.50" : "red.50"}
          borderTop="1px solid"
          borderColor={canProduce ? "green.100" : "red.100"}
          align="center"
          gap={2}
        >
          <Icon
            as={canProduce ? FiCheckCircle : FiAlertTriangle}
            color={canProduce ? "green.600" : "red.600"}
            fontSize="14px"
          />
          <Text fontSize="12px" fontWeight="700" color={canProduce ? "green.700" : "red.700"}>
            {canProduce
              ? `Sufficient stock to produce all ${qty.toLocaleString()} units.`
              : `Not enough stock. Max producible: ${maxUnits.toLocaleString()} units.`}
          </Text>
        </Flex>
      )}
    </Box>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
const EMPTY_FORM = { product: "", planned_qty: "", notes: "" };

export default function ProductionPage() {
  const [batches,      setBatches]      = useState([]);
  const [products,     setProducts]     = useState([]);
  const [rawMaterials, setRawMaterials] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);
  const [form,         setForm]         = useState(EMPTY_FORM);
  const [completingBatch, setCompletingBatch] = useState(null);
  const [actualQty,    setActualQty]    = useState("");
  const [historyOpen,  setHistoryOpen]  = useState(false);

  const batchModal    = useDisclosure();
  const completeModal = useDisclosure();
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const [bRes, pRes, mRes] = await Promise.all([
        productionApi.list(),
        productsApi.list(),
        rawMaterialsApi.list(),
      ]);
      setBatches(bRes.data);
      setProducts(pRes.data);
      setRawMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // map: material_id → current_stock (number)
  const stockMap = useMemo(() => {
    const m = {};
    for (const mat of rawMaterials) m[mat.id] = parseFloat(mat.current_stock) || 0;
    return m;
  }, [rawMaterials]);

  // selected product object
  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(form.product)) || null,
    [products, form.product],
  );

  async function createBatch() {
    setSaving(true);
    try {
      await productionApi.create(form);
      toast({
        title: "Production batch started",
        description: "Batch created — now in Mixing stage.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      batchModal.onClose();
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      toast({ title: drfError(err, "Failed to create batch"), status: "error", duration: 4000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  async function advance(batch) {
    if (batch.next_stage === "COMPLETED") {
      setCompletingBatch(batch);
      setActualQty(String(batch.planned_qty));
      completeModal.onOpen();
      return;
    }
    setSaving(true);
    try {
      await productionApi.advanceStage(batch.id, {});
      const next = STAGE_MAP[batch.next_stage];
      toast({ title: `Advanced to ${next?.label || batch.next_stage}`, status: "success", duration: 2000 });
      load();
    } catch (err) {
      toast({ title: drfError(err, "Failed to advance stage"), status: "error", duration: 5000, isClosable: true });
    } finally {
      setSaving(false);
    }
  }

  async function completeBatch() {
    setSaving(true);
    try {
      await productionApi.advanceStage(completingBatch.id, { actual_qty: actualQty });
      toast({
        title: "Batch completed",
        description: "Raw materials have been deducted from stock.",
        status: "success",
        duration: 4000,
        isClosable: true,
      });
      completeModal.onClose();
      load();
    } catch (err) {
      toast({
        title: "Completion failed",
        description: drfError(err, "Could not complete batch. Check raw material stock."),
        status: "error",
        duration: 8000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  }

  async function cancelBatch(batch) {
    if (!window.confirm(`Cancel Batch #${batch.id} — ${batch.product_name}?`)) return;
    try {
      await productionApi.cancel(batch.id);
      toast({ title: `Batch #${batch.id} cancelled`, status: "info", duration: 2000 });
      load();
    } catch {
      toast({ title: "Failed to cancel batch", status: "error", duration: 3000 });
    }
  }

  const activeBatches = batches.filter((b) => b.stage !== "COMPLETED" && b.stage !== "CANCELLED");
  const doneBatches   = batches.filter((b) => b.stage === "COMPLETED" || b.stage === "CANCELLED");
  const completedToday = doneBatches.filter((b) => {
    if (!b.completed_at) return false;
    const d = new Date(b.completed_at);
    return d.toDateString() === new Date().toDateString();
  }).length;

  const byStage = STAGES.slice(0, 3).map((s) => ({
    ...s,
    count: activeBatches.filter((b) => b.stage === s.key).length,
  }));

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="300px" direction="column" gap={3}>
        <Spinner size="xl" color="spice.500" thickness="3px" />
        <Text color="gray.400" fontSize="sm">Loading production data…</Text>
      </Flex>
    );
  }

  return (
    <VStack align="stretch" spacing={6}>

      {/* Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <HStack spacing={3}>
          <Flex w="44px" h="44px" borderRadius="12px"
            bg="linear-gradient(135deg,#001840,#002B6B)" align="center" justify="center">
            <Icon as={GiFactory} color="white" fontSize="22px" />
          </Flex>
          <Box>
            <Heading size="lg" color="#1E293B">Production</Heading>
            <Text fontSize="sm" color="gray.400">
              {activeBatches.length} active batch{activeBatches.length !== 1 ? "es" : ""} in pipeline
            </Text>
          </Box>
        </HStack>
        <Button leftIcon={<FiPlus />} colorScheme="spice" borderRadius="10px" fontWeight="700"
          onClick={batchModal.onOpen}>
          Start Batch
        </Button>
      </Flex>

      {/* KPI row */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <KpiCard label="Active Batches"   value={activeBatches.length} icon={GiFactory}      color="#002B6B" sub="In pipeline now" />
        <KpiCard label="Completed Today"  value={completedToday}       icon={FiCheckCircle}  color="#4CAF1A" sub="Finished this session" />
        <KpiCard label="Total Batches"    value={batches.length}        icon={FiList}         color="#7B1FA2" sub="All time" />
        <KpiCard label="Quality Checks"   value={byStage[2].count}      icon={FiShield}       color="#E65100" sub="Awaiting approval" />
      </SimpleGrid>

      {/* Stage overview */}
      {activeBatches.length > 0 && (
        <Box bg="white" borderRadius="14px" border="1px solid" borderColor="gray.100"
          px={5} py={4} boxShadow="0 1px 6px rgba(0,0,0,.05)">
          <Text fontSize="11px" fontWeight="700" color="gray.400" textTransform="uppercase"
            letterSpacing="1px" mb={3}>Stage Overview</Text>
          <HStack spacing={6} wrap="wrap">
            {byStage.map((s) => (
              <HStack key={s.key} spacing={2}>
                <Flex w="28px" h="28px" borderRadius="8px" bg={s.light} align="center" justify="center">
                  <Icon as={s.icon} color={s.color} fontSize="13px" />
                </Flex>
                <Box>
                  <Text fontSize="16px" fontWeight="800" color="#1E293B" lineHeight="1">{s.count}</Text>
                  <Text fontSize="11px" color="gray.400">{s.label}</Text>
                </Box>
              </HStack>
            ))}
            <Divider orientation="vertical" h="36px" />
            <Alert status="info" py={2} px={3} borderRadius="10px" fontSize="12px" flex="1" minW="200px">
              <AlertIcon boxSize="14px" />
              <AlertDescription>Raw materials are auto-deducted when a batch is completed.</AlertDescription>
            </Alert>
          </HStack>
        </Box>
      )}

      {/* Active batch cards */}
      {activeBatches.length > 0 && (
        <Box>
          <Text fontSize="13px" fontWeight="700" color="gray.500" textTransform="uppercase"
            letterSpacing="0.8px" mb={3}>
            Active Pipeline — {activeBatches.length} batch{activeBatches.length !== 1 ? "es" : ""}
          </Text>
          <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={4}>
            {activeBatches.map((batch) => (
              <BatchCard key={batch.id} batch={batch} onAdvance={advance}
                onCancel={cancelBatch} saving={saving} />
            ))}
          </SimpleGrid>
        </Box>
      )}

      {/* Empty state */}
      {batches.length === 0 && (
        <Flex direction="column" align="center" justify="center" bg="white"
          borderRadius="16px" border="2px dashed" borderColor="gray.200" py={16} gap={4}>
          <Flex w="64px" h="64px" borderRadius="18px" bg="gray.50" align="center" justify="center">
            <Icon as={GiFactory} fontSize="28px" color="gray.300" />
          </Flex>
          <Box textAlign="center">
            <Text fontWeight="700" color="gray.500" fontSize="lg">No production batches yet</Text>
            <Text color="gray.400" fontSize="sm" mt={1}>Click "Start Batch" to begin the pipeline</Text>
          </Box>
          <Button leftIcon={<FiPlus />} colorScheme="spice" onClick={batchModal.onOpen}>Start First Batch</Button>
        </Flex>
      )}

      {/* History */}
      {doneBatches.length > 0 && (
        <Box bg="white" borderRadius="16px" border="1px solid" borderColor="gray.100"
          overflow="hidden" boxShadow="0 1px 6px rgba(0,0,0,.05)">
          <Flex px={5} py={4} justify="space-between" align="center"
            borderBottom={historyOpen ? "1px solid" : "none"} borderColor="gray.100"
            cursor="pointer" onClick={() => setHistoryOpen((o) => !o)}
            _hover={{ bg: "gray.50" }} transition="background .15s">
            <HStack spacing={3}>
              <Flex w="32px" h="32px" borderRadius="9px" bg="gray.100" align="center" justify="center">
                <Icon as={FiList} color="gray.500" fontSize="15px" />
              </Flex>
              <Box>
                <Text fontWeight="700" fontSize="sm" color="#1E293B">Batch History</Text>
                <Text fontSize="11px" color="gray.400">
                  {doneBatches.length} completed or cancelled batch{doneBatches.length !== 1 ? "es" : ""}
                </Text>
              </Box>
            </HStack>
            <Icon as={FiChevronRight} color="gray.400"
              transform={historyOpen ? "rotate(90deg)" : "rotate(0deg)"} transition="transform .2s" />
          </Flex>
          {historyOpen && (
            <TableContainer>
              <Table variant="simple" size="sm">
                <Thead>
                  <Tr><Th>Batch</Th><Th>Product</Th><Th isNumeric>Planned</Th>
                    <Th isNumeric>Actual</Th><Th isNumeric>Yield %</Th><Th>Status</Th><Th>Completed</Th></Tr>
                </Thead>
                <Tbody>
                  {doneBatches.map((batch) => {
                    const planned = Number(batch.planned_qty);
                    const actual  = batch.actual_qty != null ? Number(batch.actual_qty) : null;
                    const yield_  = actual != null && planned > 0 ? Math.round((actual / planned) * 100) : null;
                    const yieldColor = yield_ == null ? "gray.400" : yield_ >= 95 ? "green.600" : yield_ >= 80 ? "orange.500" : "red.500";
                    return (
                      <Tr key={batch.id} opacity={batch.stage === "CANCELLED" ? 0.55 : 1} _hover={{ bg: "gray.50" }}>
                        <Td><Text fontSize="12px" fontFamily="mono" color="gray.400">#{batch.id}</Text></Td>
                        <Td><Text fontSize="13px" fontWeight="600">{batch.product_name}</Text></Td>
                        <Td isNumeric fontSize="sm">{planned.toFixed(0)}</Td>
                        <Td isNumeric fontSize="sm" fontWeight="600">{actual != null ? actual.toFixed(0) : "—"}</Td>
                        <Td isNumeric>
                          {yield_ != null
                            ? <Text fontSize="sm" fontWeight="700" color={yieldColor}>{yield_}%</Text>
                            : "—"}
                        </Td>
                        <Td><StageBadge stage={batch.stage} /></Td>
                        <Td>
                          <Text fontSize="11px" color="gray.400">
                            {batch.completed_at
                              ? new Date(batch.completed_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                              : "—"}
                          </Text>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </TableContainer>
          )}
        </Box>
      )}

      {/* ── Start Batch Modal ──────────────────────────────────────────────── */}
      <Modal isOpen={batchModal.isOpen} onClose={batchModal.onClose}
        size={selectedProduct ? "xl" : "md"} isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" overflow="hidden" maxH="90vh">
          <ModalHeader
            bg="linear-gradient(135deg, #001840, #002B6B)"
            color="white" fontSize="md" fontWeight="700" py={4}>
            <HStack spacing={2}><Icon as={GiFactory} /><Text>Start Production Batch</Text></HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />

          <ModalBody py={5} overflowY="auto">
            <Flex gap={5} direction={{ base: "column", md: selectedProduct ? "row" : "column" }}>

              {/* Left: form fields */}
              <VStack spacing={4} flex="1" minW={0}>
                {/* Pipeline preview */}
                <Box w="full" p={4} bg="gray.50" borderRadius="12px">
                  <Text fontSize="11px" fontWeight="700" color="gray.400" textTransform="uppercase"
                    letterSpacing="1px" mb={3}>Production Pipeline</Text>
                  <StagePipeline stage="MIXING" />
                  <Text fontSize="11px" color="gray.400" mt={3} textAlign="center">
                    Batch starts in Mixing stage
                  </Text>
                </Box>

                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600" color="#475569">Product</FormLabel>
                  <Select
                    value={form.product}
                    onChange={(e) => setForm((f) => ({ ...f, product: e.target.value }))}
                    placeholder="Select product…"
                    borderRadius="10px" fontSize="sm"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.recipe.length} ingredient{p.recipe.length !== 1 ? "s" : ""})
                      </option>
                    ))}
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600" color="#475569">Planned Quantity (units)</FormLabel>
                  <NumberInput
                    value={form.planned_qty}
                    onChange={(val) => setForm((f) => ({ ...f, planned_qty: val }))}
                    min={1}
                  >
                    <NumberInputField placeholder="e.g. 500" borderRadius="10px" fontSize="sm" />
                  </NumberInput>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="sm" fontWeight="600" color="#475569">Notes (optional)</FormLabel>
                  <Textarea
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    rows={2} placeholder="Any batch-specific instructions…"
                    borderRadius="10px" fontSize="sm"
                  />
                </FormControl>
              </VStack>

              {/* Right: live production details */}
              {selectedProduct && (
                <Box flex="1" minW={0}>
                  <Text fontSize="12px" fontWeight="700" color="gray.500" textTransform="uppercase"
                    letterSpacing="0.8px" mb={3}>
                    Production Details
                  </Text>

                  {/* Product info strip */}
                  <Box bg="#F8FAFC" borderRadius="12px" p={3} mb={3}
                    border="1px solid" borderColor="gray.100">
                    <Text fontSize="14px" fontWeight="800" color="#1E293B">{selectedProduct.name}</Text>
                    <HStack spacing={3} mt={1} fontSize="12px" color="gray.400">
                      <Text>Barcode: {selectedProduct.barcode}</Text>
                      <Text>•</Text>
                      <Text>{selectedProduct.recipe.length} ingredient{selectedProduct.recipe.length !== 1 ? "s" : ""}</Text>
                    </HStack>
                  </Box>

                  {/* Requirements panel */}
                  <ProductionRequirements
                    product={selectedProduct}
                    plannedQty={form.planned_qty}
                    stockMap={stockMap}
                  />

                  {!form.planned_qty && (
                    <Box p={4} bg="blue.50" borderRadius="12px" mt={3}
                      border="1px solid" borderColor="blue.100">
                      <Text fontSize="12px" color="blue.600">
                        Enter a planned quantity to see material requirements and stock check.
                      </Text>
                    </Box>
                  )}
                </Box>
              )}
            </Flex>
          </ModalBody>

          <ModalFooter gap={3} borderTop="1px solid" borderColor="gray.100">
            <Button variant="ghost" onClick={batchModal.onClose} size="sm">Cancel</Button>
            <Button
              colorScheme="spice"
              isLoading={saving}
              onClick={createBatch}
              isDisabled={!form.product || !form.planned_qty}
              leftIcon={<FiPlus />}
            >
              Start Batch
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Complete Batch Modal ───────────────────────────────────────────── */}
      <Modal isOpen={completeModal.isOpen} onClose={completeModal.onClose} size="sm" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" overflow="hidden">
          <ModalHeader
            bg="linear-gradient(135deg, #2E7D32, #4CAF1A)"
            color="white" fontSize="md" fontWeight="700" py={4}>
            <HStack spacing={2}><Icon as={FiCheckCircle} /><Text>Complete Batch #{completingBatch?.id}</Text></HStack>
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            <VStack spacing={5}>
              <Alert status="warning" borderRadius="10px" fontSize="sm">
                <AlertIcon />
                <AlertDescription>
                  Raw materials will be <strong>permanently deducted</strong> from inventory based on the recipe.
                </AlertDescription>
              </Alert>
              <Box w="full" p={4} bg="gray.50" borderRadius="12px">
                <Flex justify="space-between" fontSize="sm">
                  <Text color="gray.500">Product</Text>
                  <Text fontWeight="700">{completingBatch?.product_name}</Text>
                </Flex>
                <Flex justify="space-between" fontSize="sm" mt={2}>
                  <Text color="gray.500">Planned Qty</Text>
                  <Text fontWeight="600">{completingBatch?.planned_qty} units</Text>
                </Flex>
              </Box>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="#475569">Actual Quantity Produced</FormLabel>
                <NumberInput value={actualQty} onChange={setActualQty} min={0.001}>
                  <NumberInputField borderRadius="10px" fontSize="sm" />
                </NumberInput>
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor="gray.100">
            <Button variant="ghost" onClick={completeModal.onClose} size="sm">Cancel</Button>
            <Button colorScheme="green" isLoading={saving} onClick={completeBatch} leftIcon={<FiCheck />}>
              Confirm &amp; Complete
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

    </VStack>
  );
}
