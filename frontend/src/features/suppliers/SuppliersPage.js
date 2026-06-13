import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  IconButton, HStack, VStack, Text, Badge, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton, FormControl, FormLabel,
  Input, Textarea, Select, NumberInput, NumberInputField, useDisclosure,
  useToast, Spinner, Flex, Divider, Progress, Tooltip, SimpleGrid,
  useColorModeValue, Center, Alert, AlertIcon, AlertDescription, AlertTitle,
  InputGroup, InputLeftElement, Tag, TagLabel,
} from "@chakra-ui/react";
import {
  FiPlus, FiEdit2, FiDollarSign, FiMessageSquare, FiTrash2,
  FiSearch, FiSend, FiUsers, FiAward, FiCheckCircle, FiPhone,
  FiBarChart2, FiAlertCircle,
} from "react-icons/fi";
import { suppliersApi } from "../../api/suppliers";
import { rawMaterialsApi } from "../../api/rawMaterials";
import { notificationsApi } from "../../api/notifications";

const AVAIL_OPTIONS = [
  { value: "IN_STOCK",    label: "In Stock"    },
  { value: "LIMITED",     label: "Limited"     },
  { value: "OUT_OF_STOCK",label: "Out of Stock"},
];
const AVAIL_COLORS = { IN_STOCK: "green", LIMITED: "orange", OUT_OF_STOCK: "red" };

const AVATAR_PALETTE = [
  "#E74C3C","#3498DB","#2ECC71","#F39C12",
  "#9B59B6","#1ABC9C","#E67E22","#2980B9",
];
function avatarColor(name) {
  return AVATAR_PALETTE[(name || "?").charCodeAt(0) % AVATAR_PALETTE.length];
}

const EMPTY_FORM  = { name:"", phone:"", email:"", address:"", reliability_score:"8.0", notes:"" };
const EMPTY_PRICE = { material:"", unit_price:"", availability:"IN_STOCK", lead_time_days:"3" };

// ── Supplier avatar ────────────────────────────────────────────────────────
function SupAvatar({ name, size = "44px" }) {
  return (
    <Center w={size} h={size} borderRadius="10px" bg={avatarColor(name)}
      color="white" fontWeight="bold" fontSize="lg" flexShrink={0}>
      {(name || "?")[0].toUpperCase()}
    </Center>
  );
}

// ── Reliability progress bar ───────────────────────────────────────────────
function ReliabilityBar({ score }) {
  const val   = Number(score);
  const color = val >= 8 ? "green" : val >= 5 ? "orange" : "red";
  return (
    <HStack spacing={2} minW="110px">
      <Progress value={val * 10} colorScheme={color} size="sm" flex={1} borderRadius="full" />
      <Text fontSize="xs" fontWeight="bold" color={`${color}.600`}>{val}/10</Text>
    </HStack>
  );
}

// ── Stat card ──────────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, accent, sub }) {
  const bg     = useColorModeValue("white","#1E293B");
  const border = useColorModeValue("gray.100","gray.700");
  return (
    <Box bg={bg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5} boxShadow="sm">
      <Flex justify="space-between" align="flex-start">
        <Box>
          <Text fontSize="xs" fontWeight="semibold" color="gray.500" textTransform="uppercase" letterSpacing="wide">
            {label}
          </Text>
          <Text fontSize="2xl" fontWeight="bold" mt={1} color={accent}>{value}</Text>
          {sub && <Text fontSize="xs" color="gray.400" mt={0.5}>{sub}</Text>}
        </Box>
        <Center w="40px" h="40px" borderRadius="lg" bg={`${accent}18`}>
          <Box as={Icon} size="20px" color={accent} />
        </Center>
      </Flex>
    </Box>
  );
}

// ── Ranked supplier card (in ranking panel) ────────────────────────────────
function RankedCard({ rank, sup, materialUnit, onSms }) {
  const isTop  = rank === 0;
  const bg     = useColorModeValue(isTop ? "blue.50" : "white", isTop ? "#1a2744" : "#1E293B");
  const border = useColorModeValue(isTop ? "blue.200" : "gray.100", isTop ? "blue.700" : "gray.700");
  const muted  = useColorModeValue("gray.500","gray.400");

  return (
    <Box bg={bg} borderWidth={isTop ? "2px" : "1px"} borderColor={border}
      borderRadius="xl" p={4} position="relative">
      {isTop && (
        <Badge colorScheme="blue" position="absolute" top="-10px" left="16px" px={2} py={0.5} borderRadius="md">
          Best Match
        </Badge>
      )}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <HStack spacing={3}>
          <SupAvatar name={sup.supplier_name} size="40px" />
          <Box>
            <Text fontWeight="700" fontSize="sm">{sup.supplier_name}</Text>
            <HStack spacing={2} fontSize="xs" color={muted} flexWrap="wrap">
              <Text>LKR {sup.unit_price.toLocaleString()}/{materialUnit}</Text>
              <Text>·</Text>
              <Text>{sup.lead_time_days}d lead</Text>
              <Text>·</Text>
              <Badge colorScheme={AVAIL_COLORS[sup.availability]} fontSize="xs" variant="subtle">
                {sup.availability.replace("_"," ")}
              </Badge>
            </HStack>
            {/* Score breakdown */}
            <HStack spacing={3} mt={1} fontSize="xs" color={muted}>
              <Text>Price: <b>{sup.breakdown.price}</b></Text>
              <Text>Avail: <b>{sup.breakdown.availability}</b></Text>
              <Text>Rely: <b>{sup.breakdown.reliability}</b></Text>
              <Text>Lead: <b>{sup.breakdown.lead_time}</b></Text>
            </HStack>
          </Box>
        </HStack>
        <HStack>
          <Box textAlign="right" mr={2}>
            <Text fontSize="xs" color={muted}>Score</Text>
            <Text fontWeight="bold" color="blue.500" fontSize="xl">{sup.score}</Text>
          </Box>
          <Button size="sm" colorScheme="blue" leftIcon={<FiSend />} borderRadius="lg"
            onClick={() => onSms(sup)}>
            Send SMS
          </Button>
        </HStack>
      </Flex>
    </Box>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
export default function SuppliersPage() {
  const [suppliers, setSuppliers]         = useState([]);
  const [materials, setMaterials]         = useState([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [editing, setEditing]             = useState(null);
  const [form, setForm]                   = useState(EMPTY_FORM);
  const [search, setSearch]               = useState("");
  const [priceTarget, setPriceTarget]     = useState(null);
  const [prices, setPrices]               = useState([]);
  const [newPrice, setNewPrice]           = useState(EMPTY_PRICE);
  const [smsLogs, setSmsLogs]             = useState([]);

  // Ranking panel
  const [rankMaterial, setRankMaterial]   = useState("");
  const [rankResult, setRankResult]       = useState(null);
  const [loadingRank, setLoadingRank]     = useState(false);

  // SMS modal (from ranking)
  const [smsSup, setSmsSup]               = useState(null);
  const [smsQty, setSmsQty]               = useState("50");
  const [smsPhone, setSmsPhone]           = useState("");
  const [smsSending, setSmsSending]       = useState(false);
  const [smsError, setSmsError]           = useState(null);
  const [smsSent, setSmsSent]             = useState(null);

  const supModal   = useDisclosure();
  const priceModal = useDisclosure();
  const smsLogMod  = useDisclosure();
  const smsModal   = useDisclosure();
  const toast      = useToast();

  // ── Colors ────────────────────────────────────────────────────────────
  const tableBg   = useColorModeValue("white","#1E293B");
  const theadBg   = useColorModeValue("#F8FAFC","#0F172A");
  const border    = useColorModeValue("gray.100","gray.700");
  const rowHover  = useColorModeValue("gray.50","#1a2744");
  const muted     = useColorModeValue("gray.500","gray.400");
  const thColor   = useColorModeValue("gray.500","gray.400");
  const nameColor = useColorModeValue("gray.800","gray.100");
  const panelBg   = useColorModeValue("gray.50","#0F172A");

  // ── Load ──────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    try {
      const [sRes, mRes] = await Promise.all([suppliersApi.list(), rawMaterialsApi.list()]);
      setSuppliers(sRes.data);
      setMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // ── Derived ───────────────────────────────────────────────────────────
  const activeCount = suppliers.filter(s => s.is_active).length;
  const filteredSups = suppliers.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.phone.includes(search) ||
    (s.email || "").toLowerCase().includes(search.toLowerCase())
  );

  // ── Supplier CRUD ─────────────────────────────────────────────────────
  function openAdd() { setEditing(null); setForm(EMPTY_FORM); supModal.onOpen(); }
  function openEdit(s) {
    setEditing(s);
    setForm({ name:s.name, phone:s.phone, email:s.email, address:s.address,
              reliability_score:String(s.reliability_score), notes:s.notes });
    supModal.onOpen();
  }
  async function saveSupplier() {
    setSaving(true);
    try {
      editing ? await suppliersApi.update(editing.id, form) : await suppliersApi.create(form);
      toast({ title: editing ? "Supplier updated" : "Supplier created", status: "success", duration: 2000 });
      supModal.onClose(); load();
    } catch (err) {
      toast({ title: err?.response?.data?.name?.[0] || "Save failed", status: "error", duration: 3000 });
    } finally { setSaving(false); }
  }

  // ── Prices ────────────────────────────────────────────────────────────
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

  // ── Ranking ───────────────────────────────────────────────────────────
  async function runRanking() {
    if (!rankMaterial) return;
    setLoadingRank(true); setRankResult(null);
    try {
      const { data } = await suppliersApi.ranking(rankMaterial);
      setRankResult(data);
    } catch {
      toast({ title: "Ranking failed", status: "error", duration: 3000 });
    } finally { setLoadingRank(false); }
  }

  function openSmsSup(sup) {
    setSmsSup(sup); setSmsQty("50"); setSmsPhone(sup.supplier_phone || "");
    setSmsError(null); setSmsSent(null); smsModal.onOpen();
  }

  async function sendRankingSms() {
    if (!smsPhone.trim()) { setSmsError("Enter a phone number."); return; }
    setSmsSending(true); setSmsError(null);
    try {
      const { data } = await notificationsApi.sendSms(
        rankResult.material.id, parseFloat(smsQty), smsPhone.trim()
      );
      if (data.ok) {
        setSmsSent({ supplier: data.supplier, phone: data.phone, message: data.message });
      } else {
        setSmsError(data.error || "SMS failed.");
      }
    } catch (err) {
      setSmsError(err?.response?.data?.error || "Unexpected error.");
    } finally { setSmsSending(false); }
  }

  // ── SMS Logs ──────────────────────────────────────────────────────────
  async function openSmsLogs() {
    const { data } = await suppliersApi.smsLogs();
    setSmsLogs(data); smsLogMod.onOpen();
  }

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
          <Heading size="lg" fontWeight="700">Suppliers</Heading>
          <Text color={muted} fontSize="sm" mt={0.5}>
            {activeCount} active · {suppliers.length} total
          </Text>
        </Box>
        <HStack spacing={2}>
          <Button variant="outline" colorScheme="gray" leftIcon={<FiMessageSquare />}
            size="sm" onClick={openSmsLogs}>
            SMS History
          </Button>
          <Button colorScheme="blue" leftIcon={<FiPlus />} onClick={openAdd}>
            Add Supplier
          </Button>
        </HStack>
      </Flex>

      {/* ── Stat cards ──────────────────────────────────────────────────── */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <StatCard label="Total Suppliers"  value={suppliers.length}  icon={FiUsers}      accent="#3B82F6" sub="registered" />
        <StatCard label="Active"           value={activeCount}       icon={FiCheckCircle} accent="#22C55E" sub="supplying now" />
        <StatCard label="Avg Reliability"
          value={suppliers.length ? (suppliers.reduce((a,s) => a + Number(s.reliability_score), 0) / suppliers.length).toFixed(1) + "/10" : "—"}
          icon={FiAward} accent="#F97316" sub="across all suppliers" />
        <StatCard label="Materials Listed"
          value={materials.length} icon={FiBarChart2} accent="#8B5CF6" sub="raw materials" />
      </SimpleGrid>

      {/* ── Search ──────────────────────────────────────────────────────── */}
      <InputGroup maxW="360px">
        <InputLeftElement pointerEvents="none">
          <Box as={FiSearch} color="gray.400" />
        </InputLeftElement>
        <Input placeholder="Search by name, phone or email…" value={search}
          onChange={e => setSearch(e.target.value)} borderRadius="xl" bg={tableBg} />
      </InputGroup>

      {/* ── Suppliers table ──────────────────────────────────────────────── */}
      <Box bg={tableBg} borderRadius="xl" borderWidth="1px" borderColor={border}
        boxShadow="sm" overflow="hidden">
        <TableContainer>
          <Table variant="simple" size="md">
            <Thead bg={theadBg}>
              <Tr>
                <Th color={thColor} fontSize="xs" w="60px" pl={5}></Th>
                <Th color={thColor} fontSize="xs">Supplier</Th>
                <Th color={thColor} fontSize="xs">Phone</Th>
                <Th color={thColor} fontSize="xs">Reliability</Th>
                <Th color={thColor} fontSize="xs">Materials</Th>
                <Th color={thColor} fontSize="xs">Status</Th>
                <Th color={thColor} fontSize="xs" textAlign="right" pr={5}>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filteredSups.map(s => (
                <Tr key={s.id} _hover={{ bg: rowHover }} transition="background 0.15s"
                  opacity={s.is_active ? 1 : 0.55}>
                  <Td pl={5} pr={2} py={3}><SupAvatar name={s.name} /></Td>
                  <Td py={3}>
                    <Text fontWeight="600" color={nameColor} fontSize="sm">{s.name}</Text>
                    {s.email && <Text fontSize="xs" color={muted}>{s.email}</Text>}
                  </Td>
                  <Td py={3}>
                    <HStack spacing={1}>
                      <Box as={FiPhone} size="13px" color={muted} />
                      <Text fontSize="sm" color={muted} fontFamily="mono">{s.phone}</Text>
                    </HStack>
                  </Td>
                  <Td py={3}><ReliabilityBar score={s.reliability_score} /></Td>
                  <Td py={3}>
                    <Tag colorScheme="blue" borderRadius="full" size="sm">
                      <TagLabel>{s.material_count} materials</TagLabel>
                    </Tag>
                  </Td>
                  <Td py={3}>
                    <Badge colorScheme={s.is_active ? "green" : "gray"} variant="subtle"
                      borderRadius="md" px={2}>
                      {s.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </Td>
                  <Td py={3} pr={5}>
                    <HStack spacing={1} justify="flex-end">
                      <Tooltip label="Manage Prices" hasArrow>
                        <IconButton icon={<FiDollarSign />} size="sm" colorScheme="blue"
                          variant="ghost" borderRadius="lg" onClick={() => openPrices(s)} />
                      </Tooltip>
                      <Tooltip label="Edit" hasArrow>
                        <IconButton icon={<FiEdit2 />} size="sm" variant="ghost"
                          borderRadius="lg" onClick={() => openEdit(s)} />
                      </Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}
              {filteredSups.length === 0 && (
                <Tr>
                  <Td colSpan={7} py={14} textAlign="center" color={muted}>
                    {search ? "No suppliers match your search." : "No suppliers yet. Click \"Add Supplier\" to get started."}
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>

      {/* ── Smart Ranking Panel ─────────────────────────────────────────── */}
      <Box bg={panelBg} borderRadius="xl" borderWidth="1px" borderColor={border} p={5}>
        <HStack mb={4} justify="space-between" wrap="wrap" gap={3}>
          <Box>
            <Heading size="sm" fontWeight="700">Smart Supplier Ranking</Heading>
            <Text fontSize="xs" color={muted} mt={0.5}>
              Select a material to rank suppliers by price, availability, reliability &amp; lead time.
            </Text>
          </Box>
          <Badge colorScheme="blue" variant="subtle" px={3} py={1} borderRadius="md">
            AI-Scored
          </Badge>
        </HStack>
        <HStack mb={5} wrap="wrap" gap={3}>
          <Select
            placeholder="Select raw material…"
            value={rankMaterial}
            onChange={e => { setRankMaterial(e.target.value); setRankResult(null); }}
            maxW="300px"
            borderRadius="xl"
            bg={tableBg}
          >
            {materials.map(m => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
          </Select>
          <Button colorScheme="blue" leftIcon={<FiBarChart2 />} borderRadius="lg"
            isLoading={loadingRank} isDisabled={!rankMaterial}
            onClick={runRanking}>
            Rank Suppliers
          </Button>
        </HStack>

        {rankResult && (
          <VStack align="stretch" spacing={3}>
            <HStack>
              <Text fontWeight="600" fontSize="sm">
                Ranked for: <b>{rankResult.material.name}</b>
              </Text>
              <Badge colorScheme="gray" variant="subtle">
                {rankResult.ranked_suppliers.length} supplier(s)
              </Badge>
            </HStack>
            {rankResult.ranked_suppliers.length === 0 && (
              <Alert status="warning" borderRadius="xl">
                <AlertIcon />
                <AlertDescription fontSize="sm">
                  No suppliers have set a price for this material yet. Go to a supplier → Manage Prices.
                </AlertDescription>
              </Alert>
            )}
            {rankResult.ranked_suppliers.map((sup, i) => (
              <RankedCard
                key={sup.supplier_id}
                rank={i}
                sup={sup}
                materialUnit={rankResult.material.unit}
                onSms={openSmsSup}
              />
            ))}
          </VStack>
        )}
      </Box>

      {/* ══ Add / Edit Supplier Modal ════════════════════════════════════ */}
      <Modal isOpen={supModal.isOpen} onClose={supModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">{editing ? "Edit Supplier" : "Add Supplier"}</ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Company Name</FormLabel>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Ceylon Spice Co." borderRadius="lg" />
              </FormControl>
              <HStack spacing={3} w="full">
                <FormControl isRequired flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Phone</FormLabel>
                  <Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                    placeholder="0711234567" borderRadius="lg" fontFamily="mono" />
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Email</FormLabel>
                  <Input value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    type="email" placeholder="supplier@example.com" borderRadius="lg" />
                </FormControl>
              </HStack>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Address</FormLabel>
                <Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
                  borderRadius="lg" />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">
                  Reliability Score (0–10)
                  <Text as="span" fontWeight="normal" color={muted} ml={2} fontSize="xs">
                    Higher = more reliable
                  </Text>
                </FormLabel>
                <NumberInput value={form.reliability_score}
                  onChange={v => setForm(f => ({ ...f, reliability_score: v }))} min={0} max={10} step={0.5}>
                  <NumberInputField borderRadius="lg" />
                </NumberInput>
                <ReliabilityBar score={form.reliability_score || 0} />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Notes</FormLabel>
                <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  rows={2} borderRadius="lg" resize="none" />
              </FormControl>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={supModal.onClose} borderRadius="lg">Cancel</Button>
            <Button colorScheme="blue" isLoading={saving} onClick={saveSupplier} borderRadius="lg">
              {editing ? "Save Changes" : "Create Supplier"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ Material Prices Modal ═════════════════════════════════════════ */}
      <Modal isOpen={priceModal.isOpen} onClose={priceModal.onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            <HStack spacing={3}>
              <SupAvatar name={priceTarget?.name || "?"} size="36px" />
              <Box>
                <Text>{priceTarget?.name}</Text>
                <Text fontSize="sm" fontWeight="normal" color={muted}>Material Prices</Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            <VStack align="stretch" spacing={4}>
              {prices.length === 0 ? (
                <Text color={muted} textAlign="center" py={4}>No prices set yet. Add one below.</Text>
              ) : (
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg={theadBg}>
                      <Tr>
                        <Th color={thColor}>Material</Th>
                        <Th color={thColor} isNumeric>Price / unit</Th>
                        <Th color={thColor}>Availability</Th>
                        <Th color={thColor}>Lead</Th>
                        <Th></Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {prices.map(p => (
                        <Tr key={p.id} _hover={{ bg: rowHover }}>
                          <Td>
                            <Text fontWeight="500">{p.material_name}</Text>
                            <Text as="span" color={muted} fontSize="xs">/{p.material_unit}</Text>
                          </Td>
                          <Td isNumeric fontWeight="600">LKR {Number(p.unit_price).toLocaleString()}</Td>
                          <Td>
                            <Badge colorScheme={AVAIL_COLORS[p.availability]} variant="subtle" borderRadius="md">
                              {p.availability.replace("_"," ")}
                            </Badge>
                          </Td>
                          <Td color={muted}>{p.lead_time_days} days</Td>
                          <Td>
                            <IconButton icon={<FiTrash2 />} size="xs" colorScheme="red" variant="ghost"
                              onClick={() => deletePrice(p.id)} borderRadius="md" />
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              )}

              <Divider />
              <Text fontWeight="600" fontSize="sm">Add New Price</Text>
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Material</FormLabel>
                  <Select size="sm" value={newPrice.material} borderRadius="lg"
                    onChange={e => setNewPrice(p => ({ ...p, material: e.target.value }))}
                    placeholder="Select material">
                    {materials.map(m => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Price / unit (LKR)</FormLabel>
                  <NumberInput size="sm" value={newPrice.unit_price} min={0}
                    onChange={v => setNewPrice(p => ({ ...p, unit_price: v }))}>
                    <NumberInputField placeholder="0.00" borderRadius="lg" />
                  </NumberInput>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Availability</FormLabel>
                  <Select size="sm" value={newPrice.availability} borderRadius="lg"
                    onChange={e => setNewPrice(p => ({ ...p, availability: e.target.value }))}>
                    {AVAIL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </FormControl>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600">Lead Time (days)</FormLabel>
                  <NumberInput size="sm" value={newPrice.lead_time_days} min={1}
                    onChange={v => setNewPrice(p => ({ ...p, lead_time_days: v }))}>
                    <NumberInputField borderRadius="lg" />
                  </NumberInput>
                </FormControl>
              </SimpleGrid>
              <Button size="sm" colorScheme="blue" leftIcon={<FiPlus />} borderRadius="lg"
                isLoading={saving} onClick={addPrice}
                isDisabled={!newPrice.material || !newPrice.unit_price}>
                Add Price
              </Button>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter>
            <Button onClick={priceModal.onClose} borderRadius="lg">Done</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ Send SMS Modal (from ranking) ══════════════════════════════════ */}
      <Modal isOpen={smsModal.isOpen} onClose={smsModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700" pb={1}>
            <HStack spacing={2}>
              <Box as={FiSend} color="blue.500" />
              <Text>Send Supply SMS</Text>
            </HStack>
            {smsSup && (
              <Text fontSize="sm" fontWeight="normal" color={muted} mt={1}>
                To: <b>{smsSup.supplier_name}</b> · Material: <b>{rankResult?.material?.name}</b>
              </Text>
            )}
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            {smsSent ? (
              <VStack spacing={4} align="stretch">
                <Alert status="success" borderRadius="xl" variant="left-accent">
                  <AlertIcon />
                  <Box>
                    <AlertTitle>SMS Sent Successfully!</AlertTitle>
                    <AlertDescription fontSize="sm" display="block" mt={1}>
                      Delivered to <b>{smsSent.supplier}</b> at <b>{smsSent.phone}</b>
                    </AlertDescription>
                  </Box>
                </Alert>
                {smsSent.message && (
                  <Box bg={panelBg} borderRadius="lg" p={4} borderWidth="1px" borderColor={border}>
                    <Text fontSize="xs" fontWeight="700" color={muted} mb={2}
                      textTransform="uppercase" letterSpacing="wide">Message Sent</Text>
                    <Text fontSize="sm" whiteSpace="pre-line">{smsSent.message}</Text>
                  </Box>
                )}
              </VStack>
            ) : (
              <VStack spacing={4} align="stretch">
                {smsError && (
                  <Alert status="error" borderRadius="xl" variant="left-accent">
                    <AlertIcon as={FiAlertCircle} />
                    <Box>
                      <AlertTitle fontSize="sm">Cannot Send</AlertTitle>
                      <AlertDescription fontSize="sm">{smsError}</AlertDescription>
                    </Box>
                  </Alert>
                )}
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">Phone Number</FormLabel>
                  <Input value={smsPhone}
                    onChange={e => { setSmsPhone(e.target.value); setSmsError(null); }}
                    placeholder="+94711234567 or 0711234567"
                    borderRadius="lg" fontFamily="mono" />
                  <Text fontSize="xs" color={muted} mt={1}>
                    Pre-filled from supplier record. Edit if needed.
                  </Text>
                </FormControl>
                <FormControl isRequired>
                  <FormLabel fontSize="sm" fontWeight="600">
                    Required Quantity ({rankResult?.material?.unit})
                  </FormLabel>
                  <NumberInput value={smsQty}
                    onChange={v => { setSmsQty(v); setSmsError(null); }} min={1}>
                    <NumberInputField borderRadius="lg" />
                  </NumberInput>
                </FormControl>
              </VStack>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            {smsSent ? (
              <Button colorScheme="blue" onClick={smsModal.onClose} borderRadius="lg" w="full">Done</Button>
            ) : (
              <>
                <Button variant="ghost" onClick={smsModal.onClose} borderRadius="lg">Cancel</Button>
                <Button colorScheme="blue" leftIcon={<FiSend />}
                  isLoading={smsSending} loadingText="Sending…"
                  isDisabled={!smsPhone.trim()}
                  onClick={sendRankingSms} borderRadius="lg">
                  Send SMS
                </Button>
              </>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ SMS History Modal ════════════════════════════════════════════ */}
      <Modal isOpen={smsLogMod.isOpen} onClose={smsLogMod.onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">SMS Notification History</ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            {smsLogs.length === 0 ? (
              <Flex direction="column" align="center" py={10} gap={2} color={muted}>
                <Box as={FiMessageSquare} size="32px" />
                <Text>No SMS messages sent yet.</Text>
              </Flex>
            ) : (
              <VStack align="stretch" spacing={3} maxH="420px" overflowY="auto">
                {smsLogs.map(log => (
                  <Box key={log.id} p={4} borderWidth="1px" borderColor={border}
                    borderRadius="xl" bg={tableBg}>
                    <Flex justify="space-between" mb={2}>
                      <HStack spacing={3}>
                        <SupAvatar name={log.supplier_name || "?"} size="32px" />
                        <Box>
                          <Text fontWeight="600" fontSize="sm">{log.supplier_name}</Text>
                          <Text fontSize="xs" color={muted} fontFamily="mono">{log.phone}</Text>
                        </Box>
                      </HStack>
                      <Badge colorScheme={log.status === "SENT" ? "green" : "red"}
                        variant="subtle" borderRadius="md">
                        {log.status}
                      </Badge>
                    </Flex>
                    {log.material_name && (
                      <Badge colorScheme="blue" variant="subtle" mb={2} borderRadius="md">
                        {log.material_name}
                      </Badge>
                    )}
                    <Text fontSize="xs" color={muted} whiteSpace="pre-wrap"
                      bg={panelBg} p={2} borderRadius="lg">{log.message}</Text>
                    <Text fontSize="xs" color={muted} mt={2}>
                      {new Date(log.sent_at).toLocaleString()}
                    </Text>
                  </Box>
                ))}
              </VStack>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter>
            <Button onClick={smsLogMod.onClose} borderRadius="lg">Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
