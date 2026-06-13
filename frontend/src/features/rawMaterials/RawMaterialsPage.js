import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Badge, IconButton, HStack, VStack, Text, Alert, AlertIcon, AlertDescription,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  ModalCloseButton, FormControl, FormLabel, Input, Select, Textarea,
  NumberInput, NumberInputField, useDisclosure, useToast, Spinner,
  Flex, Tooltip, InputGroup, InputLeftElement, SimpleGrid, Image, Center,
  useColorModeValue, Divider, Tag, TagLabel,
} from "@chakra-ui/react";
import {
  FiPlus, FiEdit2, FiArrowUp, FiArrowDown, FiList, FiCamera,
  FiSearch, FiPackage, FiAlertTriangle, FiCheckCircle, FiXCircle, FiImage,
} from "react-icons/fi";
import { rawMaterialsApi } from "../../api/rawMaterials";
import BarcodeScanner from "../../components/BarcodeScanner";

const UNITS = ["kg", "g", "L", "ml", "units", "bags"];
const EMPTY_FORM = { name: "", unit: "kg", description: "", reorder_level: "", imageFile: null, imagePreview: null };
const EMPTY_MOVEMENT = { movement_type: "IN", quantity: "", date: "", reason: "" };

const AVATAR_PALETTE = [
  "#E74C3C", "#3498DB", "#2ECC71", "#F39C12",
  "#9B59B6", "#1ABC9C", "#E67E22", "#27AE60",
  "#C0392B", "#2980B9", "#8E44AD", "#16A085",
];

function avatarColor(name) {
  return AVATAR_PALETTE[(name || "?").charCodeAt(0) % AVATAR_PALETTE.length];
}

// ── Image avatar — shows photo or colored initial ──────────────────────────
function MatAvatar({ mat }) {
  const [err, setErr] = useState(false);
  const color = avatarColor(mat.name);
  if (mat.image_url && !err) {
    return (
      <Box w="44px" h="44px" borderRadius="10px" overflow="hidden" flexShrink={0}>
        <Image src={mat.image_url} w="44px" h="44px" objectFit="cover" onError={() => setErr(true)} />
      </Box>
    );
  }
  return (
    <Center w="44px" h="44px" borderRadius="10px" bg={color} color="white" fontWeight="bold" fontSize="lg" flexShrink={0}>
      {(mat.name || "?")[0].toUpperCase()}
    </Center>
  );
}

// ── Status badge ───────────────────────────────────────────────────────────
function StockBadge({ mat }) {
  if (Number(mat.current_stock) <= 0)
    return <Badge colorScheme="red" variant="subtle" px={2} py={0.5} borderRadius="md">Out of Stock</Badge>;
  if (mat.is_low_stock)
    return <Badge colorScheme="orange" variant="subtle" px={2} py={0.5} borderRadius="md">Low Stock</Badge>;
  return <Badge colorScheme="green" variant="subtle" px={2} py={0.5} borderRadius="md">In Stock</Badge>;
}

// ── Image upload field ─────────────────────────────────────────────────────
function ImageUploadField({ preview, onFile }) {
  const fileRef = useRef(null);
  const borderC = useColorModeValue("gray.200", "gray.600");
  const hoverBg = useColorModeValue("gray.50", "gray.700");
  const muted   = useColorModeValue("gray.400", "gray.500");

  return (
    <>
      <input
        ref={fileRef} type="file" accept="image/*" style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files[0]; if (f) onFile(f); }}
      />
      <Box
        border="2px dashed" borderColor={borderC} borderRadius="xl" p={4} textAlign="center"
        cursor="pointer" transition="all 0.2s"
        _hover={{ borderColor: "green.400", bg: hoverBg }}
        onClick={() => fileRef.current?.click()}
      >
        {preview ? (
          <VStack spacing={1}>
            <Image src={preview} maxH="130px" mx="auto" borderRadius="lg" objectFit="cover" />
            <Text fontSize="xs" color={muted}>Click to change image</Text>
          </VStack>
        ) : (
          <VStack spacing={2} py={3} color={muted}>
            <Box as={FiImage} size="28px" />
            <Text fontWeight="medium" fontSize="sm">Click to upload image</Text>
            <Text fontSize="xs">PNG, JPG, WEBP — max 5 MB</Text>
          </VStack>
        )}
      </Box>
    </>
  );
}

// ── Stat card ──────────────────────────────────────────────────────────────
function StatCard({ label, value, icon: Icon, accent, sub }) {
  const bg     = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("gray.100", "gray.700");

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

// ── Main page ──────────────────────────────────────────────────────────────
export default function RawMaterialsPage() {
  const [materials, setMaterials]         = useState([]);
  const [loading, setLoading]             = useState(true);
  const [saving, setSaving]               = useState(false);
  const [editing, setEditing]             = useState(null);
  const [form, setForm]                   = useState(EMPTY_FORM);
  const [movementTarget, setMovementTarget] = useState(null);
  const [movement, setMovement]           = useState(EMPTY_MOVEMENT);
  const [movementHistory, setMovementHistory] = useState([]);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [scannerOpen, setScannerOpen]     = useState(false);
  const [search, setSearch]               = useState("");
  const [filterTab, setFilterTab]         = useState("all");

  const matModal  = useDisclosure();
  const moveModal = useDisclosure();
  const histModal = useDisclosure();
  const toast     = useToast();

  // ── Colors (all at top — never inside map) ────────────────────────────
  const tableBg   = useColorModeValue("white", "#1E293B");
  const theadBg   = useColorModeValue("#F8FAFC", "#0F172A");
  const border    = useColorModeValue("gray.100", "gray.700");
  const rowHover  = useColorModeValue("gray.50", "#1a2744");
  const muted     = useColorModeValue("gray.500", "gray.400");
  const thColor   = useColorModeValue("gray.500", "gray.400");
  const nameColor = useColorModeValue("gray.800", "gray.100");
  const descColor = useColorModeValue("gray.400", "gray.500");

  // ── Data loading ──────────────────────────────────────────────────────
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

  // ── Derived counts ────────────────────────────────────────────────────
  const lowStockCount  = materials.filter(m => m.is_low_stock && Number(m.current_stock) > 0).length;
  const outStockCount  = materials.filter(m => Number(m.current_stock) <= 0).length;
  const healthyCount   = materials.filter(m => !m.is_low_stock && Number(m.current_stock) > 0).length;

  // ── Filtered rows ─────────────────────────────────────────────────────
  const filtered = materials.filter((m) => {
    const matchSearch = m.name.toLowerCase().includes(search.toLowerCase());
    if (filterTab === "low") return matchSearch && m.is_low_stock && Number(m.current_stock) > 0;
    if (filterTab === "out") return matchSearch && Number(m.current_stock) <= 0;
    return matchSearch;
  });

  // ── Modal helpers ─────────────────────────────────────────────────────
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
      imageFile: null,
      imagePreview: mat.image_url || null,
    });
    matModal.onOpen();
  }

  async function saveMaterial() {
    if (!form.name.trim()) {
      toast({ title: "Name is required", status: "warning", duration: 2000 });
      return;
    }
    setSaving(true);
    try {
      const payload = new FormData();
      payload.append("name", form.name.trim());
      payload.append("unit", form.unit);
      payload.append("description", form.description || "");
      payload.append("reorder_level", form.reorder_level || "0");
      if (form.imageFile) payload.append("image", form.imageFile);

      if (editing) {
        await rawMaterialsApi.update(editing.id, payload);
        toast({ title: "Material updated", status: "success", duration: 2000 });
      } else {
        await rawMaterialsApi.create(payload);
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

  function openMovement(mat, type = "IN") {
    setMovementTarget(mat);
    setMovement({ ...EMPTY_MOVEMENT, movement_type: type, date: new Date().toISOString().slice(0, 10) });
    moveModal.onOpen();
  }

  async function saveMovement() {
    setSaving(true);
    try {
      await rawMaterialsApi.addMovement(movementTarget.id, movement);
      toast({
        title: movement.movement_type === "IN" ? "Stock added" : "Stock deducted",
        status: "success", duration: 2000,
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
    const matched = materials.find(
      (m) => m.name.toLowerCase().includes(code.toLowerCase()) || m.id.toString() === code
    );
    if (matched) {
      toast({ title: `Scanned: ${matched.name}`, status: "info", duration: 2000 });
      openMovement(matched, "IN");
    } else {
      toast({ title: `Barcode "${code}" not matched`, status: "warning", duration: 3000 });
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

  function stockValueColor(mat) {
    if (Number(mat.current_stock) <= 0) return "red.500";
    if (mat.is_low_stock) return "orange.500";
    return "green.600";
  }

  if (loading) {
    return (
      <Flex justify="center" align="center" minH="300px">
        <Spinner size="xl" color="green.500" thickness="3px" />
      </Flex>
    );
  }

  return (
    <VStack align="stretch" spacing={6}>

      {/* ── Page Header ───────────────────────────────────────────────── */}
      <Flex justify="space-between" align="flex-end" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg" fontWeight="700">Raw Materials</Heading>
          <Text color={muted} fontSize="sm" mt={0.5}>
            {materials.length} materials · {lowStockCount + outStockCount} need attention
          </Text>
        </Box>
        <HStack spacing={2}>
          <Tooltip label="Scan barcode for quick stock-in">
            <Button leftIcon={<FiCamera />} variant="outline" colorScheme="gray" size="sm"
              onClick={() => setScannerOpen(true)}>
              Scan
            </Button>
          </Tooltip>
          <Button leftIcon={<FiPlus />} colorScheme="green" onClick={openAdd}>
            Add Material
          </Button>
        </HStack>
      </Flex>

      {/* ── Stat Cards ────────────────────────────────────────────────── */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <StatCard label="Total Materials"  value={materials.length}  icon={FiPackage}     accent="#3B82F6" sub="tracked items" />
        <StatCard label="In Stock"         value={healthyCount}      icon={FiCheckCircle} accent="#22C55E" sub="healthy stock" />
        <StatCard label="Low Stock"        value={lowStockCount}     icon={FiAlertTriangle} accent="#F97316" sub="below reorder level" />
        <StatCard label="Out of Stock"     value={outStockCount}     icon={FiXCircle}     accent="#EF4444" sub="need restocking" />
      </SimpleGrid>

      {/* ── Low-stock alert ───────────────────────────────────────────── */}
      {(lowStockCount + outStockCount) > 0 && (
        <Alert status="warning" borderRadius="xl" variant="left-accent">
          <AlertIcon />
          <AlertDescription fontSize="sm">
            <strong>{lowStockCount + outStockCount} material(s) need attention: </strong>
            {materials
              .filter(m => m.is_low_stock || Number(m.current_stock) <= 0)
              .map(m => m.name).join(", ")}
          </AlertDescription>
        </Alert>
      )}

      {/* ── Search + Filter row ───────────────────────────────────────── */}
      <Flex gap={3} wrap="wrap" align="center">
        <InputGroup maxW="320px" flex={1}>
          <InputLeftElement pointerEvents="none">
            <Box as={FiSearch} color="gray.400" />
          </InputLeftElement>
          <Input
            placeholder="Search materials…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            borderRadius="xl"
            bg={tableBg}
          />
        </InputGroup>

        <HStack spacing={1} flexShrink={0}>
          {[
            { id: "all", label: "All",          count: materials.length },
            { id: "low", label: "Low Stock",     count: lowStockCount },
            { id: "out", label: "Out of Stock",  count: outStockCount },
          ].map((tab) => (
            <Button
              key={tab.id}
              size="sm"
              borderRadius="lg"
              variant={filterTab === tab.id ? "solid" : "ghost"}
              colorScheme={filterTab === tab.id ? "green" : "gray"}
              onClick={() => setFilterTab(tab.id)}
              rightIcon={
                <Tag size="sm" borderRadius="full"
                  colorScheme={filterTab === tab.id ? "whiteAlpha" : "gray"}
                  variant="subtle">
                  <TagLabel fontSize="xs">{tab.count}</TagLabel>
                </Tag>
              }
            >
              {tab.label}
            </Button>
          ))}
        </HStack>
      </Flex>

      {/* ── Table ─────────────────────────────────────────────────────── */}
      <Box bg={tableBg} borderRadius="xl" borderWidth="1px" borderColor={border} boxShadow="sm" overflow="hidden">
        <TableContainer>
          <Table variant="simple" size="md">
            <Thead bg={theadBg}>
              <Tr>
                <Th color={thColor} fontSize="xs" w="60px" pl={5}></Th>
                <Th color={thColor} fontSize="xs">Material</Th>
                <Th color={thColor} fontSize="xs">Unit</Th>
                <Th color={thColor} fontSize="xs" isNumeric>Stock</Th>
                <Th color={thColor} fontSize="xs" isNumeric>Reorder At</Th>
                <Th color={thColor} fontSize="xs">Status</Th>
                <Th color={thColor} fontSize="xs" textAlign="right" pr={5}>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {filtered.map((mat) => (
                <Tr key={mat.id} _hover={{ bg: rowHover }} transition="background 0.15s">
                  {/* Image */}
                  <Td pl={5} pr={2} py={3}>
                    <MatAvatar mat={mat} />
                  </Td>

                  {/* Name + description */}
                  <Td py={3}>
                    <Box>
                      <Text fontWeight="600" color={nameColor} fontSize="sm">{mat.name}</Text>
                      {mat.description && (
                        <Text fontSize="xs" color={descColor} noOfLines={1} maxW="220px">
                          {mat.description}
                        </Text>
                      )}
                    </Box>
                  </Td>

                  {/* Unit */}
                  <Td py={3}>
                    <Badge colorScheme="blue" variant="subtle" fontSize="xs" borderRadius="md" px={2}>
                      {mat.unit}
                    </Badge>
                  </Td>

                  {/* Stock */}
                  <Td isNumeric py={3}>
                    <Text fontWeight="700" color={stockValueColor(mat)} fontSize="sm">
                      {Number(mat.current_stock).toFixed(2)}
                    </Text>
                  </Td>

                  {/* Reorder level */}
                  <Td isNumeric py={3}>
                    <Text color={muted} fontSize="sm">{Number(mat.reorder_level).toFixed(2)}</Text>
                  </Td>

                  {/* Status */}
                  <Td py={3}><StockBadge mat={mat} /></Td>

                  {/* Actions */}
                  <Td py={3} pr={5}>
                    <HStack spacing={1} justify="flex-end">
                      <Tooltip label="Stock In" hasArrow>
                        <IconButton icon={<FiArrowUp />} aria-label="Stock In"
                          size="sm" colorScheme="green" variant="ghost" borderRadius="lg"
                          onClick={() => openMovement(mat, "IN")} />
                      </Tooltip>
                      <Tooltip label="Stock Out" hasArrow>
                        <IconButton icon={<FiArrowDown />} aria-label="Stock Out"
                          size="sm" colorScheme="red" variant="ghost" borderRadius="lg"
                          onClick={() => openMovement(mat, "OUT")} />
                      </Tooltip>
                      <Tooltip label="Movement History" hasArrow>
                        <IconButton icon={<FiList />} aria-label="History"
                          size="sm" variant="ghost" borderRadius="lg"
                          onClick={() => openHistory(mat)} />
                      </Tooltip>
                      <Tooltip label="Edit" hasArrow>
                        <IconButton icon={<FiEdit2 />} aria-label="Edit"
                          size="sm" variant="ghost" borderRadius="lg"
                          onClick={() => openEdit(mat)} />
                      </Tooltip>
                    </HStack>
                  </Td>
                </Tr>
              ))}

              {filtered.length === 0 && (
                <Tr>
                  <Td colSpan={7} py={16} textAlign="center">
                    <VStack spacing={2} color="gray.400">
                      <Box as={FiPackage} size="36px" />
                      <Text fontWeight="medium">
                        {search || filterTab !== "all"
                          ? "No materials match your search / filter"
                          : "No raw materials yet. Click \"Add Material\" to get started."}
                      </Text>
                    </VStack>
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>

      {/* ══ Add / Edit Modal ════════════════════════════════════════════ */}
      <Modal isOpen={matModal.isOpen} onClose={matModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            {editing ? "Edit Material" : "Add Raw Material"}
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            <VStack spacing={4}>
              {/* Image upload */}
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Photo</FormLabel>
                <ImageUploadField
                  preview={form.imagePreview}
                  onFile={(file) => {
                    const reader = new FileReader();
                    reader.onloadend = () =>
                      setForm((f) => ({ ...f, imageFile: file, imagePreview: reader.result }));
                    reader.readAsDataURL(file);
                  }}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Name</FormLabel>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Cinnamon Bark"
                  borderRadius="lg"
                />
              </FormControl>

              <HStack spacing={3} align="flex-start" w="full">
                <FormControl isRequired flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Unit</FormLabel>
                  <Select
                    value={form.unit}
                    onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                    borderRadius="lg"
                  >
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </Select>
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="sm" fontWeight="600">Reorder Level</FormLabel>
                  <NumberInput
                    value={form.reorder_level}
                    onChange={(val) => setForm((f) => ({ ...f, reorder_level: val }))}
                    min={0}
                  >
                    <NumberInputField placeholder="0" borderRadius="lg" />
                  </NumberInput>
                </FormControl>
              </HStack>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Description</FormLabel>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Optional notes about this material…"
                  rows={2}
                  borderRadius="lg"
                  resize="none"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={matModal.onClose} borderRadius="lg">Cancel</Button>
            <Button colorScheme="green" isLoading={saving} onClick={saveMaterial} borderRadius="lg">
              {editing ? "Save Changes" : "Add Material"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ Record Movement Modal ════════════════════════════════════════ */}
      <Modal isOpen={moveModal.isOpen} onClose={moveModal.onClose} size="md" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            <HStack spacing={3}>
              {movementTarget && <MatAvatar mat={movementTarget} />}
              <Box>
                <Text>{movement.movement_type === "IN" ? "Stock In" : "Stock Out"}</Text>
                <Text fontSize="sm" color={muted} fontWeight="normal">{movementTarget?.name}</Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={5}>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Movement Type</FormLabel>
                <Select
                  value={movement.movement_type}
                  onChange={(e) => setMovement((m) => ({ ...m, movement_type: e.target.value }))}
                  borderRadius="lg"
                >
                  <option value="IN">Stock In (Received from supplier)</option>
                  <option value="OUT">Stock Out (Used in production / disposed)</option>
                </Select>
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Quantity ({movementTarget?.unit})</FormLabel>
                <NumberInput
                  value={movement.quantity}
                  onChange={(val) => setMovement((m) => ({ ...m, quantity: val }))}
                  min={0.001}
                >
                  <NumberInputField placeholder="0.000" borderRadius="lg" />
                </NumberInput>
                {movementTarget && (
                  <Text fontSize="xs" color={muted} mt={1}>
                    Current stock: <strong>{Number(movementTarget.current_stock).toFixed(2)} {movementTarget.unit}</strong>
                  </Text>
                )}
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="sm" fontWeight="600">Date</FormLabel>
                <Input
                  type="date" value={movement.date}
                  onChange={(e) => setMovement((m) => ({ ...m, date: e.target.value }))}
                  borderRadius="lg"
                />
              </FormControl>

              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600">Reason / Notes</FormLabel>
                <Input
                  value={movement.reason}
                  onChange={(e) => setMovement((m) => ({ ...m, reason: e.target.value }))}
                  placeholder="e.g. Supplier delivery, Batch #45 usage…"
                  borderRadius="lg"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <Divider />
          <ModalFooter gap={2}>
            <Button variant="ghost" onClick={moveModal.onClose} borderRadius="lg">Cancel</Button>
            <Button
              colorScheme={movement.movement_type === "IN" ? "green" : "red"}
              isLoading={saving} onClick={saveMovement} borderRadius="lg"
            >
              {movement.movement_type === "IN" ? "Add Stock" : "Deduct Stock"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ══ Movement History Modal ════════════════════════════════════════ */}
      <Modal isOpen={histModal.isOpen} onClose={histModal.onClose} size="xl" isCentered>
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="2xl">
          <ModalHeader fontWeight="700">
            <HStack spacing={3}>
              {historyTarget && <MatAvatar mat={historyTarget} />}
              <Box>
                <Text>Movement History</Text>
                <Text fontSize="sm" color={muted} fontWeight="normal">{historyTarget?.name}</Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <Divider />
          <ModalBody py={4}>
            {loadingHistory ? (
              <Flex justify="center" py={8}><Spinner color="green.500" /></Flex>
            ) : movementHistory.length === 0 ? (
              <Flex justify="center" align="center" direction="column" py={10} gap={2} color="gray.400">
                <Box as={FiList} size="32px" />
                <Text>No movements recorded yet.</Text>
              </Flex>
            ) : (
              <TableContainer>
                <Table size="sm" variant="simple">
                  <Thead bg={theadBg}>
                    <Tr>
                      <Th color={thColor}>Date</Th>
                      <Th color={thColor}>Type</Th>
                      <Th color={thColor} isNumeric>Qty</Th>
                      <Th color={thColor}>Reason</Th>
                      <Th color={thColor}>By</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {movementHistory.map((mv) => (
                      <Tr key={mv.id} _hover={{ bg: rowHover }}>
                        <Td fontSize="sm">{mv.date}</Td>
                        <Td>
                          <Badge
                            colorScheme={mv.movement_type === "IN" ? "green" : "red"}
                            variant="subtle" borderRadius="md" px={2}
                          >
                            {mv.movement_type === "IN" ? "↑ IN" : "↓ OUT"}
                          </Badge>
                        </Td>
                        <Td isNumeric fontWeight="600">{Number(mv.quantity).toFixed(2)}</Td>
                        <Td maxW="200px" isTruncated color={muted} fontSize="sm">{mv.reason || "—"}</Td>
                        <Td color={muted} fontSize="sm">{mv.recorded_by_name || "—"}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            )}
          </ModalBody>
          <Divider />
          <ModalFooter>
            <Button onClick={histModal.onClose} borderRadius="lg">Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Barcode Scanner ────────────────────────────────────────────── */}
      <BarcodeScanner
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleBarcodeScan}
        title="Scan Raw Material Barcode"
      />
    </VStack>
  );
}
