import { useState, useRef } from "react";
import {
  Box, Flex, VStack, HStack, Text, Heading, Avatar, AvatarBadge,
  Button, Input, FormControl, FormLabel, FormErrorMessage,
  Tab, Tabs, TabList, TabPanels, TabPanel,
  Badge, Divider, Switch, Select,
  Icon, IconButton, Tooltip, useToast,
  SimpleGrid, Stat, StatLabel, StatNumber, StatHelpText,
  Progress, Card, CardBody, CardHeader,
  Alert, AlertIcon, AlertDescription,
  Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton, useDisclosure,
  InputGroup, InputRightElement,
} from "@chakra-ui/react";
import {
  FiUser, FiMail, FiShield, FiBell, FiInfo,
  FiEdit3, FiSave, FiEye, FiEyeOff, FiKey,
  FiCheckCircle, FiAlertTriangle, FiClock,
  FiCpu, FiDatabase, FiCode, FiActivity,
} from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { useAuth } from "../../context/AuthContext";
import { updateProfile, changePassword } from "../../api/auth";

// ── Role config ──────────────────────────────────────────────────────────────
const ROLE_META = {
  "Admin": {
    color: "green",
    bg: "#4CAF1A",
    description: "Full system access — inventory, predictions, reports, settings.",
    permissions: ["Inventory Management", "Production Control", "Supplier Portal", "AI Predictions", "Reports & Analytics", "System Settings"],
  },
  "Production Staff": {
    color: "blue",
    bg: "#3F51B5",
    description: "Operations access — raw materials, production batches, products.",
    permissions: ["Raw Materials", "Production Batches", "Product Catalog", "Notifications"],
  },
  "Order Manager": {
    color: "orange",
    bg: "#FB8C00",
    description: "Commerce access — orders and product catalog.",
    permissions: ["Order Management", "Product Catalog"],
  },
};

// ── Section card ─────────────────────────────────────────────────────────────
function SectionCard({ title, icon, children, action }) {
  return (
    <Box
      bg="white"
      borderRadius="16px"
      border="1px solid"
      borderColor="gray.100"
      overflow="hidden"
      boxShadow="0 1px 8px rgba(0,0,0,.06)"
    >
      <Flex
        align="center"
        justify="space-between"
        px={6}
        py={4}
        borderBottom="1px solid"
        borderColor="gray.50"
        bg="gray.50"
      >
        <HStack spacing={3}>
          <Flex
            w="34px" h="34px"
            borderRadius="10px"
            bg="blue.50"
            align="center"
            justify="center"
          >
            <Icon as={icon} color="blue.500" fontSize="16px" />
          </Flex>
          <Text fontWeight="700" fontSize="sm" color="#1E293B">{title}</Text>
        </HStack>
        {action}
      </Flex>
      <Box px={6} py={5}>
        {children}
      </Box>
    </Box>
  );
}

// ── Info row ─────────────────────────────────────────────────────────────────
function InfoRow({ label, value, badge }) {
  return (
    <Flex
      align={{ base: "flex-start", sm: "center" }}
      justify="space-between"
      direction={{ base: "column", sm: "row" }}
      py={3}
      borderBottom="1px solid"
      borderColor="gray.50"
      gap={1}
      _last={{ borderBottom: "none" }}
    >
      <Text fontSize="sm" color="gray.500" minW="140px">{label}</Text>
      {badge || <Text fontSize="sm" fontWeight="600" color="#1E293B">{value || "—"}</Text>}
    </Flex>
  );
}

// ── Password field ────────────────────────────────────────────────────────────
function PasswordField({ label, value, onChange, error, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <FormControl isInvalid={!!error}>
      <FormLabel fontSize="sm" fontWeight="600" color="#475569">{label}</FormLabel>
      <InputGroup>
        <Input
          type={show ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          borderRadius="10px"
          fontSize="sm"
          pr="44px"
        />
        <InputRightElement>
          <IconButton
            variant="ghost"
            size="xs"
            icon={show ? <FiEyeOff /> : <FiEye />}
            onClick={() => setShow((s) => !s)}
            aria-label="Toggle"
            color="gray.400"
            _hover={{ color: "gray.600" }}
          />
        </InputRightElement>
      </InputGroup>
      {error && <FormErrorMessage fontSize="xs">{error}</FormErrorMessage>}
    </FormControl>
  );
}

// ── Profile tab ──────────────────────────────────────────────────────────────
function ProfileTab({ user }) {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [form, setForm] = useState({
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    email: user.email || "",
  });
  const [saving, setSaving] = useState(false);

  const roleMeta = ROLE_META[user.role] || ROLE_META["Production Staff"];
  const joined = user.date_joined
    ? new Date(user.date_joined).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
    : "N/A";

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile(form);
      toast({ title: "Profile updated", status: "success", duration: 3000, isClosable: true, borderRadius: "10px" });
      onClose();
    } catch {
      toast({ title: "Update failed", description: "Please try again.", status: "error", duration: 4000, isClosable: true, borderRadius: "10px" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack spacing={5} align="stretch">
      {/* Avatar hero */}
      <Box
        bg="linear-gradient(135deg, #001840 0%, #002B6B 50%, #003580 100%)"
        borderRadius="16px"
        p={8}
        position="relative"
        overflow="hidden"
      >
        {/* Decorative circles */}
        <Box position="absolute" top="-20px" right="-20px" w="120px" h="120px"
          borderRadius="full" bg="whiteAlpha.50" />
        <Box position="absolute" bottom="-30px" right="60px" w="80px" h="80px"
          borderRadius="full" bg="whiteAlpha.50" />

        <Flex align="center" gap={6} position="relative" zIndex={1}
          direction={{ base: "column", sm: "row" }} textAlign={{ base: "center", sm: "left" }}>
          <Avatar
            name={user.name}
            size="xl"
            bg={roleMeta.bg}
            color="white"
            fontSize="2xl"
            fontWeight="800"
            border="4px solid"
            borderColor="whiteAlpha.300"
            boxShadow="0 8px 32px rgba(0,0,0,.3)"
          >
            <AvatarBadge boxSize="22px" bg="green.400" border="3px solid #001840" />
          </Avatar>
          <Box>
            <Heading size="lg" color="white" fontWeight="800">{user.name}</Heading>
            <Text color="whiteAlpha.600" fontSize="sm" mt={1}>@{user.username}</Text>
            <HStack mt={3} spacing={2} justify={{ base: "center", sm: "flex-start" }}>
              <Badge
                bg={roleMeta.bg}
                color="white"
                px={3} py={1}
                borderRadius="full"
                fontSize="xs"
                fontWeight="700"
              >
                {user.role}
              </Badge>
              <Badge
                bg="whiteAlpha.200"
                color="white"
                px={3} py={1}
                borderRadius="full"
                fontSize="xs"
              >
                Active
              </Badge>
            </HStack>
          </Box>
          <Button
            ml={{ base: 0, sm: "auto" }}
            leftIcon={<FiEdit3 />}
            variant="outline"
            size="sm"
            color="white"
            borderColor="whiteAlpha.400"
            _hover={{ bg: "whiteAlpha.200" }}
            onClick={onOpen}
          >
            Edit Profile
          </Button>
        </Flex>
      </Box>

      {/* Info grid */}
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        <SectionCard title="Account Information" icon={FiUser}>
          <InfoRow label="Full Name" value={user.name} />
          <InfoRow label="Username" value={user.username} />
          <InfoRow label="Email" value={user.email || "Not set"} />
          <InfoRow label="Member Since" value={joined} />
        </SectionCard>

        <SectionCard title="Role & Permissions" icon={FiShield}>
          <Text fontSize="sm" color="gray.500" mb={4}>{roleMeta.description}</Text>
          <VStack align="stretch" spacing={2}>
            {roleMeta.permissions.map((p) => (
              <HStack key={p} spacing={2}>
                <Icon as={FiCheckCircle} color="green.500" fontSize="13px" />
                <Text fontSize="sm" color="#1E293B">{p}</Text>
              </HStack>
            ))}
          </VStack>
        </SectionCard>
      </SimpleGrid>

      {/* Edit modal */}
      <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent borderRadius="16px" overflow="hidden">
          <ModalHeader
            bg="linear-gradient(135deg, #001840, #002B6B)"
            color="white"
            fontSize="md"
            fontWeight="700"
          >
            Edit Profile
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            <VStack spacing={4}>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="#475569">First Name</FormLabel>
                <Input
                  value={form.first_name}
                  onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                  borderRadius="10px"
                  fontSize="sm"
                />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="#475569">Last Name</FormLabel>
                <Input
                  value={form.last_name}
                  onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                  borderRadius="10px"
                  fontSize="sm"
                />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="#475569">Email</FormLabel>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  borderRadius="10px"
                  fontSize="sm"
                />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor="gray.100">
            <Button variant="ghost" onClick={onClose} size="sm">Cancel</Button>
            <Button
              colorScheme="spice"
              size="sm"
              leftIcon={<FiSave />}
              onClick={handleSave}
              isLoading={saving}
            >
              Save Changes
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </VStack>
  );
}

// ── Security tab ─────────────────────────────────────────────────────────────
function SecurityTab() {
  const toast = useToast();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const validate = () => {
    const e = {};
    if (!form.current) e.current = "Current password is required.";
    if (!form.next || form.next.length < 8) e.next = "At least 8 characters required.";
    if (form.next !== form.confirm) e.confirm = "Passwords do not match.";
    return e;
  };

  const handleSubmit = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setSaving(true);
    try {
      await changePassword({ current_password: form.current, new_password: form.next });
      toast({
        title: "Password changed",
        description: "Your password has been updated successfully.",
        status: "success",
        duration: 4000,
        isClosable: true,
        borderRadius: "10px",
      });
      setForm({ current: "", next: "", confirm: "" });
    } catch (err) {
      const msg = err?.response?.data?.error || "Incorrect current password.";
      setErrors({ current: msg });
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack spacing={5} align="stretch">
      <SectionCard title="Change Password" icon={FiKey}>
        <Alert status="info" borderRadius="10px" mb={5} fontSize="sm">
          <AlertIcon />
          <AlertDescription>
            Use a strong password with at least 8 characters, including numbers and symbols.
          </AlertDescription>
        </Alert>
        <VStack spacing={4} maxW="420px">
          <PasswordField
            label="Current Password"
            value={form.current}
            onChange={(e) => setForm({ ...form, current: e.target.value })}
            error={errors.current}
            placeholder="Enter current password"
          />
          <PasswordField
            label="New Password"
            value={form.next}
            onChange={(e) => setForm({ ...form, next: e.target.value })}
            error={errors.next}
            placeholder="At least 8 characters"
          />
          <PasswordField
            label="Confirm New Password"
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            error={errors.confirm}
            placeholder="Repeat new password"
          />

          {/* Strength bar */}
          {form.next && (
            <Box w="full">
              <Text fontSize="xs" color="gray.500" mb={1}>Password strength</Text>
              <Progress
                value={
                  form.next.length >= 12 && /[^a-zA-Z0-9]/.test(form.next) ? 100
                  : form.next.length >= 8 ? 60
                  : 30
                }
                colorScheme={
                  form.next.length >= 12 && /[^a-zA-Z0-9]/.test(form.next) ? "green"
                  : form.next.length >= 8 ? "orange"
                  : "red"
                }
                borderRadius="full"
                size="sm"
              />
              <Text fontSize="xs" color="gray.400" mt={1}>
                {form.next.length >= 12 && /[^a-zA-Z0-9]/.test(form.next) ? "Strong"
                  : form.next.length >= 8 ? "Moderate — add symbols to strengthen"
                  : "Too short"}
              </Text>
            </Box>
          )}

          <Button
            colorScheme="spice"
            leftIcon={<FiSave />}
            onClick={handleSubmit}
            isLoading={saving}
            loadingText="Updating..."
            alignSelf="flex-start"
          >
            Update Password
          </Button>
        </VStack>
      </SectionCard>

      <SectionCard title="Active Sessions" icon={FiActivity}>
        <Flex
          align="center"
          justify="space-between"
          p={4}
          bg="green.50"
          borderRadius="12px"
          border="1px solid"
          borderColor="green.100"
        >
          <HStack spacing={3}>
            <Icon as={FiCheckCircle} color="green.500" />
            <Box>
              <Text fontSize="sm" fontWeight="600" color="#1E293B">Current Session</Text>
              <Text fontSize="xs" color="gray.400">This browser — Active now</Text>
            </Box>
          </HStack>
          <Badge colorScheme="green" borderRadius="full">Active</Badge>
        </Flex>
      </SectionCard>
    </VStack>
  );
}

// ── Preferences tab ───────────────────────────────────────────────────────────
function PreferencesTab() {
  const toast = useToast();
  const [prefs, setPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("spice_prefs") || "{}");
    } catch { return {}; }
  });

  const set = (key, val) => {
    const updated = { ...prefs, [key]: val };
    setPrefs(updated);
    localStorage.setItem("spice_prefs", JSON.stringify(updated));
    toast({ title: "Preference saved", status: "success", duration: 1500, position: "bottom-right", isClosable: true });
  };

  const PREFS = [
    {
      key: "notif_low_stock",
      label: "Low Stock Alerts",
      description: "Show notifications when raw materials fall below reorder level.",
      default: true,
    },
    {
      key: "notif_order_updates",
      label: "Order Status Updates",
      description: "Notify when order statuses change.",
      default: true,
    },
    {
      key: "notif_predictions",
      label: "Prediction Alerts",
      description: "Alert when demand predictions are ready.",
      default: false,
    },
    {
      key: "compact_tables",
      label: "Compact Table View",
      description: "Use smaller row height in data tables.",
      default: false,
    },
  ];

  return (
    <VStack spacing={5} align="stretch">
      <SectionCard title="Notifications" icon={FiBell}>
        <VStack align="stretch" spacing={0} divider={<Divider />}>
          {PREFS.filter((p) => p.key.startsWith("notif_")).map((pref) => (
            <Flex key={pref.key} align="center" justify="space-between" py={4}>
              <Box>
                <Text fontSize="sm" fontWeight="600" color="#1E293B">{pref.label}</Text>
                <Text fontSize="xs" color="gray.400" mt="2px">{pref.description}</Text>
              </Box>
              <Switch
                colorScheme="spice"
                isChecked={prefs[pref.key] ?? pref.default}
                onChange={(e) => set(pref.key, e.target.checked)}
                size="md"
              />
            </Flex>
          ))}
        </VStack>
      </SectionCard>

      <SectionCard title="Display" icon={FiInfo}>
        <VStack align="stretch" spacing={0} divider={<Divider />}>
          {PREFS.filter((p) => !p.key.startsWith("notif_")).map((pref) => (
            <Flex key={pref.key} align="center" justify="space-between" py={4}>
              <Box>
                <Text fontSize="sm" fontWeight="600" color="#1E293B">{pref.label}</Text>
                <Text fontSize="xs" color="gray.400" mt="2px">{pref.description}</Text>
              </Box>
              <Switch
                colorScheme="spice"
                isChecked={prefs[pref.key] ?? pref.default}
                onChange={(e) => set(pref.key, e.target.checked)}
                size="md"
              />
            </Flex>
          ))}
        </VStack>
      </SectionCard>
    </VStack>
  );
}

// ── About tab ─────────────────────────────────────────────────────────────────
function AboutTab() {
  const STACK = [
    { icon: FiCode,     label: "Frontend",  value: "React 18 · Chakra UI v2 · Recharts" },
    { icon: FiDatabase, label: "Backend",   value: "Django 4.2 · Django REST Framework · PostgreSQL" },
    { icon: FiCpu,      label: "ML Engine", value: "LightGBM · EWMA · Gemini AI blend" },
    { icon: FiShield,   label: "Auth",      value: "JWT (SimpleJWT) · Role-based access control" },
    { icon: FiActivity, label: "Tasks",     value: "Celery · Redis · Twilio SMS" },
  ];

  return (
    <VStack spacing={5} align="stretch">
      {/* Brand card */}
      <Box
        bg="linear-gradient(135deg, #001840 0%, #002B6B 60%, #003580 100%)"
        borderRadius="16px"
        p={8}
        textAlign="center"
        position="relative"
        overflow="hidden"
      >
        <Box position="absolute" top="-30px" left="-30px" w="120px" h="120px"
          borderRadius="full" bg="whiteAlpha.50" />
        <Box position="absolute" bottom="-20px" right="-20px" w="100px" h="100px"
          borderRadius="full" bg="whiteAlpha.50" />

        <Flex justify="center" mb={4}>
          <Flex
            w="72px" h="72px"
            borderRadius="20px"
            bg="rgba(76,175,26,.25)"
            border="2px solid rgba(76,175,26,.4)"
            align="center"
            justify="center"
            boxShadow="0 8px 32px rgba(0,0,0,.3)"
          >
            <Icon as={GiHotSpices} boxSize={9} color="#4CAF1A" />
          </Flex>
        </Flex>
        <Heading size="md" color="white" fontWeight="800">
          Integrated Spice Operations System
        </Heading>
        <Text color="whiteAlpha.600" fontSize="sm" mt={1}>
          Paradise Spices &amp; Herbs (Pvt) Ltd
        </Text>
        <HStack justify="center" mt={4} spacing={3}>
          <Badge bg="rgba(76,175,26,.3)" color="white" px={3} py={1} borderRadius="full">
            Version 1.0
          </Badge>
          <Badge bg="rgba(212,165,58,.3)" color="white" px={3} py={1} borderRadius="full">
            Sprint 5
          </Badge>
        </HStack>
      </Box>

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        <SectionCard title="Technology Stack" icon={FiCpu}>
          <VStack align="stretch" spacing={0} divider={<Divider />}>
            {STACK.map((s) => (
              <HStack key={s.label} spacing={3} py={3}>
                <Flex
                  w="30px" h="30px"
                  borderRadius="8px"
                  bg="blue.50"
                  align="center"
                  justify="center"
                  flexShrink={0}
                >
                  <Icon as={s.icon} color="blue.500" fontSize="13px" />
                </Flex>
                <Box>
                  <Text fontSize="xs" color="gray.400" fontWeight="600" textTransform="uppercase"
                    letterSpacing="0.5px">{s.label}</Text>
                  <Text fontSize="sm" color="#1E293B" fontWeight="500">{s.value}</Text>
                </Box>
              </HStack>
            ))}
          </VStack>
        </SectionCard>

        <SectionCard title="Project Information" icon={FiInfo}>
          <VStack align="stretch" spacing={0} divider={<Divider />}>
            {[
              ["Project",       "IIT Group Project 21"],
              ["Institution",   "Informatics Institute of Technology"],
              ["Module",        "Software Development Group Project"],
              ["Sprint",        "Sprint 5 / 5 (Final)"],
              ["ML Model",      "LightGBM — 33.1% MAPE"],
              ["Products",      "17 spice products (P001–P017)"],
            ].map(([k, v]) => (
              <Flex key={k} justify="space-between" align="center" py={3}>
                <Text fontSize="sm" color="gray.500">{k}</Text>
                <Text fontSize="sm" fontWeight="600" color="#1E293B" textAlign="right">{v}</Text>
              </Flex>
            ))}
          </VStack>
        </SectionCard>
      </SimpleGrid>
    </VStack>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { user } = useAuth();

  const TAB_STYLE = {
    fontWeight: "600",
    fontSize: "sm",
    color: "gray.500",
    _selected: { color: "#002B6B", borderColor: "#4CAF1A" },
    _hover: { color: "#1E293B" },
    borderBottomWidth: "3px",
    borderBottomStyle: "solid",
    borderBottomColor: "transparent",
    px: 4,
    py: 3,
    transition: "all .15s",
  };

  return (
    <Box maxW="960px" mx="auto">
      <Tabs variant="unstyled" isLazy>
        <Box
          bg="white"
          borderRadius="16px"
          border="1px solid"
          borderColor="gray.100"
          mb={6}
          boxShadow="0 1px 8px rgba(0,0,0,.06)"
          overflowX="auto"
        >
          <TabList px={4} borderBottom="1px solid" borderColor="gray.100">
            <Tab sx={TAB_STYLE}>
              <HStack spacing={2}>
                <Icon as={FiUser} />
                <Text>Profile</Text>
              </HStack>
            </Tab>
            <Tab sx={TAB_STYLE}>
              <HStack spacing={2}>
                <Icon as={FiKey} />
                <Text>Security</Text>
              </HStack>
            </Tab>
            <Tab sx={TAB_STYLE}>
              <HStack spacing={2}>
                <Icon as={FiBell} />
                <Text>Preferences</Text>
              </HStack>
            </Tab>
            <Tab sx={TAB_STYLE}>
              <HStack spacing={2}>
                <Icon as={FiInfo} />
                <Text>About</Text>
              </HStack>
            </Tab>
          </TabList>
        </Box>

        <TabPanels>
          <TabPanel p={0}><ProfileTab user={user} /></TabPanel>
          <TabPanel p={0}><SecurityTab /></TabPanel>
          <TabPanel p={0}><PreferencesTab /></TabPanel>
          <TabPanel p={0}><AboutTab /></TabPanel>
        </TabPanels>
      </Tabs>
    </Box>
  );
}
