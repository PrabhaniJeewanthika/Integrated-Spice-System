import { useState, useCallback } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box, Flex, HStack, VStack, Heading, Text,
  FormControl, FormLabel, FormErrorMessage,
  Input, InputGroup, InputLeftElement, InputRightElement,
  IconButton, Button, Alert, AlertIcon, Icon,
  Select, SimpleGrid, Checkbox, Link,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalFooter, ModalBody, ModalCloseButton, useDisclosure
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiCheck, FiX, FiShield,
  FiUser, FiLock, FiMail, FiUserPlus, FiArrowRight,
} from "react-icons/fi";
import { registerRequest } from "../api/auth";
import AuthLayout from "../components/AuthLayout";

// ── Password strength ─────────────────────────────────────────────────────────
const RULES = [
  { id: "len",     label: "At least 8 characters",    test: (p) => p.length >= 8 },
  { id: "upper",   label: "Uppercase letter (A-Z)",   test: (p) => /[A-Z]/.test(p) },
  { id: "lower",   label: "Lowercase letter (a-z)",   test: (p) => /[a-z]/.test(p) },
  { id: "num",     label: "Number (0-9)",              test: (p) => /\d/.test(p) },
  { id: "special", label: "Special character (!@#…)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const STRENGTH_META = [
  { label: "Very Weak",   color: "#DC2626" },
  { label: "Weak",        color: "#FB8C00" },
  { label: "Fair",        color: "#355FB0" },
  { label: "Strong",      color: "#75B841" },
  { label: "Very Strong", color: "#579B52" },
];

function getStrength(pw) {
  if (!pw) return -1;
  return Math.max(0, RULES.filter((r) => r.test(pw)).length - 1);
}

function PasswordStrength({ password }) {
  const s = getStrength(password);
  if (!password) return null;
  const meta = STRENGTH_META[s];
  return (
    <Box mt={2}>
      <HStack spacing={1} mb={1}>
        {[0,1,2,3,4].map((i) => (
          <Box key={i} flex={1} h="3px" borderRadius="full"
            bg={i <= s ? meta.color : "#D1D5DB"} transition="background 0.3s" />
        ))}
      </HStack>
      <Text fontSize="11px" fontWeight="700" color={meta.color} mb={1.5}>{meta.label}</Text>
      <SimpleGrid columns={2} spacing={0}>
        {RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <HStack key={rule.id} spacing={1} py="1px">
              <Icon as={ok ? FiCheck : FiX} boxSize="10px"
                color={ok ? "green.500" : "gray.300"} />
              <Text fontSize="10px" color={ok ? "green.600" : "gray.400"}>{rule.label}</Text>
            </HStack>
          );
        })}
      </SimpleGrid>
    </Box>
  );
}

const INPUT_STYLE = {
  borderRadius: "lg",
  borderColor: "gray.200",
  borderWidth: "1px",
  bg: "white",
  fontSize: "14px",
  h: "46px",
  _placeholder: { color: "#94A3B8" },
  _focus: {
    borderColor: "#75B841",
    bg: "white",
    boxShadow: "0 0 0 3px rgba(117,184,65,0.15)",
  },
  _hover: { borderColor: "#75B841" },
  transition: "all 0.2s ease",
};

const LABEL_STYLE = {
  color: "#475569",
  fontSize: "xs",
  fontWeight: "700",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  mb: 1,
};

export default function RegisterPage() {
  const [form, setForm] = useState({
    first_name: "", last_name: "", username: "", email: "",
    role: "Production Staff", password: "", confirm_password: "",
  });
  const [showPw, setShowPw]           = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors]           = useState({});
  const [serverError, setServerError] = useState("");
  const [agreed, setAgreed]           = useState(false);
  const [submitting, setSubmitting]   = useState(false);
  const [success, setSuccess]         = useState(false);
  const { isOpen, onOpen, onClose }   = useDisclosure();

  const strength = getStrength(form.password);

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
    setErrors((p) => ({ ...p, [name]: "" }));
    setServerError("");
  }, []);

  function validate() {
    const errs = {};
    if (!form.first_name.trim()) errs.first_name = "First name is required.";
    if (!form.last_name.trim())  errs.last_name  = "Last name is required.";
    if (!form.username.trim())   errs.username   = "Username is required.";
    else if (form.username.length < 3)                errs.username = "Minimum 3 characters.";
    else if (!/^[a-zA-Z0-9_]+$/.test(form.username)) errs.username = "Letters, numbers & underscores only.";
    if (!form.email.trim())      errs.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = "Enter a valid email.";
    if (!form.password)          errs.password = "Password is required.";
    else if (strength < 2)       errs.password = "Password is too weak — meet all requirements.";
    if (!form.confirm_password)  errs.confirm_password = "Please confirm your password.";
    else if (form.password !== form.confirm_password) errs.confirm_password = "Passwords do not match.";
    if (!agreed)                 errs.agreed = "You must accept the security policy.";
    return errs;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSubmitting(true);
    setServerError("");
    try {
      await registerRequest(form);
      setSuccess(true);
    } catch (err) {
      const data = err?.response?.data;
      if (data && typeof data === "object" && !data.detail && !data.error) {
        setErrors((p) => ({ ...p, ...data }));
      } else {
        setServerError(data?.detail || data?.error || "Registration failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout maxW="520px">
      <Box 
        bg="white" 
        p={8} 
        borderRadius="3xl" 
        boxShadow="0 10px 40px rgba(0,0,0,0.08)"
        border="1px solid rgba(255,255,255,0.5)"
      >


        {/* Header */}
        <VStack align="flex-start" spacing={2} mb={8}>
          <Heading fontSize="30px" fontWeight="800" color="#1E293B" letterSpacing="-1px">
            Join the Operations Team
          </Heading>
          <Text color="#6B7280" fontSize="15px">
            Fill in your details to request access to the system.
          </Text>
        </VStack>

      {serverError && (
        <Alert status="error" borderRadius="xl" mb={5} fontSize="sm">
          <AlertIcon />{serverError}
        </Alert>
      )}

      {success ? (
        <VStack spacing={6} py={8} align="center" bg="white" p={8} borderRadius="2xl" boxShadow="0 4px 20px rgba(0,0,0,0.05)" border="1px solid" borderColor="gray.100">
          <Flex w="64px" h="64px" borderRadius="full" bg="#E8F5E9" align="center" justify="center" mb={2}>
            <Icon as={FiCheck} color="#75B841" boxSize="32px" />
          </Flex>
          <VStack spacing={3} textAlign="center">
            <Heading fontSize="22px" fontWeight="800" color="#1E293B">Registration Successful</Heading>
            <Text fontSize="14px" color="#475569" maxW="320px" lineHeight="1.6">
              Your account has been created successfully. For security reasons, an administrator must approve your account before you can sign in.
            </Text>
          </VStack>
          <Button
            as={RouterLink} to="/signin"
            w="full" h="50px" borderRadius="xl"
            bg="#75B841" color="white" fontWeight="700"
            _hover={{ bg: "#388E3C", transform: "translateY(-1px)", boxShadow: "md" }}
            transition="all 0.2s"
            mt={4}
          >
            Return to Sign In
          </Button>
        </VStack>
      ) : (
        <form onSubmit={handleSubmit} noValidate autoComplete="on">
          <VStack spacing={4}>
            {/* Name row */}
          <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3} w="full">
            <FormControl isRequired isInvalid={!!errors.first_name}>
              <FormLabel {...LABEL_STYLE}>First Name</FormLabel>
              <InputGroup>
                <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                  <Icon as={FiUser} color="#75B841" fontSize="14px" />
                </InputLeftElement>
                <Input
                  name="first_name" value={form.first_name} onChange={handleChange}
                  placeholder="First name" autoComplete="given-name"
                  pl="36px" {...INPUT_STYLE}
                />
              </InputGroup>
              <FormErrorMessage fontSize="xs">{errors.first_name}</FormErrorMessage>
            </FormControl>

            <FormControl isRequired isInvalid={!!errors.last_name}>
              <FormLabel {...LABEL_STYLE}>Last Name</FormLabel>
              <InputGroup>
                <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                  <Icon as={FiUser} color="#75B841" fontSize="14px" />
                </InputLeftElement>
                <Input
                  name="last_name" value={form.last_name} onChange={handleChange}
                  placeholder="Last name" autoComplete="family-name"
                  pl="36px" {...INPUT_STYLE}
                />
              </InputGroup>
              <FormErrorMessage fontSize="xs">{errors.last_name}</FormErrorMessage>
            </FormControl>
          </SimpleGrid>

          {/* Username */}
          <FormControl isRequired isInvalid={!!errors.username}>
            <FormLabel {...LABEL_STYLE}>Username</FormLabel>
            <InputGroup>
              <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                <Icon as={FiUser} color="#75B841" fontSize="14px" />
              </InputLeftElement>
              <Input
                name="username" value={form.username} onChange={handleChange}
                placeholder="Enter username" autoComplete="username"
                pl="36px" {...INPUT_STYLE}
              />
            </InputGroup>
            <FormErrorMessage fontSize="xs">{errors.username}</FormErrorMessage>
          </FormControl>

          {/* Email */}
          <FormControl isRequired isInvalid={!!errors.email}>
            <FormLabel {...LABEL_STYLE}>Email Address</FormLabel>
            <InputGroup>
              <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                <Icon as={FiMail} color="#75B841" fontSize="14px" />
              </InputLeftElement>
              <Input
                name="email" type="email" value={form.email} onChange={handleChange}
                placeholder="Enter email address" autoComplete="email"
                pl="36px" {...INPUT_STYLE}
              />
            </InputGroup>
            <FormErrorMessage fontSize="xs">{errors.email}</FormErrorMessage>
          </FormControl>

          {/* Role */}
          <FormControl isRequired>
            <FormLabel {...LABEL_STYLE}>Role / Position</FormLabel>
            <Select
              name="role" value={form.role} onChange={handleChange}
              borderRadius="xl" borderColor="#F8FAFC" borderWidth="1.5px"
              bg="#F8FAFC" fontSize="14px" h="46px"
              _focus={{ borderColor: "#75B841", boxShadow: "0 0 0 3px rgba(117,184,65,0.11)" }}
              _hover={{ borderColor: "#75B841" }}
            >
              <option value="Production Staff">Production Staff</option>
              <option value="Order Manager">Order Manager</option>
            </Select>
            <Text fontSize="10px" color="#6B7280" mt={1}>
              Admin accounts require IT department setup.
            </Text>
          </FormControl>

          {/* Password */}
          <FormControl isRequired isInvalid={!!errors.password}>
            <FormLabel {...LABEL_STYLE}>Password</FormLabel>
            <InputGroup>
              <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                <Icon as={FiLock} color="#75B841" fontSize="14px" />
              </InputLeftElement>
              <Input
                name="password"
                type={showPw ? "text" : "password"}
                value={form.password} onChange={handleChange}
                placeholder="Create a strong password"
                autoComplete="new-password"
                pl="36px" {...INPUT_STYLE}
              />
              <InputRightElement h="46px">
                <IconButton
                  variant="ghost" size="sm"
                  aria-label={showPw ? "Hide" : "Show"}
                  icon={showPw ? <FiEyeOff /> : <FiEye />}
                  color="#6B7280"
                  _hover={{ color: "#75B841", bg: "transparent" }}
                  onClick={() => setShowPw((s) => !s)}
                />
              </InputRightElement>
            </InputGroup>
            <FormErrorMessage fontSize="xs">{errors.password}</FormErrorMessage>
            <PasswordStrength password={form.password} />
          </FormControl>

          {/* Confirm password */}
          <FormControl isRequired isInvalid={!!errors.confirm_password}>
            <FormLabel {...LABEL_STYLE}>Confirm Password</FormLabel>
            <InputGroup>
              <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                <Icon as={FiLock} color="#75B841" fontSize="14px" />
              </InputLeftElement>
              <Input
                name="confirm_password"
                type={showConfirm ? "text" : "password"}
                value={form.confirm_password} onChange={handleChange}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                pl="36px" {...INPUT_STYLE}
              />
              <InputRightElement h="46px">
                <IconButton
                  variant="ghost" size="sm"
                  aria-label={showConfirm ? "Hide" : "Show"}
                  icon={showConfirm ? <FiEyeOff /> : <FiEye />}
                  color="#6B7280"
                  _hover={{ color: "#75B841", bg: "transparent" }}
                  onClick={() => setShowConfirm((s) => !s)}
                />
              </InputRightElement>
            </InputGroup>
            {form.confirm_password && (
              <HStack mt={1} spacing={1}>
                <Icon
                  as={form.password === form.confirm_password ? FiCheck : FiX}
                  boxSize={3}
                  color={form.password === form.confirm_password ? "green.500" : "red.400"}
                />
                <Text
                  fontSize="xs"
                  color={form.password === form.confirm_password ? "green.500" : "red.400"}
                >
                  {form.password === form.confirm_password ? "Passwords match" : "Passwords do not match"}
                </Text>
              </HStack>
            )}
            <FormErrorMessage fontSize="xs">{errors.confirm_password}</FormErrorMessage>
          </FormControl>

          {/* Security features list */}
          <Box
            w="full" bg="#F8FAFC"
            border="1px solid" borderColor="#E2EAF4"
            borderRadius="xl" p={4}
          >
            <HStack spacing={2} mb={2}>
              <Flex w="28px" h="28px" borderRadius="md" bg="#75B841" align="center" justify="center" flexShrink={0}>
                <Icon as={FiShield} color="white" fontSize="13px" />
              </Flex>
              <Text fontSize="12px" fontWeight="700" color="#1E293B">Security features enabled</Text>
            </HStack>
            <VStack align="stretch" spacing={1}>
              {[
                { icon: FiShield,   text: "Rate-limited endpoints (max 5 req/min)" },
                { icon: FiLock,     text: "Strong password enforced client & server" },
                { icon: FiUserPlus, text: "Admin roles require IT department approval" },
              ].map(({ icon, text }) => (
                <HStack key={text} spacing={2}>
                  <Icon as={icon} color="#75B841" boxSize={3} />
                  <Text fontSize="11px" color="#64748B">{text}</Text>
                </HStack>
              ))}
            </VStack>
          </Box>

          {/* Agreement */}
          <FormControl isInvalid={!!errors.agreed}>
            <Checkbox
              isChecked={agreed}
              onChange={(e) => { setAgreed(e.target.checked); setErrors((p) => ({ ...p, agreed: "" })); }}
              colorScheme="green" borderColor="#D1D5DB" alignItems="flex-start"
            >
              <Text fontSize="13px" color="#475569" lineHeight="1.5">
                I agree to use this system in accordance with{" "}
                <Link
                  as="span"
                  color="#75B841"
                  fontWeight="600"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onOpen();
                  }}
                >
                  Paradise Spices &amp; Herbs security and data policies
                </Link>.
              </Text>
            </Checkbox>
            <FormErrorMessage fontSize="xs">{errors.agreed}</FormErrorMessage>
          </FormControl>

          {/* Submit */}
          <Button
            type="submit"
            w="full" h="50px"
            borderRadius="xl"
            bg="#75B841" color="white"
            fontWeight="700" fontSize="15px"
            rightIcon={<FiArrowRight />}
            isLoading={submitting}
            loadingText="Creating account…"
            _hover={{
              bg: "#388E3C",
              transform: "translateY(-1px)",
              boxShadow: "0 6px 24px rgba(117,184,65,0.42)",
            }}
            _active={{ bg: "#27692A", transform: "translateY(0)" }}
            transition="all 0.2s"
            mt={1}
          >
            Create Account
          </Button>

          {/* Sign in link */}
          <Text fontSize="13px" color="#64748B" textAlign="center">
            Already have an account?{" "}
            <Link
              as={RouterLink} to="/signin"
              color="#1E293B" fontWeight="700"
              _hover={{ color: "#75B841", textDecoration: "none" }}
            >
              Sign In
            </Link>
          </Text>
        </VStack>
      </form>
      )}
      </Box>

      {/* Policies Modal */}
      <Modal isOpen={isOpen} onClose={onClose} size="xl" scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(3px)" />
        <ModalContent borderRadius="xl">
          <ModalHeader color="#1E293B">Security and Data Policies</ModalHeader>
          <ModalCloseButton />
          <ModalBody color="#475569" fontSize="14px">
            <VStack align="stretch" spacing={4} pb={4}>
              <Text fontWeight="bold">1. Data Privacy</Text>
              <Text>All personal data, including your name, email, and role, is stored securely and used only for internal operational purposes within the Paradise Spices & Herbs system.</Text>
              
              <Text fontWeight="bold">2. System Access</Text>
              <Text>Your access to the system is monitored and logged for security and auditing purposes. Unauthorized access to system modules outside of your assigned role is strictly prohibited.</Text>
              
              <Text fontWeight="bold">3. Password Security</Text>
              <Text>Users are required to maintain strong passwords. Passwords are encrypted on the server and are never stored in plain text. Do not share your password with anyone.</Text>
              
              <Text fontWeight="bold">4. Data Confidentiality</Text>
              <Text>Any production data, order details, or inventory levels you encounter within the system are confidential company property and must not be disclosed to third parties.</Text>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button colorScheme="green" onClick={onClose} borderRadius="xl" px={8}>Close</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

    </AuthLayout>
  );
}
