import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Heading, Button, SimpleGrid, Image, Icon, IconButton,
  HStack, VStack, Text, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton, FormControl,
  FormLabel, Input, Select, Textarea, NumberInput, NumberInputField,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  useDisclosure, useToast, Spinner, Flex, Badge, Divider,
  Center, Tooltip, AspectRatio,
} from "@chakra-ui/react";
import {
  FiPlus, FiEdit2, FiBookOpen, FiTrash2,
  FiCamera, FiX, FiPackage,
} from "react-icons/fi";
import { productsApi } from "../../api/products";
import { rawMaterialsApi } from "../../api/rawMaterials";

const UNITS = ["kg", "g", "packets", "bottles", "jars", "units"];
const EMPTY_FORM = { name: "", barcode: "", unit: "packets", description: "" };
const EMPTY_RECIPE = { material: "", quantity_per_unit: "" };

// Per-barcode accent colors for placeholder cards
const CARD_COLORS = {
  P001: "#E53E3E", P002: "#DD6B20", P003: "#D69E2E", P004: "#38A169",
  P005: "#2F855A", P006: "#C05621", P007: "#D4A53A", P008: "#2D3748",
  P009: "#667EEA", P010: "#9F7AEA", P011: "#ED64A6", P012: "#319795",
  P013: "#E53E3E", P014: "#B7791F", P015: "#2B6CB0", P016: "#744210",
  P017: "#276749",
};

function ProductCard({ prod, onEdit, onRecipe, onUploadImage }) {
  const accent = CARD_COLORS[prod.barcode] || "#4CAF1A";

  return (
    <Box
      bg="white"
      borderRadius="xl"
      boxShadow="sm"
      overflow="hidden"
      borderWidth="1px"
      borderColor="gray.200"
      _hover={{ boxShadow: "md", transform: "translateY(-2px)", borderColor: accent }}
      transition="all 0.18s"
      cursor="pointer"
    >
      {/* Image area */}
      <Box position="relative" h="160px" bg="gray.50" overflow="hidden">
        {prod.image_url ? (
          <Image
            src={prod.image_url}
            alt={prod.name}
            w="full"
            h="full"
            objectFit="cover"
          />
        ) : (
          <Flex h="full" align="center" justify="center" bg={accent + "14"}>
            <Icon as={FiPackage} boxSize={12} color={accent} opacity={0.55} />
          </Flex>
        )}

        {/* Barcode badge */}
        <Badge
          position="absolute"
          top={2}
          left={2}
          bg={accent}
          color="white"
          fontSize="xs"
          px={2}
          borderRadius="md"
        >
          {prod.barcode || "—"}
        </Badge>

        {/* Camera upload button */}
        <Tooltip label="Upload image" placement="top">
          <IconButton
            icon={<FiCamera />}
            size="xs"
            position="absolute"
            bottom={2}
            right={2}
            bg="white"
            color="gray.600"
            boxShadow="sm"
            borderRadius="full"
            _hover={{ bg: accent, color: "white" }}
            onClick={(e) => { e.stopPropagation(); onUploadImage(prod); }}
            aria-label="Upload image"
          />
        </Tooltip>
      </Box>

      {/* Product info */}
      <Box p={3}>
        <Text fontWeight="bold" fontSize="sm" noOfLines={1} title={prod.name}>
          {prod.name}
        </Text>
        <HStack justify="space-between" mt={1}>
          <Text fontSize="xs" color="gray.400" textTransform="uppercase" letterSpacing="wide">
            {prod.unit}
          </Text>
          <Text
            fontSize="xs"
            fontWeight="semibold"
            color={Number(prod.current_stock) > 0 ? "green.600" : "red.500"}
          >
            {Number(prod.current_stock).toFixed(0)} in stock
          </Text>
        </HStack>

        <HStack mt={2} spacing={1} wrap="wrap">
          <Badge
            colorScheme={prod.recipe.length > 0 ? "green" : "gray"}
            fontSize="xs"
            variant="subtle"
          >
            {prod.recipe.length} ingredient{prod.recipe.length !== 1 ? "s" : ""}
          </Badge>
        </HStack>
      </Box>

      {/* Action row */}
      <HStack
        px={3}
        pb={2}
        justify="flex-end"
        spacing={1}
        borderTopWidth="1px"
        borderColor="gray.100"
        pt={1}
      >
        <Tooltip label="Manage Recipe (BOM)">
          <IconButton
            icon={<FiBookOpen />}
            size="xs"
            variant="ghost"
            colorScheme="blue"
            onClick={(e) => { e.stopPropagation(); onRecipe(prod); }}
          />
        </Tooltip>
        <Tooltip label="Edit product">
          <IconButton
            icon={<FiEdit2 />}
            size="xs"
            variant="ghost"
            colorScheme="gray"
            onClick={(e) => { e.stopPropagation(); onEdit(prod); }}
          />
        </Tooltip>
      </HStack>
    </Box>
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [allMaterials, setAllMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [recipeTarget, setRecipeTarget] = useState(null);
  const [newItem, setNewItem] = useState(EMPTY_RECIPE);
  const [uploadTarget, setUploadTarget] = useState(null);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef(null);
  const uploadFileRef = useRef(null);

  const prodModal = useDisclosure();
  const recipeModal = useDisclosure();
  const imageModal = useDisclosure();
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const [pRes, mRes] = await Promise.all([
        productsApi.list(),
        rawMaterialsApi.list(),
      ]);
      setProducts(pRes.data);
      setAllMaterials(mRes.data);
    } catch {
      toast({ title: "Failed to load data", status: "error", duration: 3000 });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  // ── Add / Edit product ────────────────────────────────────────────────────

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setImageFile(null);
    setImagePreview(null);
    prodModal.onOpen();
  }

  function openEdit(prod) {
    setEditing(prod);
    setForm({
      name: prod.name,
      barcode: prod.barcode || "",
      unit: prod.unit,
      description: prod.description || "",
    });
    setImageFile(null);
    setImagePreview(prod.image_url || null);
    prodModal.onOpen();
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function saveProduct() {
    setSaving(true);
    try {
      let saved;
      const payload = { ...form, barcode: form.barcode || null };

      if (editing) {
        const { data } = await productsApi.update(editing.id, payload);
        saved = data;
        toast({ title: "Product updated", status: "success", duration: 2000 });
      } else {
        const { data } = await productsApi.create(payload);
        saved = data;
        toast({ title: "Product created", status: "success", duration: 2000 });
      }

      // Upload image if a new file was chosen
      if (imageFile && saved?.id) {
        await productsApi.uploadImage(saved.id, imageFile);
      }

      prodModal.onClose();
      load();
    } catch (err) {
      const msg = err?.response?.data?.name?.[0] || "Save failed";
      toast({ title: msg, status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  // ── Quick image upload (camera button on card) ────────────────────────────

  function openImageUpload(prod) {
    setUploadTarget(prod);
    imageModal.onOpen();
  }

  function handleUploadFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function saveUploadedImage() {
    if (!imageFile || !uploadTarget) return;
    setUploading(true);
    try {
      await productsApi.uploadImage(uploadTarget.id, imageFile);
      toast({ title: `Image updated for ${uploadTarget.name}`, status: "success", duration: 2000 });
      imageModal.onClose();
      load();
    } catch {
      toast({ title: "Image upload failed", status: "error", duration: 3000 });
    } finally {
      setUploading(false);
      setImageFile(null);
      setImagePreview(null);
    }
  }

  // ── Recipe (BOM) ──────────────────────────────────────────────────────────

  function openRecipe(prod) {
    setRecipeTarget(prod);
    setNewItem(EMPTY_RECIPE);
    recipeModal.onOpen();
  }

  async function addRecipeItem() {
    if (!newItem.material || !newItem.quantity_per_unit) return;
    setSaving(true);
    try {
      await productsApi.addRecipeItem(recipeTarget.id, newItem);
      toast({ title: "Recipe item added", status: "success", duration: 2000 });
      setNewItem(EMPTY_RECIPE);
      const { data } = await productsApi.list();
      setProducts(data);
      setRecipeTarget(data.find((p) => p.id === recipeTarget.id));
    } catch (err) {
      const msg = err?.response?.data?.non_field_errors?.[0] || "Failed to add item";
      toast({ title: msg, status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  }

  async function removeRecipeItem(itemId) {
    try {
      await productsApi.deleteRecipeItem(recipeTarget.id, itemId);
      toast({ title: "Recipe item removed", status: "info", duration: 2000 });
      const { data } = await productsApi.list();
      setProducts(data);
      setRecipeTarget(data.find((p) => p.id === recipeTarget.id));
    } catch {
      toast({ title: "Failed to remove item", status: "error", duration: 3000 });
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────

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
          <Heading size="lg">Products</Heading>
          <Text color="gray.500">{products.length} products in catalog</Text>
        </Box>
        <Button leftIcon={<FiPlus />} colorScheme="spice" onClick={openAdd}>
          Add Product
        </Button>
      </Flex>

      {/* Product card grid */}
      {products.length === 0 ? (
        <Center py={16} flexDirection="column" gap={3} color="gray.400">
          <Icon as={FiPackage} boxSize={10} />
          <Text>No products yet. Click "Add Product" to get started.</Text>
        </Center>
      ) : (
        <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4, xl: 5 }} spacing={4}>
          {products.map((prod) => (
            <ProductCard
              key={prod.id}
              prod={prod}
              onEdit={openEdit}
              onRecipe={openRecipe}
              onUploadImage={openImageUpload}
            />
          ))}
        </SimpleGrid>
      )}

      {/* ── Add / Edit Product Modal ──────────────────────────────────────── */}
      <Modal isOpen={prodModal.isOpen} onClose={prodModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{editing ? "Edit Product" : "Add Product"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              {/* Image preview + picker */}
              <FormControl>
                <FormLabel>Product Image</FormLabel>
                <Box
                  w="full"
                  h="180px"
                  borderRadius="lg"
                  overflow="hidden"
                  borderWidth="2px"
                  borderStyle="dashed"
                  borderColor={imagePreview ? "spice.400" : "gray.200"}
                  bg="gray.50"
                  position="relative"
                  cursor="pointer"
                  onClick={() => fileInputRef.current?.click()}
                  _hover={{ borderColor: "spice.400", bg: "green.50" }}
                  transition="all 0.15s"
                >
                  {imagePreview ? (
                    <Image src={imagePreview} w="full" h="full" objectFit="cover" />
                  ) : (
                    <Flex h="full" align="center" justify="center" flexDirection="column" gap={2} color="gray.400">
                      <Icon as={FiCamera} boxSize={7} />
                      <Text fontSize="sm">Click to choose image</Text>
                    </Flex>
                  )}
                  {imagePreview && (
                    <IconButton
                      icon={<FiX />}
                      size="xs"
                      position="absolute"
                      top={2}
                      right={2}
                      bg="white"
                      boxShadow="sm"
                      borderRadius="full"
                      onClick={(e) => {
                        e.stopPropagation();
                        setImageFile(null);
                        setImagePreview(null);
                      }}
                      aria-label="Remove image"
                    />
                  )}
                </Box>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  onChange={handleFileSelect}
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Name</FormLabel>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Curry Powder Mix"
                  focusBorderColor="#4CAF1A"
                />
              </FormControl>

              <FormControl>
                <FormLabel>Barcode</FormLabel>
                <Input
                  value={form.barcode}
                  onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
                  placeholder="e.g. P001"
                  fontFamily="mono"
                  focusBorderColor="#4CAF1A"
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Unit</FormLabel>
                <Select
                  value={form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                  focusBorderColor="#4CAF1A"
                >
                  {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </FormControl>

              <FormControl>
                <FormLabel>Description</FormLabel>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={2}
                  focusBorderColor="#4CAF1A"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={prodModal.onClose}>Cancel</Button>
            <Button colorScheme="spice" isLoading={saving} onClick={saveProduct}>
              {editing ? "Save Changes" : "Create Product"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Quick Image Upload Modal ──────────────────────────────────────── */}
      <Modal
        isOpen={imageModal.isOpen}
        onClose={() => {
          imageModal.onClose();
          setImageFile(null);
          setImagePreview(null);
        }}
        size="sm"
      >
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Upload Image — {uploadTarget?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <Box
                w="full"
                h="200px"
                borderRadius="lg"
                overflow="hidden"
                borderWidth="2px"
                borderStyle="dashed"
                borderColor={imagePreview ? "#4CAF1A" : "gray.200"}
                bg="gray.50"
                cursor="pointer"
                onClick={() => uploadFileRef.current?.click()}
                _hover={{ borderColor: "#4CAF1A", bg: "green.50" }}
                transition="all 0.15s"
              >
                {imagePreview ? (
                  <Image src={imagePreview} w="full" h="full" objectFit="cover" />
                ) : (
                  <Flex h="full" align="center" justify="center" flexDirection="column" gap={2} color="gray.400">
                    <Icon as={FiCamera} boxSize={8} />
                    <Text fontSize="sm">Click to choose image</Text>
                    <Text fontSize="xs" color="gray.300">JPG, PNG, WEBP · max 5 MB</Text>
                  </Flex>
                )}
              </Box>
              <input
                type="file"
                accept="image/*"
                ref={uploadFileRef}
                style={{ display: "none" }}
                onChange={handleUploadFileSelect}
              />
              {imagePreview && (
                <Button
                  size="sm"
                  variant="ghost"
                  colorScheme="red"
                  leftIcon={<FiX />}
                  onClick={() => { setImageFile(null); setImagePreview(null); }}
                >
                  Remove
                </Button>
              )}
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={imageModal.onClose}>Cancel</Button>
            <Button
              colorScheme="spice"
              isLoading={uploading}
              isDisabled={!imageFile}
              onClick={saveUploadedImage}
              leftIcon={<FiCamera />}
            >
              Upload Image
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Recipe / BOM Modal ────────────────────────────────────────────── */}
      <Modal isOpen={recipeModal.isOpen} onClose={recipeModal.onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Recipe (BOM) — {recipeTarget?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack align="stretch" spacing={4}>
              {recipeTarget?.recipe?.length === 0 ? (
                <Text color="gray.400" textAlign="center" py={2}>No recipe defined yet.</Text>
              ) : (
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg="#F1F5F9">
                      <Tr>
                        <Th color="#475569">Material</Th>
                        <Th color="#475569" isNumeric>Qty per unit</Th>
                        <Th color="#475569">Unit</Th>
                        <Th />
                      </Tr>
                    </Thead>
                    <Tbody>
                      {recipeTarget?.recipe?.map((item) => (
                        <Tr key={item.id}>
                          <Td>{item.material_name}</Td>
                          <Td isNumeric>{item.quantity_per_unit}</Td>
                          <Td>{item.material_unit}</Td>
                          <Td>
                            <IconButton
                              icon={<FiTrash2 />}
                              size="xs"
                              variant="ghost"
                              colorScheme="red"
                              onClick={() => removeRecipeItem(item.id)}
                            />
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              )}

              <Divider />

              <Text fontWeight="semibold" fontSize="sm">Add Ingredient</Text>
              <HStack align="flex-end">
                <FormControl flex={2}>
                  <FormLabel fontSize="xs">Material</FormLabel>
                  <Select
                    size="sm"
                    value={newItem.material}
                    onChange={(e) => setNewItem((i) => ({ ...i, material: e.target.value }))}
                    placeholder="Select material"
                    focusBorderColor="#4CAF1A"
                  >
                    {allMaterials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.unit})
                      </option>
                    ))}
                  </Select>
                </FormControl>
                <FormControl flex={1}>
                  <FormLabel fontSize="xs">Qty per unit</FormLabel>
                  <NumberInput
                    size="sm"
                    value={newItem.quantity_per_unit}
                    onChange={(val) => setNewItem((i) => ({ ...i, quantity_per_unit: val }))}
                    min={0.0001}
                  >
                    <NumberInputField placeholder="0" focusBorderColor="#4CAF1A" />
                  </NumberInput>
                </FormControl>
                <Button
                  size="sm"
                  colorScheme="spice"
                  isLoading={saving}
                  onClick={addRecipeItem}
                  leftIcon={<FiPlus />}
                >
                  Add
                </Button>
              </HStack>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button onClick={recipeModal.onClose}>Done</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
