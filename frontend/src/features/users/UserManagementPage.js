import { useState, useEffect, useRef } from "react";
import {
  Box, Flex, VStack, HStack, Text, Icon, IconButton,
  Avatar, Button, Input, FormControl, FormLabel, FormErrorMessage,
  Select, Badge, Tooltip, useDisclosure, Spinner,
  Table, Thead, Tbody, Tr, Th, Td,
  Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton,
  AlertDialog, AlertDialogOverlay, AlertDialogContent,
  AlertDialogHeader, AlertDialogBody, AlertDialogFooter,
  InputGroup, InputRightElement, SimpleGrid, Stat,
  StatLabel, StatNumber,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiUsers, FiPlus, FiEdit3, FiTrash2, FiCheckCircle,
  FiSlash, FiSave, FiEye, FiEyeOff, FiShield, FiX,
  FiUserCheck, FiUserX, FiSearch,
} from "react-icons/fi";
import {
  getUsers, createUser, updateUser, deleteUser,
} from "../../api/auth";
import PageHeader from "../../components/PageHeader";
import ConfirmDialog from "../../components/ConfirmDialog";

const ROLE_OPTIONS  = ["Production Staff", "Order Manager"];
const ROLE_COLORS   = { Admin: "green", "Production Staff": "blue", "Order Manager": "orange" };
const BLANK_FORM    = { first_name: "", last_name: "", username: "", email: "", password: "", role: "Production Staff" };

const PERMISSIONS_MATRIX = [
  { feature: "Dashboard",       admin: true,  production: true,  order: true  },
  { feature: "Raw Materials",   admin: true,  production: true,  order: false },
  { feature: "Production",      admin: true,  production: true,  order: false },
  { feature: "Products",        admin: true,  production: true,  order: false },
  { feature: "Suppliers",       admin: true,  production: false, order: false },
  { feature: "Predictions",     admin: true,  production: true,  order: false },
  { feature: "Orders",          admin: true,  production: false, order: true  },
  { feature: "Reports",         admin: true,  production: false, order: false },
  { feature: "Notifications",   admin: true,  production: true,  order: true  },
  { feature: "SMS Alerts",      admin: true,  production: true,  order: false },
  { feature: "Settings",        admin: true,  production: true,  order: true  },
  { feature: "User Management", admin: true,  production: false, order: false },
];

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon, colorScheme = "blue", helpText }) {
  const colors = {
    blue:   { bg: "blue.50",   icon: "blue.500",   text: "blue.700"   },
    green:  { bg: "green.50",  icon: "green.500",  text: "green.700"  },
    orange: { bg: "orange.50", icon: "orange.500", text: "orange.700" },
    purple: { bg: "purple.50", icon: "purple.500", text: "purple.700" },
    red:    { bg: "red.50",    icon: "red.500",    text: "red.700"    },
  }[colorScheme] || { bg: "gray.50", icon: "gray.500", text: "gray.700" };

  return (
    <Box bg="white" borderRadius="16px" border="1px solid" borderColor="gray.100"
      p={5} boxShadow="0 1px 8px rgba(0,0,0,.06)">
      <Flex align="center" justify="space-between" mb={3}>
        <Flex w="38px" h="38px" borderRadius="10px" bg={colors.bg}
          align="center" justify="center">
          <Icon as={icon} color={colors.icon} fontSize="17px" />
        </Flex>
        {helpText && (
          <Badge colorScheme={colorScheme} borderRadius="full" fontSize="9px" px={2}>
            {helpText}
          </Badge>
        )}
      </Flex>
      <Stat>
        <StatNumber fontSize="26px" fontWeight="800" color="#0F172A" lineHeight="1">
          {value}
        </StatNumber>
        <StatLabel fontSize="12px" fontWeight="500" color="#64748B" mt={1}>
          {label}
        </StatLabel>
      </Stat>
    </Box>
  );
}

// ── Section card ──────────────────────────────────────────────────────────────
function SectionCard({ title, icon, children, action }) {
  return (
    <Box bg="white" borderRadius="16px" border="1px solid" borderColor="gray.100"
      overflow="hidden" boxShadow="0 1px 8px rgba(0,0,0,.06)">
      <Flex align="center" justify="space-between" px={6} py={4}
        borderBottom="1px solid" borderColor="gray.50" bg="gray.50">
        <HStack spacing={3}>
          <Flex w="34px" h="34px" borderRadius="10px" bg="blue.50"
            align="center" justify="center">
            <Icon as={icon} color="blue.500" fontSize="16px" />
          </Flex>
          <Text fontWeight="700" fontSize="sm" color="#1E293B">{title}</Text>
        </HStack>
        {action}
      </Flex>
      <Box px={6} py={5}>{children}</Box>
    </Box>
  );
}

// ── User form modal ───────────────────────────────────────────────────────────
function UserFormModal({ isOpen, onClose, editUser, onSaved }) {
  const toast         = useToast();
  const confirmDisc   = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const [form, setForm]   = useState(BLANK_FORM);
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editUser);

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }

  useEffect(() => {
    if (isOpen) {
      setErrors({});
      setShowPw(false);
      setForm(isEdit
        ? { first_name: editUser.first_name || "", last_name: editUser.last_name || "",
            username: editUser.username, email: editUser.email || "",
            password: "", role: editUser.role }
        : BLANK_FORM);
    }
  }, [isOpen, isEdit, editUser]);

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: "" }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = { ...form };
      if (isEdit && !payload.password) delete payload.password;
      const saved = isEdit
        ? await updateUser(editUser.id, payload)
        : await createUser(payload);
      onSaved(saved, isEdit);
      toast({ title: isEdit ? "User updated" : "User created", status: "success", duration: 3000, isClosable: true });
      onClose();
    } catch (err) {
      const data = err?.response?.data;
      if (data && typeof data === "object") setErrors(data);
      else toast({ title: data?.error || "Save failed", status: "error", duration: 3000 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" isCentered>
      <ModalOverlay bg="blackAlpha.400" backdropFilter="blur(4px)" />
      <ModalContent borderRadius="16px" mx={4}>
        <ModalHeader fontSize="md" fontWeight="700" color="#1E293B" pb={2}>
          {isEdit ? "Edit User" : "Create New User"}
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={4}>
          <VStack spacing={4} onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              askConfirm(
                isEdit ? "Save Changes" : "Create User",
                isEdit
                  ? `Save changes to ${form.first_name || form.username || "this user"}?`
                  : `Create new user "${form.username}" as ${form.role}?`,
                handleSave,
                isEdit ? "Save Changes" : "Create User",
                "blue"
              );
            }
          }}>
            <HStack w="full" spacing={3}>
              <FormControl isInvalid={!!errors.first_name}>
                <FormLabel fontSize="xs" fontWeight="600" color="#475569">First Name</FormLabel>
                <Input size="sm" borderRadius="8px" value={form.first_name}
                  onChange={(e) => set("first_name", e.target.value)} placeholder="First name" />
                <FormErrorMessage fontSize="xs">{errors.first_name}</FormErrorMessage>
              </FormControl>
              <FormControl isInvalid={!!errors.last_name}>
                <FormLabel fontSize="xs" fontWeight="600" color="#475569">Last Name</FormLabel>
                <Input size="sm" borderRadius="8px" value={form.last_name}
                  onChange={(e) => set("last_name", e.target.value)} placeholder="Last name" />
                <FormErrorMessage fontSize="xs">{errors.last_name}</FormErrorMessage>
              </FormControl>
            </HStack>

            {!isEdit && (
              <FormControl isInvalid={!!errors.username}>
                <FormLabel fontSize="xs" fontWeight="600" color="#475569">Username</FormLabel>
                <Input size="sm" borderRadius="8px" value={form.username}
                  onChange={(e) => set("username", e.target.value)} placeholder="e.g. john_smith" />
                <FormErrorMessage fontSize="xs">{errors.username}</FormErrorMessage>
              </FormControl>
            )}

            <FormControl isInvalid={!!errors.email}>
              <FormLabel fontSize="xs" fontWeight="600" color="#475569">Email</FormLabel>
              <Input size="sm" borderRadius="8px" type="email" value={form.email}
                onChange={(e) => set("email", e.target.value)} placeholder="user@example.com" />
              <FormErrorMessage fontSize="xs">{errors.email}</FormErrorMessage>
            </FormControl>

            <FormControl isInvalid={!!errors.password}>
              <FormLabel fontSize="xs" fontWeight="600" color="#475569">
                {isEdit ? "New Password (leave blank to keep current)" : "Password"}
              </FormLabel>
              <InputGroup size="sm">
                <Input borderRadius="8px" type={showPw ? "text" : "password"} value={form.password}
                  onChange={(e) => set("password", e.target.value)}
                  placeholder={isEdit ? "Leave blank to keep unchanged" : "Min 8 chars, upper, number, symbol"} />
                <InputRightElement>
                  <IconButton size="xs" variant="ghost" icon={showPw ? <FiEyeOff /> : <FiEye />}
                    onClick={() => setShowPw((s) => !s)} aria-label="toggle" color="gray.400" />
                </InputRightElement>
              </InputGroup>
              <FormErrorMessage fontSize="xs">{errors.password}</FormErrorMessage>
            </FormControl>

            <FormControl isInvalid={!!errors.role}>
              <FormLabel fontSize="xs" fontWeight="600" color="#475569">Role / Position</FormLabel>
              <Select size="sm" borderRadius="8px" value={form.role}
                onChange={(e) => set("role", e.target.value)}>
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </Select>
              <FormErrorMessage fontSize="xs">{errors.role}</FormErrorMessage>
            </FormControl>
          </VStack>
        </ModalBody>
        <ModalFooter pt={2} gap={2}>
          <Button size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" colorScheme="spice" leftIcon={<FiSave />}
            isLoading={saving} loadingText="Saving…"
            onClick={() => askConfirm(
              isEdit ? "Save Changes" : "Create User",
              isEdit
                ? `Save changes to ${form.first_name || form.username || "this user"}?`
                : `Create new user "${form.username}" as ${form.role}?`,
              handleSave,
              isEdit ? "Save Changes" : "Create User",
              "blue"
            )}>
            {isEdit ? "Save Changes" : "Create User"}
          </Button>
        </ModalFooter>
      </ModalContent>
      <ConfirmDialog
        isOpen={confirmDisc.isOpen}
        onClose={confirmDisc.onClose}
        onConfirm={runConfirm}
        title={confirmState?.title}
        body={confirmState?.body}
        confirmLabel={confirmState?.label}
        colorScheme={confirmState?.scheme}
        isLoading={saving}
      />
    </Modal>
  );
}

// ── Delete user dialog ────────────────────────────────────────────────────────
function DeleteUserDialog({ user: targetUser, isOpen, onClose, onDeleted }) {
  const toast     = useToast();
  const cancelRef = useRef();
  const [busy, setBusy] = useState(false);

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteUser(targetUser.id);
      onDeleted(targetUser.id);
      toast({ title: `User '${targetUser.username}' deleted`, status: "info", duration: 3000, isClosable: true });
      onClose();
    } catch (err) {
      toast({ title: err?.response?.data?.error || "Delete failed", status: "error", duration: 3000 });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog isOpen={isOpen} leastDestructiveRef={cancelRef} onClose={onClose} isCentered>
      <AlertDialogOverlay bg="blackAlpha.400" backdropFilter="blur(4px)" />
      <AlertDialogContent borderRadius="16px" mx={4}>
        <AlertDialogHeader fontSize="md" fontWeight="700" color="#1E293B">Delete User</AlertDialogHeader>
        <AlertDialogBody fontSize="sm" color="#475569">
          Are you sure you want to permanently delete{" "}
          <Text as="strong" color="#1E293B">{targetUser?.name || targetUser?.username}</Text>?
          This cannot be undone and all their activity logs will be removed.
        </AlertDialogBody>
        <AlertDialogFooter gap={2}>
          <Button ref={cancelRef} size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button size="sm" colorScheme="red" leftIcon={<FiTrash2 />}
            isLoading={busy} loadingText="Deleting…" onClick={handleDelete}>
            Delete
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function UserManagementPage() {
  const toast = useToast();

  const { isOpen: isFormOpen,   onOpen: openForm,   onClose: closeForm   } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: openDelete, onClose: closeDelete } = useDisclosure();

  const [users, setUsers]             = useState([]);
  const [loading, setLoading]         = useState(true);
  const [editTarget, setEditTarget]   = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving]           = useState({});
  const [search, setSearch]           = useState("");

  useEffect(() => {
    getUsers()
      .then(setUsers)
      .catch(() => toast({ title: "Failed to load users", status: "error", duration: 3000 }))
      .finally(() => setLoading(false));
  }, [toast]);

  const quickPatch = async (id, data, label) => {
    setSaving((s) => ({ ...s, [id]: true }));
    try {
      const updated = await updateUser(id, data);
      setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
      toast({ title: label, status: "success", duration: 2000, isClosable: true });
    } catch (err) {
      toast({ title: err?.response?.data?.error || "Update failed", status: "error", duration: 3000 });
    } finally {
      setSaving((s) => ({ ...s, [id]: false }));
    }
  };

  const handleFormSaved = (saved, isEdit) => {
    if (isEdit) setUsers((prev) => prev.map((u) => (u.id === saved.id ? saved : u)));
    else        setUsers((prev) => [...prev, saved]);
  };

  const openEditModal   = (u) => { setEditTarget(u);   openForm();   };
  const openCreateModal = ()  => { setEditTarget(null); openForm();   };
  const openDeleteDialog = (u) => { setDeleteTarget(u); openDelete(); };

  const filtered = users.filter((u) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.username?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    );
  });

  const totalActive  = users.filter((u) => u.is_active).length;
  const totalLocked  = users.filter((u) => u.locked_until && new Date(u.locked_until) > new Date()).length;
  const byRole = ROLE_OPTIONS.reduce((acc, r) => {
    acc[r] = users.filter((u) => u.role === r).length;
    return acc;
  }, {});

  return (
    <Box maxW="1100px" mx="auto">
      <PageHeader
        icon={FiUsers}
        title="User Management"
        description="Create, edit, and manage system user accounts and role assignments"
      />

      {/* Stats */}
      <SimpleGrid columns={{ base: 2, md: 5 }} spacing={4} mb={6}>
        <StatCard label="Total Users"       value={users.length}    icon={FiUsers}     colorScheme="blue" />
        <StatCard label="Active"            value={totalActive}     icon={FiUserCheck} colorScheme="green" />
        <StatCard label="Locked"            value={totalLocked}     icon={FiUserX}     colorScheme="red"  helpText={totalLocked > 0 ? "Needs action" : undefined} />
        <StatCard label="Admins"            value={byRole["Admin"] || 0}            icon={FiShield}    colorScheme="purple" />
        <StatCard label="Production Staff"  value={byRole["Production Staff"] || 0} icon={FiUsers}     colorScheme="blue" />
      </SimpleGrid>

      {/* User list */}
      <VStack spacing={5} align="stretch">
        <SectionCard
          title={`Users (${filtered.length})`}
          icon={FiUsers}
          action={
            <HStack spacing={2}>
              <InputGroup size="xs" w="180px">
                <Input
                  placeholder="Search users…"
                  borderRadius="8px"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  pr="28px"
                />
                <InputRightElement pointerEvents="none">
                  <Icon as={FiSearch} color="gray.400" fontSize="11px" />
                </InputRightElement>
              </InputGroup>
              <Button size="xs" colorScheme="spice" leftIcon={<FiPlus />}
                borderRadius="8px" onClick={openCreateModal}>
                New User
              </Button>
            </HStack>
          }
        >
          {loading ? (
            <Flex justify="center" py={10}><Spinner color="blue.400" /></Flex>
          ) : filtered.length === 0 ? (
            <Flex justify="center" py={8} color="gray.400" fontSize="sm">
              {search ? "No users match your search." : "No users found."}
            </Flex>
          ) : (
            <Box overflowX="auto">
              <Table size="sm" variant="simple">
                <Thead>
                  <Tr>
                    <Th>User</Th>
                    <Th>Role / Position</Th>
                    <Th>Status</Th>
                    <Th>MFA</Th>
                    <Th>Joined</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filtered.map((u) => {
                    const isLocked = u.locked_until && new Date(u.locked_until) > new Date();
                    return (
                      <Tr key={u.id} opacity={saving[u.id] ? 0.4 : 1}
                        transition="opacity .15s" _hover={{ bg: "gray.50" }}>
                        <Td>
                          <HStack spacing={3}>
                            <Avatar size="xs" name={u.name} />
                            <Box>
                              <Text fontSize="sm" fontWeight="600" color="#1E293B" lineHeight="1.2">
                                {u.name}
                              </Text>
                              <Text fontSize="10px" color="gray.400">
                                {u.username} · {u.email}
                              </Text>
                            </Box>
                          </HStack>
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={ROLE_COLORS[u.role] || "gray"}
                            borderRadius="full" fontSize="9px" px={2}
                          >
                            {u.role}
                          </Badge>
                        </Td>
                        <Td>
                          {isLocked ? (
                            <Tooltip label="Click to unlock" fontSize="xs">
                              <Badge colorScheme="red" borderRadius="full" fontSize="9px"
                                cursor="pointer"
                                onClick={() => quickPatch(u.id, { unlock: true }, "Account unlocked")}>
                                Locked
                              </Badge>
                            </Tooltip>
                          ) : u.is_active ? (
                            <Badge colorScheme="green" borderRadius="full" fontSize="9px">Active</Badge>
                          ) : (
                            <Badge colorScheme="orange" borderRadius="full" fontSize="9px">Pending Approval</Badge>
                          )}
                        </Td>
                        <Td>
                          <Badge
                            colorScheme={u.mfa_enabled ? "purple" : "gray"}
                            borderRadius="full" fontSize="9px"
                          >
                            {u.mfa_enabled ? "On" : "Off"}
                          </Badge>
                        </Td>
                        <Td>
                          <Text fontSize="xs" color="gray.400">
                            {u.date_joined
                              ? new Date(u.date_joined).toLocaleDateString("en-US",
                                  { month: "short", day: "numeric", year: "numeric" })
                              : "—"}
                          </Text>
                        </Td>
                        <Td>
                          <HStack spacing={1}>
                            <Tooltip label="Edit user" fontSize="xs">
                              <IconButton size="xs" variant="ghost" colorScheme="blue"
                                icon={<FiEdit3 />} aria-label="Edit"
                                onClick={() => openEditModal(u)} />
                            </Tooltip>
                            <Tooltip label={u.is_active ? "Deactivate" : "Activate"} fontSize="xs">
                              <IconButton size="xs" variant="ghost"
                                colorScheme={u.is_active ? "orange" : "green"}
                                icon={u.is_active ? <FiSlash /> : <FiCheckCircle />}
                                aria-label={u.is_active ? "Deactivate" : "Activate"}
                                isLoading={saving[u.id]}
                                onClick={() => quickPatch(
                                  u.id,
                                  { is_active: !u.is_active },
                                  u.is_active ? "User deactivated" : "User activated"
                                )} />
                            </Tooltip>
                            <Tooltip label="Delete user" fontSize="xs">
                              <IconButton size="xs" variant="ghost" colorScheme="red"
                                icon={<FiTrash2 />} aria-label="Delete"
                                onClick={() => openDeleteDialog(u)} />
                            </Tooltip>
                          </HStack>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>
          )}
        </SectionCard>

        {/* Role permissions matrix */}
        <SectionCard title="Role Permissions" icon={FiShield}>
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <Th>Feature</Th>
                  <Th textAlign="center"><Badge colorScheme="green">Admin</Badge></Th>
                  <Th textAlign="center"><Badge colorScheme="blue">Production Staff</Badge></Th>
                  <Th textAlign="center"><Badge colorScheme="orange">Order Manager</Badge></Th>
                </Tr>
              </Thead>
              <Tbody>
                {PERMISSIONS_MATRIX.map(({ feature, admin, production, order }) => (
                  <Tr key={feature} _hover={{ bg: "gray.50" }}>
                    <Td fontSize="sm" color="#1E293B" fontWeight="500">{feature}</Td>
                    {[admin, production, order].map((allowed, i) => (
                      <Td key={i} textAlign="center">
                        <Icon
                          as={allowed ? FiCheckCircle : FiX}
                          color={allowed ? "green.500" : "gray.300"}
                          boxSize="14px"
                        />
                      </Td>
                    ))}
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </Box>
        </SectionCard>
      </VStack>

      {/* Modals */}
      <UserFormModal
        isOpen={isFormOpen}
        onClose={closeForm}
        editUser={editTarget}
        onSaved={handleFormSaved}
      />
      {deleteTarget && (
        <DeleteUserDialog
          user={deleteTarget}
          isOpen={isDeleteOpen}
          onClose={closeDelete}
          onDeleted={(id) => setUsers((prev) => prev.filter((u) => u.id !== id))}
        />
      )}
    </Box>
  );
}
