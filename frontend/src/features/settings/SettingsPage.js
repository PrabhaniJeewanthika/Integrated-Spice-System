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
  Tooltip,
} from "@chakra-ui/react";
import { useToast } from "../../components/ToastSystem";
import {
  FiUser, FiUsers, FiShield, FiBell, FiInfo, FiEdit3, FiSave, FiEye, FiEyeOff, FiKey,
  FiLock, FiUnlock, FiAlertTriangle, FiClock, FiLogIn, FiSlash,
  FiTrash2, FiPlus, FiX, FiSettings, FiCheckCircle, FiActivity,
} from "react-icons/fi";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "../../context/AuthContext";
import {
  updateProfile, changePassword, getPreferences, updatePreferences,
  getActivityLog,
  getMFASetup, verifyMFASetup, disableMFA,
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

// ── MFA Setup component ──────────────────────────────────────────────────────
function MFASection({ mfaEnabled, onMFAChange }) {
  const toast        = useToast();
  const setupDisc    = useDisclosure();
  const disableDisc  = useDisclosure();

  // Setup flow state
  const [setupData,  setSetupData]  = useState(null);   // { secret, uri }
  const [setupLoading, setSetupLoading] = useState(false);
  const [otpCode,    setOtpCode]    = useState("");
  const [verifying,  setVerifying]  = useState(false);
  const [verifyErr,  setVerifyErr]  = useState("");

  // Disable flow state
  const [disableOtp,   setDisableOtp]   = useState("");
  const [disabling,    setDisabling]    = useState(false);
  const [disableErr,   setDisableErr]   = useState("");

  // Open QR-code setup modal
  const openSetup = async () => {
    setSetupLoading(true);
    try {
      const data = await getMFASetup();
      setSetupData(data);
      setOtpCode("");
      setVerifyErr("");
      setupDisc.onOpen();
    } catch {
      toast({ title: "Could not load MFA setup", status: "error", duration: 4000, isClosable: true });
    } finally {
      setSetupLoading(false);
    }
  };

  // Verify OTP to activate MFA
  const handleVerify = async () => {
    if (otpCode.length < 6) { setVerifyErr("Enter the 6-digit code from your authenticator app."); return; }
    setVerifying(true); setVerifyErr("");
    try {
      await verifyMFASetup(otpCode);
      toast({ title: "MFA Enabled", description: "Your account is now protected with TOTP.", status: "success", duration: 4000, isClosable: true });
      onMFAChange(true);
      setupDisc.onClose();
    } catch (err) {
      setVerifyErr(err?.response?.data?.error || "Invalid code — try again.");
    } finally {
      setVerifying(false);
    }
  };

  // Disable MFA
  const handleDisable = async () => {
    if (disableOtp.length < 6) { setDisableErr("Enter the 6-digit code to confirm."); return; }
    setDisabling(true); setDisableErr("");
    try {
      await disableMFA(disableOtp);
      toast({ title: "MFA Disabled", status: "warning", duration: 4000, isClosable: true });
      onMFAChange(false);
      disableDisc.onClose();
    } catch (err) {
      setDisableErr(err?.response?.data?.error || "Invalid code — try again.");
    } finally {
      setDisabling(false);
    }
  };

  return (
    <>
      <Flex align="center" justify="space-between" flexWrap="wrap" gap={3}>
        <HStack spacing={3}>
          <Flex w="42px" h="42px" borderRadius="12px"
            bg={mfaEnabled ? "purple.50" : "gray.50"}
            align="center" justify="center"
            border="2px solid"
            borderColor={mfaEnabled ? "purple.200" : "gray.200"}
          >
            <Icon as={mfaEnabled ? FiLock : FiUnlock}
              color={mfaEnabled ? "purple.500" : "gray.400"} fontSize="18px" />
          </Flex>
          <Box>
            <HStack spacing={2} mb={0.5}>
              <Text fontWeight="700" fontSize="sm" color="#1E293B">Authenticator App (TOTP)</Text>
              <Badge colorScheme={mfaEnabled ? "purple" : "gray"} borderRadius="full" fontSize="10px" px={2}>
                {mfaEnabled ? "Active" : "Inactive"}
              </Badge>
            </HStack>
            <Text fontSize="xs" color="gray.500">
              {mfaEnabled
                ? "Your account is protected. Each login requires a one-time code from your authenticator app."
                : "Add an extra layer of security. Use Google Authenticator, Authy, or any TOTP app."}
            </Text>
          </Box>
        </HStack>
        {mfaEnabled ? (
          <Button size="sm" colorScheme="red" variant="outline" leftIcon={<FiUnlock />}
            onClick={() => { setDisableOtp(""); setDisableErr(""); disableDisc.onOpen(); }}>
            Disable MFA
          </Button>
        ) : (
          <Button size="sm" colorScheme="purple" leftIcon={<FiShield />}
            isLoading={setupLoading} loadingText="Loading…"
            onClick={openSetup}>
            Enable MFA
          </Button>
        )}
      </Flex>

      {/* ── Setup modal ── */}
      <Modal isOpen={setupDisc.isOpen} onClose={setupDisc.onClose} isCentered size="md">
        <ModalOverlay backdropFilter="blur(6px)" />
        <ModalContent borderRadius="16px" overflow="hidden">
          <ModalHeader bg="linear-gradient(135deg,#4A1D96,#7C3AED)" color="white" fontSize="md" fontWeight="700">
            Set Up Two-Factor Authentication
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            <VStack spacing={5}>
              <Alert status="info" borderRadius="10px" fontSize="sm">
                <AlertIcon />
                <AlertDescription>
                  Scan the QR code with <strong>Google Authenticator</strong>, <strong>Authy</strong>, or any TOTP app.
                </AlertDescription>
              </Alert>

              {setupData && (
                <Box p={4} bg="white" border="2px solid" borderColor="purple.100" borderRadius="12px"
                  boxShadow="0 4px 20px rgba(124,58,237,.15)">
                  <QRCodeSVG value={setupData.uri} size={180} />
                </Box>
              )}

              <Box w="full">
                <Text fontSize="xs" color="gray.500" mb={1}>Or enter this secret key manually:</Text>
                <Box bg="gray.50" px={3} py={2} borderRadius="8px" border="1px solid" borderColor="gray.200">
                  <Text fontFamily="mono" fontSize="sm" fontWeight="700" letterSpacing="0.12em" color="purple.700" wordBreak="break-all">
                    {setupData?.secret}
                  </Text>
                </Box>
              </Box>

              <Box w="full">
                <Text fontWeight="600" fontSize="sm" color="#475569" mb={2}>Enter the 6-digit code to confirm:</Text>
                <HStack>
                  <Input
                    placeholder="000000"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    maxLength={6}
                    fontSize="xl" fontFamily="mono" letterSpacing="0.3em"
                    textAlign="center" borderRadius="10px"
                    isInvalid={!!verifyErr}
                    onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                  />
                </HStack>
                {verifyErr && <Text color="red.500" fontSize="xs" mt={1}>{verifyErr}</Text>}
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor="gray.100">
            <Button variant="ghost" onClick={setupDisc.onClose} size="sm">Cancel</Button>
            <Button colorScheme="purple" leftIcon={<FiCheckCircle />} size="sm"
              isLoading={verifying} loadingText="Verifying…"
              isDisabled={otpCode.length < 6}
              onClick={handleVerify}>
              Activate MFA
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ── Disable modal ── */}
      <Modal isOpen={disableDisc.isOpen} onClose={disableDisc.onClose} isCentered size="sm">
        <ModalOverlay backdropFilter="blur(6px)" />
        <ModalContent borderRadius="16px" overflow="hidden">
          <ModalHeader bg="linear-gradient(135deg,#7F1D1D,#DC2626)" color="white" fontSize="md" fontWeight="700">
            Disable Two-Factor Authentication
          </ModalHeader>
          <ModalCloseButton color="white" />
          <ModalBody py={6}>
            <VStack spacing={4}>
              <Alert status="warning" borderRadius="10px" fontSize="sm">
                <AlertIcon />
                <AlertDescription>This will remove MFA protection from your account.</AlertDescription>
              </Alert>
              <Box w="full">
                <Text fontWeight="600" fontSize="sm" color="#475569" mb={2}>Enter your current authenticator code:</Text>
                <Input
                  placeholder="000000"
                  value={disableOtp}
                  onChange={(e) => setDisableOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  maxLength={6}
                  fontSize="xl" fontFamily="mono" letterSpacing="0.3em"
                  textAlign="center" borderRadius="10px"
                  isInvalid={!!disableErr}
                  onKeyDown={(e) => e.key === "Enter" && handleDisable()}
                />
                {disableErr && <Text color="red.500" fontSize="xs" mt={1}>{disableErr}</Text>}
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter gap={3} borderTop="1px solid" borderColor="gray.100">
            <Button variant="ghost" onClick={disableDisc.onClose} size="sm">Cancel</Button>
            <Button colorScheme="red" leftIcon={<FiUnlock />} size="sm"
              isLoading={disabling} loadingText="Disabling…"
              isDisabled={disableOtp.length < 6}
              onClick={handleDisable}>
              Disable MFA
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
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
      .then(data => setLogs(data?.results || (Array.isArray(data) ? data : [])))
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
      <SectionCard title="Two-Factor Authentication (TOTP)" icon={FiShield}>
        <MFASection mfaEnabled={mfaEnabled} onMFAChange={setMfaEnabled} />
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
    getUsers().then(data => setUsers(data?.results || (Array.isArray(data) ? data : []))).catch(() => {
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
            {isAdmin && (
              <Tab sx={TAB}><HStack spacing={2}><Icon as={FiUsers}   /><Text>Users</Text></HStack></Tab>
            )}
          </TabList>
        </Box>
        <TabPanels>
          <TabPanel p={0}><ProfileTab  user={user} /></TabPanel>
          <TabPanel p={0}><SecurityTab /></TabPanel>
          <TabPanel p={0}><PreferencesTab /></TabPanel>
          {isAdmin && <TabPanel p={0}><AdminTab /></TabPanel>}
        </TabPanels>
      </Tabs>
    </Box>
  );
}
