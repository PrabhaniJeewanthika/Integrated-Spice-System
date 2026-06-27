import { useState, useCallback } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Box, Flex, HStack, VStack, Heading, Text,
  FormControl, FormLabel, FormErrorMessage,
  Input, InputGroup, InputLeftElement, InputRightElement,
  IconButton, Button, Alert, AlertIcon, Icon,
  Select, SimpleGrid, Checkbox, Link,
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiCheck, FiX, FiShield,
  FiUser, FiLock, FiMail, FiUserPlus, FiArrowRight,
} from "react-icons/fi";
import { registerRequest } from "../api/auth";
import { setTokens } from "../api/client";
import { useAuth } from "../context/AuthContext";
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
  { label: "Very Weak",   color: "#EF4444" },
  { label: "Weak",        color: "#FB8C00" },
  { label: "Fair",        color: "#F4A300" },
  { label: "Strong",      color: "#2E7D32" },
  { label: "Very Strong", color: "#1B5E20" },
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
            bg={i <= s ? meta.color : "#E2E8F0"} transition="background 0.3s" />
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
  borderRadius: "xl",
  borderColor: "#D1E0F0",
  borderWidth: "1.5px",
  bg: "#F8FAFC",
  fontSize: "14px",
  h: "46px",
  _placeholder: { color: "#A0AEC0" },
  _focus: {
    borderColor: "#2E7D32",
    bg: "white",
    boxShadow: "0 0 0 3px rgba(46,125,50,0.11)",
  },
  _hover: { borderColor: "#2E7D32" },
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
  const navigate  = useNavigate();
  const { login } = useAuth();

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
      const result = await registerRequest(form);
      setTokens({ access: result.access, refresh: result.refresh });
      const loginResult = await login({ username: form.username, password: form.password });
      if (loginResult.success) navigate("/dashboard", { replace: true });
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
      {/* Header */}
      <VStack align="center" spacing={1} mb={7}>
        <Box
          display="inline-flex" px={4} py={1.5}
          bg="#E8F5E9" borderRadius="full" mb={2}
        >
          <HStack spacing={2}>
            <Text fontSize="13px">🌿</Text>
            <Text fontSize="12px" fontWeight="700" color="#2E7D32" letterSpacing="0.3px">
              Create account
            </Text>
          </HStack>
        </Box>
        <Heading fontSize="23px" fontWeight="800" color="#1E293B" letterSpacing="-0.5px">
          Join the Operations Team
        </Heading>
        <Text color="#64748B" fontSize="13px" textAlign="center" mt={1}>
          Fill in your details to request access to the system.
        </Text>
      </VStack>

      {serverError && (
        <Alert status="error" borderRadius="xl" mb={5} fontSize="sm">
          <AlertIcon />{serverError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate autoComplete="on">
        <VStack spacing={4}>
          {/* Name row */}
          <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3} w="full">
            <FormControl isRequired isInvalid={!!errors.first_name}>
              <FormLabel {...LABEL_STYLE}>First Name</FormLabel>
              <InputGroup>
                <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                  <Icon as={FiUser} color="#2E7D32" fontSize="14px" />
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
                  <Icon as={FiUser} color="#2E7D32" fontSize="14px" />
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
                <Icon as={FiUser} color="#2E7D32" fontSize="14px" />
              </InputLeftElement>
              <Input
                name="username" value={form.username} onChange={handleChange}
                placeholder="e.g. prabhani_j" autoComplete="username"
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
                <Icon as={FiMail} color="#2E7D32" fontSize="14px" />
              </InputLeftElement>
              <Input
                name="email" type="email" value={form.email} onChange={handleChange}
                placeholder="you@example.com" autoComplete="email"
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
              borderRadius="xl" borderColor="#D1E0F0" borderWidth="1.5px"
              bg="#F8FAFC" fontSize="14px" h="46px"
              _focus={{ borderColor: "#2E7D32", boxShadow: "0 0 0 3px rgba(46,125,50,0.11)" }}
              _hover={{ borderColor: "#2E7D32" }}
            >
              <option value="Production Staff">Production Staff</option>
              <option value="Order Manager">Order Manager</option>
            </Select>
            <Text fontSize="10px" color="#94A3B8" mt={1}>
              Admin accounts require IT department setup.
            </Text>
          </FormControl>

          {/* Password */}
          <FormControl isRequired isInvalid={!!errors.password}>
            <FormLabel {...LABEL_STYLE}>Password</FormLabel>
            <InputGroup>
              <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                <Icon as={FiLock} color="#2E7D32" fontSize="14px" />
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
                  color="#94A3B8"
                  _hover={{ color: "#2E7D32", bg: "transparent" }}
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
                <Icon as={FiLock} color="#2E7D32" fontSize="14px" />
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
                  color="#94A3B8"
                  _hover={{ color: "#2E7D32", bg: "transparent" }}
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
              <Flex w="28px" h="28px" borderRadius="md" bg="#2E7D32" align="center" justify="center" flexShrink={0}>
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
                  <Icon as={icon} color="#2E7D32" boxSize={3} />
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
              colorScheme="green" borderColor="#CBD5E1" alignItems="flex-start"
            >
              <Text fontSize="13px" color="#475569" lineHeight="1.5">
                I agree to use this system in accordance with Paradise Spices &amp;
                Herbs security and data policies.
              </Text>
            </Checkbox>
            <FormErrorMessage fontSize="xs">{errors.agreed}</FormErrorMessage>
          </FormControl>

          {/* Submit */}
          <Button
            type="submit"
            w="full" h="50px"
            borderRadius="xl"
            bg="#2E7D32" color="white"
            fontWeight="700" fontSize="15px"
            rightIcon={<FiArrowRight />}
            isLoading={submitting}
            loadingText="Creating account…"
            _hover={{
              bg: "#388E3C",
              transform: "translateY(-1px)",
              boxShadow: "0 6px 24px rgba(46,125,50,0.42)",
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
              _hover={{ color: "#2E7D32", textDecoration: "none" }}
            >
              Sign In
            </Link>
          </Text>
        </VStack>
      </form>
    </AuthLayout>
  );
}
