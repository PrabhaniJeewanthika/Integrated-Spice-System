import { useState, useEffect, useRef } from "react";
import {
  Box, Flex, VStack, HStack, Text, Heading, Avatar, AvatarBadge,
  Button, Input, FormControl, FormLabel, FormErrorMessage, Select,
  Tab, Tabs, TabList, TabPanels, TabPanel,
  Badge, Divider, Switch, Icon, IconButton,
  SimpleGrid, Progress, Alert, AlertIcon, AlertDescription,
  Modal, ModalOverlay, ModalContent, ModalHeader,
  ModalBody, ModalFooter, ModalCloseButton, useDisclosure,
  AlertDialog, AlertDialogOverlay, AlertDialogContent,
  AlertDialogHeader, AlertDialogBody, AlertDialogFooter,
  InputGroup, InputRightElement, Spinner, Table, Thead, Tbody, Tr, Th, Td,
  PinInput, PinInputField, Tooltip,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiUser, FiUsers, FiShield, FiBell, FiInfo, FiEdit3, FiSave, FiEye, FiEyeOff, FiKey,
  FiCheckCircle, FiActivity, FiDownload, FiCpu, FiDatabase, FiCode, FiWifi,
  FiWifiOff, FiLock, FiUnlock, FiAlertTriangle, FiClock, FiLogIn, FiSlash,
  FiTrash2, FiPlus, FiX, FiSettings,
} from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "../../context/AuthContext";
import {
  updateProfile, changePassword, getPreferences, updatePreferences,
  getMFASetup, verifyMFASetup, disableMFA, getActivityLog,
  getUsers, createUser, updateUser, deleteUser,
} from "../../api/auth";
import PageHeader from "../../components/PageHeader";
import ConfirmDialog from "../../components/ConfirmDialog";

// ── Role config ───────────────────────────────────────────────────────────────
const ROLE_META = {
  "Admin": {
    color: "green", bg: "#75B841",
    description: "Full system access — inventory, predictions, reports, settings.",
    permissions: ["Inventory Management", "Production Control", "Supplier Portal", "AI Predictions", "Reports & Analytics", "System Settings"],
  },
  "Production Staff": {
    color: "blue", bg: "#3F51B5",
    description: "Operations access — raw materials, production batches, products.",
    permissions: ["Raw Materials", "Production Batches", "Product Catalog", "Notifications"],
  },
  "Order Manager": {
    color: "orange", bg: "#FB8C00",
    description: "Commerce access — orders and product catalog.",
    permissions: ["Order Management", "Product Catalog"],
  },
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function SectionCard({ title, icon, children, action }) {
  return (
    <Box bg="white" borderRadius="16px" border="1px solid" borderColor="gray.100"
      overflow="hidden" boxShadow="0 1px 8px rgba(0,0,0,.06)">
      <Flex align="center" justify="space-between" px={6} py={4}
        borderBottom="1px solid" borderColor="gray.50" bg="gray.50">
        <HStack spacing={3}>
          <Flex w="34px" h="34px" borderRadius="10px" bg="blue.50" align="center" justify="center">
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

function InfoRow({ label, value, badge }) {
  return (
    <Flex align={{ base: "flex-start", sm: "center" }} justify="space-between"
      direction={{ base: "column", sm: "row" }} py={3}
      borderBottom="1px solid" borderColor="gray.50" gap={1} _last={{ borderBottom: "none" }}>
      <Text fontSize="sm" color="gray.500" minW="140px">{label}</Text>
      {badge || <Text fontSize="sm" fontWeight="600" color="#1E293B">{value || "—"}</Text>}
    </Flex>
  );
}

function PasswordField({ label, value, onChange, error, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <FormControl isInvalid={!!error}>
      <FormLabel fontSize="sm" fontWeight="600" color="#475569">{label}</FormLabel>
      <InputGroup>
        <Input type={show ? "text" : "password"} value={value} onChange={onChange}
          placeholder={placeholder} borderRadius="10px" fontSize="sm" pr="44px" />
        <InputRightElement>
          <IconButton variant="ghost" size="xs" icon={show ? <FiEyeOff /> : <FiEye />}
            onClick={() => setShow((s) => !s)} aria-label="Toggle" color="gray.400"
            _hover={{ color: "gray.600" }} />
        </InputRightElement>
      </InputGroup>
      {error && <FormErrorMessage fontSize="xs">{error}</FormErrorMessage>}
    </FormControl>
  );
}

// ── PWA Install button ────────────────────────────────────────────────────────
function InstallPWAButton() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => setInstalled(true));
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (installed) {
    return (
      <HStack spacing={2} color="green.500" fontSize="sm" fontWeight="600">
        <Icon as={FiCheckCircle} />
        <Text>App installed</Text>
      </HStack>
    );
  }

  if (!prompt) return null;

  return (
    <Button
      leftIcon={<FiDownload />}
      colorScheme="spice"
      size="sm"
      borderRadius="10px"
      onClick={async () => {
        prompt.prompt();
        const { outcome } = await prompt.userChoice;
        if (outcome === "accepted") setInstalled(true);
        setPrompt(null);
      }}
    >
      Install App
    </Button>
  );
}

// ── Profile tab ───────────────────────────────────────────────────────────────
function ProfileTab({ user }) {
  const toast = useToast();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const [form, setForm] = useState({
    first_name: user.first_name || "",
    last_name:  user.last_name  || "",
    email:      user.email      || "",
  });
  const [saving, setSaving] = useState(false);

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }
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
      {/* Hero */}
      <Box bg="linear-gradient(135deg,#001840 0%,#204491 50%,#003580 100%)"
        borderRadius="16px" p={8} position="relative" overflow="hidden">
        <Box position="absolute" top="-20px" right="-20px" w="120px" h="120px"
          borderRadius="full" bg="whiteAlpha.50" />
        <Box position="absolute" bottom="-30px" right="60px" w="80px" h="80px"
          borderRadius="full" bg="whiteAlpha.50" />
        <Flex align="center" gap={6} position="relative" zIndex={1}
          direction={{ base: "column", sm: "row" }} textAlign={{ base: "center", sm: "left" }}>
          <Avatar name={user.name} size="xl" bg={roleMeta.bg} color="white"
            fontSize="2xl" fontWeight="800" border="4px solid" borderColor="whiteAlpha.300"
            boxShadow="0 8px 32px rgba(0,0,0,.3)">
            <AvatarBadge boxSize="22px" bg="green.400" border="3px solid #001840" />
          </Avatar>
          <Box>
            <Heading size="lg" color="white" fontWeight="800">{user.name}</Heading>
            <Text color="whiteAlpha.600" fontSize="sm" mt={1}>@{user.username}</Text>
            <HStack mt={3} spacing={2} justify={{ base: "center", sm: "flex-start" }}>
              <Badge bg={roleMeta.bg} color="white" px={3} py={1} borderRadius="full" fontSize="xs" fontWeight="700">
                {user.role}
              </Badge>
              <Badge bg="whiteAlpha.200" color="white" px={3} py={1} borderRadius="full" fontSize="xs">Active</Badge>
            </HStack>
          </Box>
          <Button ml={{ base: 0, sm: "auto" }} leftIcon={<FiEdit3 />} variant="outline" size="sm"
            color="white" borderColor="whiteAlpha.400" _hover={{ bg: "whiteAlpha.200" }} onClick={onOpen}>
            Edit Profile
          </Button>
        </Flex>
      </Box>

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        <SectionCard title="Account Information" icon={FiUser}>
          <InfoRow label="Full Name"    value={user.name} />
          <InfoRow label="Username"     value={user.username} />
          <InfoRow label="Email"        value={user.email || "Not set"} />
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
          <ModalHeader bg="linear-gradient(135deg,#001840,#204491)" color="white" fontSize="md" fontWeight="700">
            Edit Profile
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            <VStack spacing={4} onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                askConfirm("Save Profile", "Save changes to your profile?", handleSave, "Save Changes", "green");
              }
            }}>
              {["first_name", "last_name"].map((field) => (
                <FormControl key={field}>
                  <FormLabel fontSize="sm" fontWeight="600" color="#475569">
                    {field === "first_name" ? "First Name" : "Last Name"}
                  </FormLabel>
                  <Input value={form[field]} borderRadius="10px" fontSize="sm"
                    onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
                </FormControl>
              ))}
              <FormControl>
                <FormLabel fontSize="sm" fontWeight="600" color="#475569">Email</FormLabel>
                <Input type="email" value={form.email} borderRadius="10px" fontSize="sm"
                  onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </FormControl>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor="gray.100">
            <Button variant="ghost" onClick={onClose} size="sm">Cancel</Button>
            <Button colorScheme="spice" size="sm" leftIcon={<FiSave />}
              onClick={() => askConfirm("Save Profile", "Save changes to your profile?", handleSave, "Save Changes", "green")}>
              Save Changes
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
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
    </VStack>
  );
}

// ── Action badge colours for activity log ────────────────────────────────────
const ACTION_META = {
  LOGIN:           { label: "Login",            color: "green",  icon: FiLogIn       },
  LOGIN_FAILED:    { label: "Failed Login",      color: "red",    icon: FiAlertTriangle },
  LOGOUT:          { label: "Logout",            color: "gray",   icon: FiLogIn       },
  PASSWORD_CHANGE: { label: "Password Changed",  color: "orange", icon: FiKey         },
  PROFILE_UPDATE:  { label: "Profile Updated",   color: "blue",   icon: FiUser        },
  MFA_ENABLED:     { label: "MFA Enabled",       color: "purple", icon: FiLock        },
  MFA_DISABLED:    { label: "MFA Disabled",      color: "yellow", icon: FiUnlock      },
  ACCOUNT_LOCKED:  { label: "Account Locked",    color: "red",    icon: FiAlertTriangle },
  PASSWORD_RESET:  { label: "Password Reset",    color: "teal",   icon: FiKey         },
};

// ── MFA Setup component ───────────────────────────────────────────────────────
function MFASection({ user, onMFAChange }) {
  const toast  = useToast();
  const [setup, setSetup]   = useState(null);   // { secret, uri, mfa_enabled }
  const [step, setStep]     = useState("idle"); // idle | qr | verify | disable
  const [otp, setOtp]       = useState("");
  const [busy, setBusy]     = useState(false);

  const startSetup = async () => {
    setBusy(true);
    try {
      const data = await getMFASetup();
      setSetup(data);
      setStep(data.mfa_enabled ? "disable" : "qr");
    } catch { toast({ title: "Failed to load MFA setup", status: "error", duration: 3000 }); }
    finally { setBusy(false); }
  };

  const confirmEnable = async () => {
    if (otp.length < 6) return;
    setBusy(true);
    try {
      await verifyMFASetup(otp);
      toast({ title: "MFA enabled", description: "Your account is now protected with 2FA.", status: "success", duration: 4000, isClosable: true });
      setStep("idle"); setOtp(""); onMFAChange(true);
    } catch (err) {
      toast({ title: err?.response?.data?.error || "Invalid code", status: "error", duration: 3000 });
      setOtp("");
    } finally { setBusy(false); }
  };

  const confirmDisable = async () => {
    if (otp.length < 6) return;
    setBusy(true);
    try {
      await disableMFA(otp);
      toast({ title: "MFA disabled", status: "info", duration: 3000, isClosable: true });
      setStep("idle"); setOtp(""); onMFAChange(false);
    } catch (err) {
      toast({ title: err?.response?.data?.error || "Invalid code", status: "error", duration: 3000 });
      setOtp("");
    } finally { setBusy(false); }
  };

  if (step === "qr" && setup) {
    return (
      <VStack spacing={5} align="stretch">
        <Alert status="info" borderRadius="10px" fontSize="sm">
          <AlertIcon />
          <AlertDescription>Scan this QR code with Google Authenticator, Authy, or any TOTP app.</AlertDescription>
        </Alert>
        <Flex justify="center">
          <Box p={4} bg="white" borderRadius="12px" border="1px solid" borderColor="gray.200">
            <QRCodeSVG value={setup.uri} size={180} />
          </Box>
        </Flex>
        <Box bg="gray.50" borderRadius="10px" p={4} fontSize="xs" color="gray.500" textAlign="center">
          Manual key: <Text as="span" fontWeight="700" fontFamily="mono" color="#1E293B">{setup.secret}</Text>
        </Box>
        <Text fontSize="sm" color="#475569" textAlign="center">Enter the 6-digit code from your app to confirm:</Text>
        <HStack justify="center">
          <PinInput otp size="md" value={otp} onChange={setOtp} onComplete={confirmEnable}>
            {[0,1,2,3,4,5].map((i) => (
              <PinInputField key={i} borderColor="#D1D5DB" focusBorderColor="#75B841" borderRadius="8px" fontWeight="700" />
            ))}
          </PinInput>
        </HStack>
        <HStack>
          <Button variant="ghost" size="sm" onClick={() => { setStep("idle"); setOtp(""); }}>Cancel</Button>
          <Button colorScheme="spice" size="sm" leftIcon={<FiLock />}
            onClick={confirmEnable} isLoading={busy} isDisabled={otp.length < 6} flex={1}>
            Enable MFA
          </Button>
        </HStack>
      </VStack>
    );
  }

  if (step === "disable") {
    return (
      <VStack spacing={4} align="stretch">
        <Alert status="warning" borderRadius="10px" fontSize="sm">
          <AlertIcon />
          <AlertDescription>Enter your current authenticator code to disable MFA.</AlertDescription>
        </Alert>
        <HStack justify="center">
          <PinInput otp size="md" value={otp} onChange={setOtp} onComplete={confirmDisable}>
            {[0,1,2,3,4,5].map((i) => (
              <PinInputField key={i} borderColor="#D1D5DB" focusBorderColor="red.400" borderRadius="8px" fontWeight="700" />
            ))}
          </PinInput>
        </HStack>
        <HStack>
          <Button variant="ghost" size="sm" onClick={() => { setStep("idle"); setOtp(""); }}>Cancel</Button>
          <Button colorScheme="red" size="sm" leftIcon={<FiUnlock />}
            onClick={confirmDisable} isLoading={busy} isDisabled={otp.length < 6} flex={1}>
            Disable MFA
          </Button>
        </HStack>
      </VStack>
    );
  }

  // Idle state
  return (
    <Flex align="center" justify="space-between" p={4}
      bg={user.mfa_enabled ? "green.50" : "orange.50"} borderRadius="12px"
      border="1px solid" borderColor={user.mfa_enabled ? "green.100" : "orange.100"}>
      <HStack spacing={3}>
        <Icon as={user.mfa_enabled ? FiLock : FiUnlock}
          color={user.mfa_enabled ? "green.500" : "orange.400"} boxSize={5} />
        <Box>
          <Text fontSize="sm" fontWeight="700" color="#1E293B">
            {user.mfa_enabled ? "MFA is Enabled" : "MFA is Disabled"}
          </Text>
          <Text fontSize="xs" color="gray.500">
            {user.mfa_enabled ? "Your account is protected with TOTP authentication." : "Enable for extra login security."}
          </Text>
        </Box>
      </HStack>
      <Button size="sm" colorScheme={user.mfa_enabled ? "red" : "spice"}
        variant={user.mfa_enabled ? "outline" : "solid"}
        isLoading={busy} onClick={startSetup}>
        {user.mfa_enabled ? "Disable" : "Enable MFA"}
      </Button>
    </Flex>
  );
}

// ── Security tab ──────────────────────────────────────────────────────────────
function SecurityTab() {
  const { user } = useAuth();
  const toast = useToast();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const [form, setForm]     = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(user?.mfa_enabled ?? false);
  const [logs, setLogs]     = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }

  useEffect(() => {
    getActivityLog()
      .then(setLogs)
      .catch(() => {})
      .finally(() => setLogsLoading(false));
  }, []);

  const validate = () => {
    const e = {};
    if (!form.current)                      e.current = "Current password is required.";
    if (!form.next || form.next.length < 8) e.next    = "At least 8 characters required.";
    if (form.next !== form.confirm)         e.confirm = "Passwords do not match.";
    return e;
  };

  const handleSubmit = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({}); setSaving(true);
    try {
      await changePassword({ current_password: form.current, new_password: form.next });
      toast({ title: "Password changed", description: "Updated successfully.", status: "success", duration: 4000, isClosable: true, borderRadius: "10px" });
      setForm({ current: "", next: "", confirm: "" });
      setLogs((prev) => [{ id: Date.now(), action: "PASSWORD_CHANGE", detail: "", created_at: new Date().toISOString(), ip_address: null }, ...prev]);
    } catch (err) {
      setErrors({ current: err?.response?.data?.error || "Incorrect current password." });
    } finally { setSaving(false); }
  };

  const strength =
    form.next.length >= 12 && /[^a-zA-Z0-9]/.test(form.next) ? { val: 100, label: "Strong", scheme: "green" }
    : form.next.length >= 8 ? { val: 60, label: "Moderate — add symbols", scheme: "orange" }
    : { val: 30, label: "Too short", scheme: "red" };

  return (
    <VStack spacing={5} align="stretch">
      {/* MFA */}
      <SectionCard title="Multi-Factor Authentication (TOTP)" icon={FiShield}>
        <MFASection user={{ ...user, mfa_enabled: mfaEnabled }} onMFAChange={setMfaEnabled} />
      </SectionCard>

      {/* Change password */}
      <SectionCard title="Change Password" icon={FiKey}>
        <Alert status="info" borderRadius="10px" mb={5} fontSize="sm">
          <AlertIcon />
          <AlertDescription>bcrypt-encrypted · min 8 chars · uppercase, number &amp; symbol required</AlertDescription>
        </Alert>
        <VStack spacing={4} maxW="420px">
          <PasswordField label="Current Password" value={form.current} error={errors.current}
            placeholder="Enter current password"
            onChange={(e) => setForm({ ...form, current: e.target.value })} />
          <PasswordField label="New Password" value={form.next} error={errors.next}
            placeholder="At least 8 characters"
            onChange={(e) => setForm({ ...form, next: e.target.value })} />
          <PasswordField label="Confirm New Password" value={form.confirm} error={errors.confirm}
            placeholder="Repeat new password"
            onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
          {form.next && (
            <Box w="full">
              <Text fontSize="xs" color="gray.500" mb={1}>Password strength</Text>
              <Progress value={strength.val} colorScheme={strength.scheme} borderRadius="full" size="sm" />
              <Text fontSize="xs" color="gray.400" mt={1}>{strength.label}</Text>
            </Box>
          )}
          <Button colorScheme="spice" leftIcon={<FiSave />} alignSelf="flex-start"
            isLoading={saving} loadingText="Updating…"
            onClick={() => askConfirm("Update Password", "Are you sure you want to change your password?", handleSubmit, "Update Password", "blue")}>
            Update Password
          </Button>
        </VStack>
      </SectionCard>

      {/* Activity log */}
      <SectionCard title="Account Activity Log" icon={FiActivity}>
        {logsLoading ? (
          <Flex justify="center" py={6}><Spinner color="blue.400" /></Flex>
        ) : logs.length === 0 ? (
          <Text fontSize="sm" color="gray.400" textAlign="center" py={4}>No activity recorded yet.</Text>
        ) : (
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <Th>Event</Th>
                  <Th>Detail</Th>
                  <Th>IP Address</Th>
                  <Th>Time</Th>
                </Tr>
              </Thead>
              <Tbody>
                {logs.map((log) => {
                  const meta = ACTION_META[log.action] || { label: log.action, color: "gray", icon: FiClock };
                  return (
                    <Tr key={log.id}>
                      <Td>
                        <HStack spacing={2}>
                          <Icon as={meta.icon} color={`${meta.color}.500`} fontSize="13px" />
                          <Badge colorScheme={meta.color} borderRadius="full" fontSize="10px">{meta.label}</Badge>
                        </HStack>
                      </Td>
                      <Td><Text fontSize="xs" color="gray.500">{log.detail || "—"}</Text></Td>
                      <Td><Text fontSize="xs" fontFamily="mono" color="gray.500">{log.ip_address || "—"}</Text></Td>
                      <Td>
                        <Text fontSize="xs" color="gray.400">
                          {new Date(log.created_at).toLocaleString("en-US", { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" })}
                        </Text>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </Box>
        )}
      </SectionCard>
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
    </VStack>
  );
}

// ── Preferences tab (server-persisted) ───────────────────────────────────────
const PREF_DEFS = [
  { key: "notif_low_stock",     label: "Low Stock Alerts",       desc: "Notify when materials fall below reorder level.", section: "notif", default: true  },
  { key: "notif_order_updates", label: "Order Status Updates",   desc: "Notify when order statuses change.",               section: "notif", default: true  },
  { key: "notif_predictions",   label: "Prediction Alerts",      desc: "Alert when AI demand predictions are ready.",      section: "notif", default: false },
  { key: "compact_tables",      label: "Compact Table View",     desc: "Use smaller row height in data tables.",           section: "display", default: false },
  { key: "show_lkr_thousands",  label: "Show LKR in Thousands",  desc: "Format currency as 1.2K instead of 1,200.",        section: "display", default: false },
];

function PreferencesTab() {
  const toast = useToast();
  const [prefs, setPrefs] = useState({});
  const [loading, setLoading] = useState(true);
  const saveTimer = useRef(null);

  useEffect(() => {
    getPreferences()
      .then(setPrefs)
      .catch(() => {
        // Fall back to localStorage if API fails
        try { setPrefs(JSON.parse(localStorage.getItem("spice_prefs") || "{}")); } catch { setPrefs({}); }
      })
      .finally(() => setLoading(false));
  }, []);

  const toggle = (key, val) => {
    const updated = { ...prefs, [key]: val };
    setPrefs(updated);
    localStorage.setItem("spice_prefs", JSON.stringify(updated));
    // Debounce server save by 600ms
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      updatePreferences({ [key]: val })
        .then(() => toast({ title: "Saved", status: "success", duration: 1200, position: "bottom-right", isClosable: true }))
        .catch(() => {});
    }, 600);
  };

  const renderGroup = (section, title, icon) => (
    <SectionCard title={title} icon={icon}>
      {loading ? (
        <Flex justify="center" py={6}><Spinner color="blue.400" /></Flex>
      ) : (
        <VStack align="stretch" spacing={0} divider={<Divider />}>
          {PREF_DEFS.filter((p) => p.section === section).map((pref) => (
            <Flex key={pref.key} align="center" justify="space-between" py={4}>
              <Box>
                <Text fontSize="sm" fontWeight="600" color="#1E293B">{pref.label}</Text>
                <Text fontSize="xs" color="gray.400" mt="2px">{pref.desc}</Text>
              </Box>
              <Switch colorScheme="spice" size="md"
                isChecked={prefs[pref.key] ?? pref.default}
                onChange={(e) => toggle(pref.key, e.target.checked)} />
            </Flex>
          ))}
        </VStack>
      )}
    </SectionCard>
  );

  return (
    <VStack spacing={5} align="stretch">
      {renderGroup("notif",   "Notifications", FiBell)}
      {renderGroup("display", "Display",       FiInfo)}
    </VStack>
  );
}

// ── About / System tab ────────────────────────────────────────────────────────
function AboutTab() {
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const up   = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online",  up);
    window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);

  const STACK = [
    { icon: FiCode,     label: "Frontend",  value: "React 18 · Chakra UI v2 · Recharts" },
    { icon: FiDatabase, label: "Backend",   value: "Django 5 · Django REST Framework · PostgreSQL" },
    { icon: FiCpu,      label: "ML Engine", value: "LightGBM · EWMA · Gemini AI blend" },
    { icon: FiShield,   label: "Auth",      value: "JWT (SimpleJWT) · Role-based access control" },
    { icon: FiActivity, label: "Tasks",     value: "Celery · Redis · Twilio SMS" },
  ];

  return (
    <VStack spacing={5} align="stretch">
      {/* Brand hero */}
      <Box bg="linear-gradient(135deg,#001840 0%,#204491 60%,#003580 100%)"
        borderRadius="16px" p={8} textAlign="center" position="relative" overflow="hidden">
        <Box position="absolute" top="-30px" left="-30px" w="120px" h="120px"
          borderRadius="full" bg="whiteAlpha.50" />
        <Box position="absolute" bottom="-20px" right="-20px" w="100px" h="100px"
          borderRadius="full" bg="whiteAlpha.50" />
        <Flex justify="center" mb={4}>
          <Flex w="72px" h="72px" borderRadius="20px" bg="rgba(76,175,26,.25)"
            border="2px solid rgba(76,175,26,.4)" align="center" justify="center"
            boxShadow="0 8px 32px rgba(0,0,0,.3)">
            <Icon as={GiHotSpices} boxSize={9} color="#75B841" />
          </Flex>
        </Flex>
        <Heading size="md" color="white" fontWeight="800">Integrated Spice Operations System</Heading>
        <Text color="whiteAlpha.600" fontSize="sm" mt={1}>Paradise Spices &amp; Herbs (Pvt) Ltd</Text>
        <HStack justify="center" mt={4} spacing={3}>
          <Badge bg="rgba(76,175,26,.3)"  color="white" px={3} py={1} borderRadius="full">Version 1.0</Badge>
          <Badge bg="rgba(212,165,58,.3)" color="white" px={3} py={1} borderRadius="full">Sprint 5</Badge>
        </HStack>
      </Box>

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        <SectionCard title="Technology Stack" icon={FiCpu}>
          <VStack align="stretch" spacing={0} divider={<Divider />}>
            {STACK.map((s) => (
              <HStack key={s.label} spacing={3} py={3}>
                <Flex w="30px" h="30px" borderRadius="8px" bg="blue.50"
                  align="center" justify="center" flexShrink={0}>
                  <Icon as={s.icon} color="blue.500" fontSize="13px" />
                </Flex>
                <Box>
                  <Text fontSize="xs" color="gray.400" fontWeight="600" textTransform="uppercase" letterSpacing="0.5px">{s.label}</Text>
                  <Text fontSize="sm" color="#1E293B" fontWeight="500">{s.value}</Text>
                </Box>
              </HStack>
            ))}
          </VStack>
        </SectionCard>

        <VStack spacing={5} align="stretch">
          <SectionCard title="Project Information" icon={FiInfo}>
            <VStack align="stretch" spacing={0} divider={<Divider />}>
              {[
                ["Project",     "IIT Group Project 21"],
                ["Institution", "Informatics Institute of Technology"],
                ["Sprint",      "Sprint 5 / 5 (Final)"],
                ["ML Model",    "LightGBM — 33.1% MAPE"],
                ["Products",    "17 spice products (P001–P017)"],
              ].map(([k, v]) => (
                <Flex key={k} justify="space-between" align="center" py={3}>
                  <Text fontSize="sm" color="gray.500">{k}</Text>
                  <Text fontSize="sm" fontWeight="600" color="#1E293B" textAlign="right">{v}</Text>
                </Flex>
              ))}
            </VStack>
          </SectionCard>

          <SectionCard title="App & Connectivity" icon={FiWifi}
            action={<InstallPWAButton />}>
            <VStack align="stretch" spacing={0} divider={<Divider />}>
              <Flex justify="space-between" align="center" py={3}>
                <Text fontSize="sm" color="gray.500">Network</Text>
                <HStack spacing={2}>
                  <Icon as={online ? FiWifi : FiWifiOff} color={online ? "green.500" : "red.400"} fontSize="14px" />
                  <Text fontSize="sm" fontWeight="600" color={online ? "green.500" : "red.400"}>
                    {online ? "Online" : "Offline"}
                  </Text>
                </HStack>
              </Flex>
              <Flex justify="space-between" align="center" py={3}>
                <Text fontSize="sm" color="gray.500">Service Worker</Text>
                <Text fontSize="sm" fontWeight="600" color="#1E293B">
                  {"serviceWorker" in navigator ? "Supported" : "Not supported"}
                </Text>
              </Flex>
              <Flex justify="space-between" align="center" py={3}>
                <Text fontSize="sm" color="gray.500">Offline Cache</Text>
                <Badge colorScheme="green" borderRadius="full" fontSize="xs">Active in prod</Badge>
              </Flex>
              <Flex justify="space-between" align="center" py={3}>
                <Text fontSize="sm" color="gray.500">PWA Installable</Text>
                <Badge colorScheme="blue" borderRadius="full" fontSize="xs">Manifest ready</Badge>
              </Flex>
            </VStack>
          </SectionCard>
        </VStack>
      </SimpleGrid>
    </VStack>
  );
}

// ── Admin: constants ──────────────────────────────────────────────────────────
const ROLE_OPTIONS = ["Admin", "Production Staff", "Order Manager"];
const ROLE_COLORS  = { Admin: "green", "Production Staff": "blue", "Order Manager": "orange" };

const PERMISSIONS_MATRIX = [
  { feature: "Dashboard",      admin: true,  production: true,  order: true  },
  { feature: "Raw Materials",  admin: true,  production: true,  order: false },
  { feature: "Production",     admin: true,  production: true,  order: false },
  { feature: "Products",       admin: true,  production: true,  order: false },
  { feature: "Suppliers",      admin: true,  production: true,  order: false },
  { feature: "Predictions",    admin: true,  production: true,  order: false },
  { feature: "Orders",         admin: true,  production: false, order: true  },
  { feature: "Purchases",      admin: true,  production: false, order: false },
  { feature: "Reports",        admin: true,  production: false, order: false },
  { feature: "Notifications",  admin: true,  production: true,  order: true  },
  { feature: "Settings",       admin: true,  production: true,  order: true  },
  { feature: "User Management",admin: true,  production: false, order: false },
];

const BLANK_FORM = { first_name: "", last_name: "", username: "", email: "", password: "", role: "Production Staff" };

// ── User form modal (create + edit) ──────────────────────────────────────────
function UserFormModal({ isOpen, onClose, editUser, onSaved }) {
  const toast            = useToast();
  const confirmDisc      = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const [form, setForm]  = useState(BLANK_FORM);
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

  const set = (k, v) => { setForm((p) => ({ ...p, [k]: v })); setErrors((p) => ({ ...p, [k]: "" })); };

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
          <VStack spacing={4}>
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
              <FormLabel fontSize="xs" fontWeight="600" color="#475569">Role</FormLabel>
              <Select size="sm" borderRadius="8px" value={form.role}
                onChange={(e) => set("role", e.target.value)}>
                {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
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
                : `Create new user "${form.username}"?`,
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

// ── Delete confirmation dialog ────────────────────────────────────────────────
function DeleteUserDialog({ user: targetUser, isOpen, onClose, onDeleted }) {
  const toast      = useToast();
  const cancelRef  = useRef();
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
          This action cannot be undone and all their activity logs will be removed.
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

// ── Admin: user management tab ────────────────────────────────────────────────
function AdminTab() {
  const toast = useToast();
  const { isOpen: isFormOpen,   onOpen: openForm,   onClose: closeForm   } = useDisclosure();
  const { isOpen: isDeleteOpen, onOpen: openDelete, onClose: closeDelete } = useDisclosure();
  const [users, setUsers]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [editTarget, setEditTarget]   = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving]     = useState({});

  useEffect(() => {
    getUsers().then(setUsers).catch(() => {
      toast({ title: "Failed to load users", status: "error", duration: 3000 });
    }).finally(() => setLoading(false));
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

  const openEditModal = (u) => { setEditTarget(u); openForm(); };
  const openCreateModal = () => { setEditTarget(null); openForm(); };
  const openDeleteDialog = (u) => { setDeleteTarget(u); openDelete(); };

  return (
    <VStack spacing={5} align="stretch">
      {/* User list */}
      <SectionCard title="Users" icon={FiUsers}
        action={
          <Button size="xs" colorScheme="spice" leftIcon={<FiPlus />}
            borderRadius="8px" onClick={openCreateModal}>
            New User
          </Button>
        }>
        {loading ? (
          <Flex justify="center" py={8}><Spinner color="blue.400" /></Flex>
        ) : (
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead>
                <Tr>
                  <Th>User</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>MFA</Th>
                  <Th>Joined</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {users.map((u) => {
                  const isLocked = u.locked_until && new Date(u.locked_until) > new Date();
                  return (
                    <Tr key={u.id} opacity={saving[u.id] ? 0.4 : 1} transition="opacity .15s"
                      _hover={{ bg: "gray.50" }}>
                      <Td>
                        <HStack spacing={3}>
                          <Avatar size="xs" name={u.name} />
                          <Box>
                            <Text fontSize="sm" fontWeight="600" color="#1E293B" lineHeight="1.2">{u.name}</Text>
                            <Text fontSize="10px" color="gray.400">{u.username} · {u.email}</Text>
                          </Box>
                        </HStack>
                      </Td>
                      <Td>
                        <Badge colorScheme={ROLE_COLORS[u.role] || "gray"}
                          borderRadius="full" fontSize="9px" px={2}>
                          {u.role}
                        </Badge>
                      </Td>
                      <Td>
                        {isLocked ? (
                          <Tooltip label="Click to unlock" fontSize="xs">
                            <Badge colorScheme="red" borderRadius="full" fontSize="9px" cursor="pointer"
                              onClick={() => quickPatch(u.id, { unlock: true }, "Account unlocked")}>
                              Locked
                            </Badge>
                          </Tooltip>
                        ) : u.is_active ? (
                          <Badge colorScheme="green" borderRadius="full" fontSize="9px">Active</Badge>
                        ) : (
                          <Badge colorScheme="gray" borderRadius="full" fontSize="9px">Inactive</Badge>
                        )}
                      </Td>
                      <Td>
                        <Badge colorScheme={u.mfa_enabled ? "purple" : "gray"}
                          borderRadius="full" fontSize="9px">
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
                              onClick={() => quickPatch(u.id,
                                { is_active: !u.is_active },
                                u.is_active ? "User deactivated" : "User activated")} />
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

      {/* Permissions matrix */}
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
                      <Icon as={allowed ? FiCheckCircle : FiX}
                        color={allowed ? "green.500" : "gray.300"} boxSize="14px" />
                    </Td>
                  ))}
                </Tr>
              ))}
            </Tbody>
          </Table>
        </Box>
      </SectionCard>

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
    </VStack>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { user } = useAuth();
  const isAdmin  = user?.role === "Admin";

  const TAB = {
    fontWeight: "600", fontSize: "sm", color: "gray.500",
    _selected: { color: "#1E293B", borderColor: "#75B841" },
    _hover: { color: "#1E293B" },
    borderBottomWidth: "3px", borderBottomStyle: "solid", borderBottomColor: "transparent",
    px: 4, py: 3, transition: "all .15s",
  };

  return (
    <Box maxW="960px" mx="auto">
      <PageHeader
        icon={FiSettings}
        title="Settings"
        description="Manage your profile, security preferences, and account settings"
      />
      <Tabs variant="unstyled" isLazy>
        <Box bg="white" borderRadius="16px" border="1px solid" borderColor="gray.100"
          mb={6} boxShadow="0 1px 8px rgba(0,0,0,.06)" overflowX="auto">
          <TabList px={4} borderBottom="1px solid" borderColor="gray.100">
            <Tab sx={TAB}><HStack spacing={2}><Icon as={FiUser}   /><Text>Profile</Text></HStack></Tab>
            <Tab sx={TAB}><HStack spacing={2}><Icon as={FiKey}    /><Text>Security</Text></HStack></Tab>
            <Tab sx={TAB}><HStack spacing={2}><Icon as={FiBell}   /><Text>Preferences</Text></HStack></Tab>
            <Tab sx={TAB}><HStack spacing={2}><Icon as={FiInfo}     /><Text>About</Text></HStack></Tab>
            {isAdmin && (
              <Tab sx={TAB}><HStack spacing={2}><Icon as={FiUsers}   /><Text>Users</Text></HStack></Tab>
            )}
          </TabList>
        </Box>
        <TabPanels>
          <TabPanel p={0}><ProfileTab  user={user} /></TabPanel>
          <TabPanel p={0}><SecurityTab /></TabPanel>
          <TabPanel p={0}><PreferencesTab /></TabPanel>
          <TabPanel p={0}><AboutTab /></TabPanel>
          {isAdmin && <TabPanel p={0}><AdminTab /></TabPanel>}
        </TabPanels>
      </Tabs>
    </Box>
  );
}
