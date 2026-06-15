import { useState, useCallback } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Box, Flex, Grid, Heading, Text, VStack, HStack, FormControl,
  FormLabel, FormErrorMessage, Input, InputGroup, InputRightElement,
  IconButton, Button, Alert, AlertIcon, Icon, Select, SimpleGrid,
  Checkbox, Link,
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiCheck, FiX, FiShield, FiUser, FiLock,
} from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { MdCheckCircle } from "react-icons/md";
import { registerRequest } from "../api/auth";
import { setTokens } from "../api/client";
import { useAuth } from "../context/AuthContext";

// ── Password strength ─────────────────────────────────────────────────────────
const RULES = [
  { id: "len",     label: "At least 8 characters",     test: (p) => p.length >= 8 },
  { id: "upper",   label: "Uppercase letter (A-Z)",    test: (p) => /[A-Z]/.test(p) },
  { id: "lower",   label: "Lowercase letter (a-z)",    test: (p) => /[a-z]/.test(p) },
  { id: "num",     label: "Number (0-9)",               test: (p) => /\d/.test(p) },
  { id: "special", label: "Special character (!@#…)",  test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const STRENGTH_META = [
  { label: "Very Weak", color: "#E74C3C" },
  { label: "Weak",      color: "#FB8C00" },
  { label: "Fair",      color: "#D4A53A" },
  { label: "Strong",    color: "#4CAF1A" },
  { label: "Very Strong", color: "#0E7A2F" },
];

function getStrength(pw) {
  if (!pw) return -1;
  const passed = RULES.filter((r) => r.test(pw)).length;
  return Math.max(0, passed - 1); // 0–4
}

function PasswordStrength({ password }) {
  const s = getStrength(password);
  if (!password) return null;
  const meta = STRENGTH_META[s];
  return (
    <Box mt={2}>
      <HStack spacing={1} mb={1}>
        {[0, 1, 2, 3, 4].map((i) => (
          <Box
            key={i}
            flex={1}
            h="3px"
            borderRadius="full"
            bg={i <= s ? meta.color : "#E2E8F0"}
            transition="background 0.3s"
          />
        ))}
      </HStack>
      <Text fontSize="11px" fontWeight="700" color={meta.color} mb={1.5}>
        {meta.label}
      </Text>
      <SimpleGrid columns={2} spacing={0}>
        {RULES.map((rule) => {
          const ok = rule.test(password);
          return (
            <HStack key={rule.id} spacing={1} py="1px">
              <Icon
                as={ok ? FiCheck : FiX}
                boxSize="10px"
                color={ok ? "green.500" : "gray.300"}
              />
              <Text fontSize="10px" color={ok ? "green.600" : "gray.400"}>
                {rule.label}
              </Text>
            </HStack>
          );
        })}
      </SimpleGrid>
    </Box>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function RegisterPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    first_name: "", last_name: "", username: "", email: "",
    role: "Production Staff", password: "", confirm_password: "",
  });
  const [showPw, setShowPw]         = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors]         = useState({});
  const [serverError, setServerError] = useState("");
  const [agreed, setAgreed]         = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
    else if (form.username.length < 3)              errs.username = "Minimum 3 characters.";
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
      // Store tokens then auto-login so AuthContext updates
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
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1fr 1fr" }}>
      {/* ── Left brand panel ────────────────────────────────────────────── */}
      <Flex
        display={{ base: "none", lg: "flex" }}
        direction="column"
        align="center"
        justify="center"
        bg="#002B6B"
        position="relative"
        overflow="hidden"
        p={12}
      >
        <Box position="absolute" top="-100px" right="-100px"
          w="380px" h="380px" bg="#4CAF1A" opacity={0.15} borderRadius="full" />
        <Box position="absolute" bottom="-80px" left="-80px"
          w="280px" h="280px" bg="#4CAF1A" opacity={0.08} borderRadius="full" />

        <VStack align="flex-start" spacing={8} maxW="400px" zIndex={1}>
          <HStack spacing={3}>
            <Flex align="center" justify="center" boxSize={14}
              borderRadius="xl" bg="whiteAlpha.100">
              <Icon as={GiHotSpices} boxSize={8} color="#D4A53A" />
            </Flex>
            <Box>
              <Text fontWeight="extrabold" fontSize="xl" color="white" lineHeight="1.1">
                Paradise Spices
              </Text>
              <Text fontSize="sm" color="#4CAF1A" fontWeight="600">&amp; Herbs (Pvt) Ltd</Text>
            </Box>
          </HStack>

          <Box>
            <Heading fontSize="3xl" fontWeight="800" color="white" lineHeight="1.2" mb={3}>
              Join the<Text as="span" color="#4CAF1A"> Operations</Text><br />Team
            </Heading>
            <Text color="#EAF2FF" opacity={0.85} fontSize="md" lineHeight="1.6">
              Create your account to access the integrated spice operations
              platform with role-based access control.
            </Text>
          </Box>

          <VStack align="flex-start" spacing={4}>
            {[
              { icon: FiShield, text: "Throttled endpoints — max 5 requests/minute" },
              { icon: FiLock,   text: "Strong password enforcement on client & server" },
              { icon: FiUser,   text: "No Admin self-registration — roles are controlled" },
            ].map(({ icon, text }) => (
              <HStack key={text} spacing={3}>
                <Flex boxSize={8} borderRadius="lg" bg="whiteAlpha.100"
                  align="center" justify="center" flexShrink={0}>
                  <Icon as={icon} color="#4CAF1A" boxSize={4} />
                </Flex>
                <Text fontSize="sm" color="#EAF2FF" opacity={0.85}>{text}</Text>
              </HStack>
            ))}
          </VStack>

          <Box h="3px" w="60px" borderRadius="full" bg="#D4A53A" />
          <Text fontSize="xs" color="whiteAlpha.500">Group IIT 21 — University Project 2025/26</Text>
        </VStack>
      </Flex>

      {/* ── Right form panel ─────────────────────────────────────────────── */}
      <Flex
        align="center"
        justify="center"
        bg="#F5F7FA"
        p={{ base: 4, md: 8 }}
        overflowY="auto"
        minH="100vh"
      >
        <Box
          w="full"
          maxW="480px"
          bg="white"
          borderWidth="1px"
          borderColor="#E2E8F0"
          borderRadius="2xl"
          boxShadow="lg"
          p={{ base: 6, md: 8 }}
          my={6}
        >
          {/* Mobile logo */}
          <Flex display={{ base: "flex", lg: "none" }} align="center" gap={3} mb={6}>
            <Icon as={GiHotSpices} boxSize={7} color="#D4A53A" />
            <Text fontWeight="bold" fontSize="lg" color="#002B6B">Spice Paradise</Text>
          </Flex>

          <VStack align="flex-start" spacing={1} mb={6}>
            <Heading size="lg" color="#1E293B">Create account</Heading>
            <Text color="#64748B" fontSize="sm">Fill in your details to request access.</Text>
          </VStack>

          {serverError && (
            <Alert status="error" borderRadius="lg" mb={5} fontSize="sm">
              <AlertIcon />{serverError}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate autoComplete="on">
            <VStack spacing={4}>
              {/* Name row */}
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3} w="full">
                <FormControl isRequired isInvalid={!!errors.first_name}>
                  <FormLabel color="#475569" fontSize="sm" fontWeight="600">First Name</FormLabel>
                  <Input name="first_name" value={form.first_name} onChange={handleChange}
                    placeholder="Prabhani" autoComplete="given-name"
                    focusBorderColor="#4CAF1A" borderColor="#CBD5E1" borderRadius="lg" />
                  <FormErrorMessage fontSize="xs">{errors.first_name}</FormErrorMessage>
                </FormControl>
                <FormControl isRequired isInvalid={!!errors.last_name}>
                  <FormLabel color="#475569" fontSize="sm" fontWeight="600">Last Name</FormLabel>
                  <Input name="last_name" value={form.last_name} onChange={handleChange}
                    placeholder="Jeewanthika" autoComplete="family-name"
                    focusBorderColor="#4CAF1A" borderColor="#CBD5E1" borderRadius="lg" />
                  <FormErrorMessage fontSize="xs">{errors.last_name}</FormErrorMessage>
                </FormControl>
              </SimpleGrid>

              {/* Username */}
              <FormControl isRequired isInvalid={!!errors.username}>
                <FormLabel color="#475569" fontSize="sm" fontWeight="600">Username</FormLabel>
                <Input name="username" value={form.username} onChange={handleChange}
                  placeholder="prabhani_j" autoComplete="username"
                  focusBorderColor="#4CAF1A" borderColor="#CBD5E1" borderRadius="lg" />
                <FormErrorMessage fontSize="xs">{errors.username}</FormErrorMessage>
              </FormControl>

              {/* Email */}
              <FormControl isRequired isInvalid={!!errors.email}>
                <FormLabel color="#475569" fontSize="sm" fontWeight="600">Email Address</FormLabel>
                <Input name="email" type="email" value={form.email} onChange={handleChange}
                  placeholder="you@example.com" autoComplete="email"
                  focusBorderColor="#4CAF1A" borderColor="#CBD5E1" borderRadius="lg" />
                <FormErrorMessage fontSize="xs">{errors.email}</FormErrorMessage>
              </FormControl>

              {/* Role */}
              <FormControl isRequired>
                <FormLabel color="#475569" fontSize="sm" fontWeight="600">
                  Role
                  <Text as="span" fontSize="10px" color="#94A3B8" fontWeight="400" ml={2}>
                    (Admin accounts require IT setup)
                  </Text>
                </FormLabel>
                <Select name="role" value={form.role} onChange={handleChange}
                  focusBorderColor="#4CAF1A" borderColor="#CBD5E1" borderRadius="lg">
                  <option value="Production Staff">Production Staff</option>
                  <option value="Order Manager">Order Manager</option>
                </Select>
              </FormControl>

              {/* Password */}
              <FormControl isRequired isInvalid={!!errors.password}>
                <FormLabel color="#475569" fontSize="sm" fontWeight="600">Password</FormLabel>
                <InputGroup>
                  <Input
                    name="password"
                    type={showPw ? "text" : "password"}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Create a strong password"
                    autoComplete="new-password"
                    focusBorderColor="#4CAF1A"
                    borderColor="#CBD5E1"
                    borderRadius="lg"
                  />
                  <InputRightElement>
                    <IconButton
                      variant="ghost" size="sm"
                      aria-label={showPw ? "Hide password" : "Show password"}
                      icon={showPw ? <FiEyeOff /> : <FiEye />}
                      color="#94A3B8"
                      onClick={() => setShowPw((s) => !s)}
                    />
                  </InputRightElement>
                </InputGroup>
                <FormErrorMessage fontSize="xs">{errors.password}</FormErrorMessage>
                <PasswordStrength password={form.password} />
              </FormControl>

              {/* Confirm password */}
              <FormControl isRequired isInvalid={!!errors.confirm_password}>
                <FormLabel color="#475569" fontSize="sm" fontWeight="600">Confirm Password</FormLabel>
                <InputGroup>
                  <Input
                    name="confirm_password"
                    type={showConfirm ? "text" : "password"}
                    value={form.confirm_password}
                    onChange={handleChange}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    focusBorderColor="#4CAF1A"
                    borderColor="#CBD5E1"
                    borderRadius="lg"
                  />
                  <InputRightElement>
                    <IconButton
                      variant="ghost" size="sm"
                      aria-label={showConfirm ? "Hide" : "Show"}
                      icon={showConfirm ? <FiEyeOff /> : <FiEye />}
                      color="#94A3B8"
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

              {/* Agreement */}
              <FormControl isInvalid={!!errors.agreed}>
                <Checkbox
                  isChecked={agreed}
                  onChange={(e) => {
                    setAgreed(e.target.checked);
                    setErrors((p) => ({ ...p, agreed: "" }));
                  }}
                  colorScheme="spice"
                  alignItems="flex-start"
                >
                  <Text fontSize="sm" color="#475569" lineHeight="1.5">
                    I agree to use this system in accordance with Paradise Spices &amp;
                    Herbs security and data policies.
                  </Text>
                </Checkbox>
                <FormErrorMessage fontSize="xs">{errors.agreed}</FormErrorMessage>
              </FormControl>

              {/* Submit */}
              <Button
                type="submit"
                w="full"
                h="48px"
                borderRadius="lg"
                bgGradient="linear(90deg, #0E7A2F, #4CAF1A)"
                color="white"
                fontWeight="700"
                fontSize="md"
                isLoading={submitting}
                loadingText="Creating account…"
                _hover={{
                  bgGradient: "linear(90deg, #085a20, #3d8d14)",
                  transform: "translateY(-1px)",
                  boxShadow: "0 4px 15px rgba(76,175,26,0.35)",
                }}
                _active={{ bgGradient: "linear(90deg, #064018, #2d6b0e)" }}
                transition="all 0.2s"
              >
                Create Account
              </Button>

              <Text fontSize="sm" color="#64748B" textAlign="center">
                Already have an account?{" "}
                <Link as={RouterLink} to="/signin" color="#4CAF1A" fontWeight="600">
                  Sign In
                </Link>
              </Text>
            </VStack>
          </form>
        </Box>
      </Flex>
    </Grid>
  );
}
