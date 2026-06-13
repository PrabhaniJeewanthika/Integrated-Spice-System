import { useEffect, useState, useCallback } from "react";
import {
  Box, Heading, Button, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  IconButton, HStack, VStack, Text, Modal, ModalOverlay, ModalContent,
  ModalHeader, ModalBody, ModalFooter, ModalCloseButton, FormControl,
  FormLabel, Input, Select, Textarea, NumberInput, NumberInputField,
  useDisclosure, useToast, Spinner, Flex, Badge, Divider,
} from "@chakra-ui/react";
import { FiPlus, FiEdit2, FiBookOpen, FiTrash2 } from "react-icons/fi";
import { productsApi } from "../../api/products";
import { rawMaterialsApi } from "../../api/rawMaterials";

const UNITS = ["kg", "g", "packets", "bottles", "jars", "units"];
const EMPTY_FORM = { name: "", barcode: "", unit: "packets", description: "" };
const EMPTY_RECIPE = { material: "", quantity_per_unit: "" };

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [allMaterials, setAllMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [recipeTarget, setRecipeTarget] = useState(null);
  const [newItem, setNewItem] = useState(EMPTY_RECIPE);

  const prodModal = useDisclosure();
  const recipeModal = useDisclosure();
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

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    prodModal.onOpen();
  }

  function openEdit(prod) {
    setEditing(prod);
    setForm({
      name: prod.name,
      barcode: prod.barcode || "",
      unit: prod.unit,
      description: prod.description,
    });
    prodModal.onOpen();
  }

  async function saveProduct() {
    setSaving(true);
    try {
      const payload = { ...form, barcode: form.barcode || null };
      if (editing) {
        await productsApi.update(editing.id, payload);
        toast({ title: "Product updated", status: "success", duration: 2000 });
      } else {
        await productsApi.create(payload);
        toast({ title: "Product created", status: "success", duration: 2000 });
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
      // Refresh so the modal shows updated recipe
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
          <Text color="gray.500">{products.length} finished products</Text>
        </Box>
        <Button leftIcon={<FiPlus />} colorScheme="spice" onClick={openAdd}>
          Add Product
        </Button>
      </Flex>

      {/* Table */}
      <Box bg="white" borderWidth="1px" borderColor="gray.200" borderRadius="xl" boxShadow="sm">
        <TableContainer>
          <Table variant="simple" size="sm">
            <Thead bg="gray.50">
              <Tr>
                <Th>Name</Th>
                <Th>Barcode</Th>
                <Th>Unit</Th>
                <Th isNumeric>In Stock</Th>
                <Th>Recipe</Th>
                <Th>Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {products.map((prod) => (
                <Tr key={prod.id} _hover={{ bg: "gray.50" }}>
                  <Td fontWeight="medium">{prod.name}</Td>
                  <Td color="gray.500" fontFamily="mono">{prod.barcode || "—"}</Td>
                  <Td>{prod.unit}</Td>
                  <Td isNumeric>{Number(prod.current_stock).toFixed(2)}</Td>
                  <Td>
                    <Badge colorScheme={prod.recipe.length > 0 ? "green" : "gray"}>
                      {prod.recipe.length} item{prod.recipe.length !== 1 ? "s" : ""}
                    </Badge>
                  </Td>
                  <Td>
                    <HStack spacing={1}>
                      <IconButton
                        icon={<FiBookOpen />}
                        size="xs"
                        variant="ghost"
                        colorScheme="blue"
                        title="Manage Recipe"
                        onClick={() => openRecipe(prod)}
                      />
                      <IconButton
                        icon={<FiEdit2 />}
                        size="xs"
                        variant="ghost"
                        onClick={() => openEdit(prod)}
                      />
                    </HStack>
                  </Td>
                </Tr>
              ))}
              {products.length === 0 && (
                <Tr>
                  <Td colSpan={6} textAlign="center" py={8} color="gray.400">
                    No products yet. Click "Add Product" to get started.
                  </Td>
                </Tr>
              )}
            </Tbody>
          </Table>
        </TableContainer>
      </Box>

      {/* Add / Edit Product Modal */}
      <Modal isOpen={prodModal.isOpen} onClose={prodModal.onClose} size="md">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>{editing ? "Edit Product" : "Add Product"}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Name</FormLabel>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Curry Powder Mix"
                />
              </FormControl>
              <FormControl>
                <FormLabel>Barcode</FormLabel>
                <Input
                  value={form.barcode}
                  onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
                  placeholder="e.g. SP-001"
                  fontFamily="mono"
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
            <Button variant="ghost" mr={3} onClick={prodModal.onClose}>Cancel</Button>
            <Button colorScheme="spice" isLoading={saving} onClick={saveProduct}>
              {editing ? "Save Changes" : "Create Product"}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Recipe / BOM Modal */}
      <Modal isOpen={recipeModal.isOpen} onClose={recipeModal.onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Recipe (BOM) — {recipeTarget?.name}</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack align="stretch" spacing={4}>
              {/* Current recipe items */}
              {recipeTarget?.recipe?.length === 0 ? (
                <Text color="gray.400" textAlign="center" py={2}>No recipe defined yet.</Text>
              ) : (
                <Table size="sm" variant="simple">
                  <Thead>
                    <Tr>
                      <Th>Material</Th>
                      <Th isNumeric>Qty per unit</Th>
                      <Th>Unit</Th>
                      <Th></Th>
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
              )}

              <Divider />

              {/* Add new item */}
              <Text fontWeight="semibold" fontSize="sm">Add Ingredient</Text>
              <HStack align="flex-end">
                <FormControl flex={2}>
                  <FormLabel fontSize="xs">Material</FormLabel>
                  <Select
                    size="sm"
                    value={newItem.material}
                    onChange={(e) => setNewItem((i) => ({ ...i, material: e.target.value }))}
                    placeholder="Select material"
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
                    <NumberInputField placeholder="0" />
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
