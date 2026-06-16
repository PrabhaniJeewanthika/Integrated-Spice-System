import { useState, useCallback } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Box, Flex, Grid, Heading, Text, VStack, HStack, FormControl,
  FormLabel, FormErrorMessage, Input, InputGroup, InputLeftElement,
  InputRightElement, IconButton, Button, Alert, AlertIcon, Icon,
  Select, SimpleGrid, Checkbox, Link, Image,
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiCheck, FiX, FiShield, FiUser, FiLock,
  FiMail, FiUserPlus, FiArrowRight,
} from "react-icons/fi";
import { registerRequest } from "../api/auth";
import { setTokens } from "../api/client";
import { useAuth } from "../context/AuthContext";

// ── Password strength ─────────────────────────────────────────────────────────
const RULES = [
  { id: "len",     label: "At least 8 characters",    test: (p) => p.length >= 8 },
  { id: "upper",   label: "Uppercase letter (A-Z)",   test: (p) => /[A-Z]/.test(p) },
  { id: "lower",   label: "Lowercase letter (a-z)",   test: (p) => /[a-z]/.test(p) },
  { id: "num",     label: "Number (0-9)",              test: (p) => /\d/.test(p) },
  { id: "special", label: "Special character (!@#…)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

const STRENGTH_META = [
  { label: "Very Weak",   color: "#E74C3C" },
  { label: "Weak",        color: "#FB8C00" },
  { label: "Fair",        color: "#D4A53A" },
  { label: "Strong",      color: "#4CAF1A" },
  { label: "Very Strong", color: "#0E7A2F" },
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

// ── Brand left panel ──────────────────────────────────────────────────────────
function BrandPanel() {
  return (
    <Flex
      display={{ base: "none", lg: "flex" }}
      direction="column"
      bg="#002B6B"
      position="relative"
      overflow="hidden"
      p={10}
      minH="100vh"
    >
      <Box position="absolute" top="-60px" right="-60px" w="260px" h="260px"
        bg="#4CAF1A" opacity={0.1} borderRadius="full" />
      <Box position="absolute" bottom="120px" left="-80px" w="220px" h="220px"
        bg="#4CAF1A" opacity={0.07} borderRadius="full" />

      {/* Logo */}
      <Flex align="center" gap={4} mb={10} zIndex={1}>
        <Image
          src="/logo.png"
          alt="Paradise Spices Logo"
          boxSize="80px"
          objectFit="contain"
          borderRadius="full"
          border="3px solid rgba(76,175,26,0.5)"
          fallback={
            <Flex boxSize="80px" borderRadius="full" bg="whiteAlpha.100"
              border="3px solid rgba(76,175,26,0.5)" align="center" justify="center">
              <Text fontSize="32px">🌿</Text>
            </Flex>
          }
        />
        <Box>
          <Text fontWeight="900" fontSize="22px" color="white" lineHeight="1.1"
            letterSpacing="-0.3px">
            PARADISE
          </Text>
          <Text fontSize="11px" color="#4CAF1A" fontWeight="700"
            letterSpacing="2px" textTransform="uppercase">
            Spice Products
          </Text>
        </Box>
      </Flex>

      {/* Title */}
      <Box zIndex={1} mb={8}>
        <Heading fontSize="36px" fontWeight="900" color="white"
          lineHeight="1.15" letterSpacing="-0.8px" mb={4}>
          Join the<br />
          <Text as="span" color="#4CAF1A">Operations</Text> Team
        </Heading>
        <Text color="whiteAlpha.700" fontSize="15px" lineHeight="1.7" maxW="320px">
          Create your account to access the integrated spice operations platform
          with role-based access control.
        </Text>
      </Box>

      {/* Security features */}
      <VStack align="stretch" spacing={4} zIndex={1} mb={10}>
        {[
          { icon: FiShield,   text: "Throttled endpoints — max 5 requests/minute" },
          { icon: FiLock,     text: "Strong password enforcement on client & server" },
          { icon: FiUserPlus, text: "No Admin self-registration — roles are controlled" },
        ].map(({ icon, text }) => (
          <HStack key={text} spacing={3}>
            <Flex boxSize={8} borderRadius="lg" bg="whiteAlpha.100"
              align="center" justify="center" flexShrink={0}>
              <Icon as={icon} color="#4CAF1A" boxSize={4} />
            </Flex>
            <Text fontSize="13px" color="whiteAlpha.800">{text}</Text>
          </HStack>
        ))}
      </VStack>

      {/* Role badges */}
      <Box zIndex={1}>
        <Text color="whiteAlpha.500" fontSize="12px" mb={2}>Role-based access for</Text>
        <HStack spacing={2} flexWrap="wrap">
          {[
            { label: "Admin",            color: "#4CAF1A" },
            { label: "Production Staff", color: "#60A5FA" },
            { label: "Order Manager",    color: "#FB923C" },
          ].map(({ label, color }) => (
            <Box key={label} px={3} py={1} borderRadius="full"
              border="1px solid" borderColor={`${color}55`} bg={`${color}18`}>
              <Text fontSize="11px" fontWeight="700" color={color}>{label}</Text>
            </Box>
          ))}
        </HStack>
      </Box>

      {/* Spice image */}
      <Box position="absolute" bottom={0} left={0} right={0} h="180px"
        bgGradient="linear(to-t, rgba(0,20,60,0.95), transparent)" zIndex={1} />
      <Image src="/spices-bg.png" alt="" position="absolute" bottom={0}
        left={0} right={0} w="full" h="180px" objectFit="cover"
        objectPosition="top" opacity={0.45} fallback={<Box />} />

      <Box position="absolute" bottom={5} left={10} zIndex={2}>
        <Text fontSize="11px" color="whiteAlpha.400" letterSpacing="0.5px">
          Group IIT 21 — University Project 2025/26
        </Text>
      </Box>
    </Flex>
  );
}

// ── Styled input ──────────────────────────────────────────────────────────────
const INPUT_STYLE = {
  borderRadius: "xl",
  borderColor: "#D1E0F0",
  borderWidth: "1.5px",
  bg: "#F8FAFC",
  fontSize: "14px",
  h: "46px",
  _placeholder: { color: "#A0AEC0" },
  _focus: {
    borderColor: "#4CAF1A",
    bg: "white",
    boxShadow: "0 0 0 3px rgba(76,175,26,0.12)",
  },
  _hover: { borderColor: "#4CAF1A" },
};

// ── Page ──────────────────────────────────────────────────────────────────────
export default function RegisterPage() {
  const navigate    = useNavigate();
  const { login }   = useAuth();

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
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1fr 1fr" }}>
      <BrandPanel />

      <Flex
        align="center"
        justify="center"
        bg="#F0F4F8"
        p={{ base: 4, md: 8 }}
        minH="100vh"
        overflowY="auto"
        position="relative"
      >
        <Box
          position="absolute" inset={0} opacity={0.03}
          backgroundImage="radial-gradient(circle, #002B6B 1px, transparent 1px)"
          backgroundSize="24px 24px"
        />

        <Box
          w="full"
          maxW="500px"
          bg="white"
          borderRadius="2xl"
          boxShadow="0 8px 40px rgba(0,43,107,0.1), 0 2px 8px rgba(0,0,0,0.06)"
          border="1px solid"
          borderColor="#E8EFF6"
          p={{ base: 6, md: 8 }}
          my={6}
          position="relative"
          zIndex={1}
        >
          {/* Mobile logo */}
          <Flex display={{ base: "flex", lg: "none" }} align="center" gap={3} mb={6}>
            <Image src="/logo.png" alt="Paradise Spices" boxSize="38px"
              objectFit="contain" borderRadius="full"
              fallback={<Text fontSize="22px">🌿</Text>} />
            <Text fontWeight="800" fontSize="15px" color="#002B6B">Paradise Spices</Text>
          </Flex>

          {/* Header */}
          <VStack align="center" spacing={1} mb={7}>
            <HStack spacing={2} mb={1}>
              <Text fontSize="15px">🌿</Text>
              <Text fontSize="14px" fontWeight="700" color="#4CAF1A">Create your account</Text>
            </HStack>
            <Heading fontSize="24px" fontWeight="800" color="#1E293B" letterSpacing="-0.5px">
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
                  <FormLabel color="#475569" fontSize="xs" fontWeight="700"
                    textTransform="uppercase" letterSpacing="0.5px" mb={1}>
                    First Name
                  </FormLabel>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                      <Icon as={FiUser} color="#4CAF1A" fontSize="15px" />
                    </InputLeftElement>
                    <Input name="first_name" value={form.first_name} onChange={handleChange}
                      placeholder="First name" autoComplete="given-name"
                      pl="36px" {...INPUT_STYLE} />
                  </InputGroup>
                  <FormErrorMessage fontSize="xs">{errors.first_name}</FormErrorMessage>
                </FormControl>
                <FormControl isRequired isInvalid={!!errors.last_name}>
                  <FormLabel color="#475569" fontSize="xs" fontWeight="700"
                    textTransform="uppercase" letterSpacing="0.5px" mb={1}>
                    Last Name
                  </FormLabel>
                  <InputGroup>
                    <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                      <Icon as={FiUser} color="#4CAF1A" fontSize="15px" />
                    </InputLeftElement>
                    <Input name="last_name" value={form.last_name} onChange={handleChange}
                      placeholder="Last name" autoComplete="family-name"
                      pl="36px" {...INPUT_STYLE} />
                  </InputGroup>
                  <FormErrorMessage fontSize="xs">{errors.last_name}</FormErrorMessage>
                </FormControl>
              </SimpleGrid>

              {/* Username */}
              <FormControl isRequired isInvalid={!!errors.username}>
                <FormLabel color="#475569" fontSize="xs" fontWeight="700"
                  textTransform="uppercase" letterSpacing="0.5px" mb={1}>
                  Username
                </FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                    <Icon as={FiUser} color="#4CAF1A" fontSize="15px" />
                  </InputLeftElement>
                  <Input name="username" value={form.username} onChange={handleChange}
                    placeholder="e.g. prabhani_j" autoComplete="username"
                    pl="36px" {...INPUT_STYLE} />
                </InputGroup>
                <FormErrorMessage fontSize="xs">{errors.username}</FormErrorMessage>
              </FormControl>

              {/* Email */}
              <FormControl isRequired isInvalid={!!errors.email}>
                <FormLabel color="#475569" fontSize="xs" fontWeight="700"
                  textTransform="uppercase" letterSpacing="0.5px" mb={1}>
                  Email Address
                </FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                    <Icon as={FiMail} color="#4CAF1A" fontSize="15px" />
                  </InputLeftElement>
                  <Input name="email" type="email" value={form.email} onChange={handleChange}
                    placeholder="you@example.com" autoComplete="email"
                    pl="36px" {...INPUT_STYLE} />
                </InputGroup>
                <FormErrorMessage fontSize="xs">{errors.email}</FormErrorMessage>
              </FormControl>

              {/* Role */}
              <FormControl isRequired>
                <FormLabel color="#475569" fontSize="xs" fontWeight="700"
                  textTransform="uppercase" letterSpacing="0.5px" mb={1}>
                  Role / Position
                </FormLabel>
                <Select name="role" value={form.role} onChange={handleChange}
                  borderRadius="xl" borderColor="#D1E0F0" borderWidth="1.5px"
                  bg="#F8FAFC" fontSize="14px" h="46px"
                  _focus={{ borderColor: "#4CAF1A", boxShadow: "0 0 0 3px rgba(76,175,26,0.12)" }}
                  _hover={{ borderColor: "#4CAF1A" }}>
                  <option value="Production Staff">Production Staff</option>
                  <option value="Order Manager">Order Manager</option>
                </Select>
                <Text fontSize="10px" color="#94A3B8" mt={1}>
                  Admin accounts require IT department setup.
                </Text>
              </FormControl>

              {/* Password */}
              <FormControl isRequired isInvalid={!!errors.password}>
                <FormLabel color="#475569" fontSize="xs" fontWeight="700"
                  textTransform="uppercase" letterSpacing="0.5px" mb={1}>
                  Password
                </FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                    <Icon as={FiLock} color="#4CAF1A" fontSize="15px" />
                  </InputLeftElement>
                  <Input
                    name="password"
                    type={showPw ? "text" : "password"}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Create a strong password"
                    autoComplete="new-password"
                    pl="36px"
                    {...INPUT_STYLE}
                  />
                  <InputRightElement h="46px">
                    <IconButton variant="ghost" size="sm"
                      aria-label={showPw ? "Hide" : "Show"}
                      icon={showPw ? <FiEyeOff /> : <FiEye />}
                      color="#94A3B8" _hover={{ color: "#4CAF1A", bg: "transparent" }}
                      onClick={() => setShowPw((s) => !s)} />
                  </InputRightElement>
                </InputGroup>
                <FormErrorMessage fontSize="xs">{errors.password}</FormErrorMessage>
                <PasswordStrength password={form.password} />
              </FormControl>

              {/* Confirm password */}
              <FormControl isRequired isInvalid={!!errors.confirm_password}>
                <FormLabel color="#475569" fontSize="xs" fontWeight="700"
                  textTransform="uppercase" letterSpacing="0.5px" mb={1}>
                  Confirm Password
                </FormLabel>
                <InputGroup>
                  <InputLeftElement pointerEvents="none" h="46px" pl={1}>
                    <Icon as={FiLock} color="#4CAF1A" fontSize="15px" />
                  </InputLeftElement>
                  <Input
                    name="confirm_password"
                    type={showConfirm ? "text" : "password"}
                    value={form.confirm_password}
                    onChange={handleChange}
                    placeholder="Re-enter your password"
                    autoComplete="new-password"
                    pl="36px"
                    {...INPUT_STYLE}
                  />
                  <InputRightElement h="46px">
                    <IconButton variant="ghost" size="sm"
                      aria-label={showConfirm ? "Hide" : "Show"}
                      icon={showConfirm ? <FiEyeOff /> : <FiEye />}
                      color="#94A3B8" _hover={{ color: "#4CAF1A", bg: "transparent" }}
                      onClick={() => setShowConfirm((s) => !s)} />
                  </InputRightElement>
                </InputGroup>
                {form.confirm_password && (
                  <HStack mt={1} spacing={1}>
                    <Icon
                      as={form.password === form.confirm_password ? FiCheck : FiX}
                      boxSize={3}
                      color={form.password === form.confirm_password ? "green.500" : "red.400"}
                    />
                    <Text fontSize="xs"
                      color={form.password === form.confirm_password ? "green.500" : "red.400"}>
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
                  onChange={(e) => { setAgreed(e.target.checked); setErrors((p) => ({ ...p, agreed: "" })); }}
                  colorScheme="green"
                  borderColor="#CBD5E1"
                  alignItems="flex-start"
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
                w="full"
                h="50px"
                borderRadius="xl"
                bg="#4CAF1A"
                color="white"
                fontWeight="700"
                fontSize="15px"
                rightIcon={<FiArrowRight />}
                isLoading={submitting}
                loadingText="Creating account…"
                _hover={{
                  bg: "#3d9a16",
                  transform: "translateY(-1px)",
                  boxShadow: "0 6px 20px rgba(76,175,26,0.4)",
                }}
                _active={{ bg: "#2d7a0f", transform: "translateY(0)" }}
                transition="all 0.2s"
                mt={1}
              >
                Create Account
              </Button>

              {/* Divider */}
              <Flex align="center" w="full" gap={3}>
                <Box flex={1} h="1px" bg="#E2E8F0" />
                <Text fontSize="12px" color="#94A3B8">or</Text>
                <Box flex={1} h="1px" bg="#E2E8F0" />
              </Flex>

              {/* Security banner */}
              <Box w="full" bg="#F0FDF4" border="1px solid" borderColor="#BBF7D0"
                borderRadius="xl" p={3}>
                <HStack spacing={3}>
                  <Flex w="32px" h="32px" flexShrink={0} borderRadius="lg"
                    bg="#4CAF1A" align="center" justify="center">
                    <Icon as={FiShield} color="white" fontSize="14px" />
                  </Flex>
                  <Box>
                    <Text fontSize="12px" fontWeight="700" color="#166534">
                      Secure. Reliable. Efficient.
                    </Text>
                    <Text fontSize="11px" color="#15803D">
                      Your data is protected with enterprise-grade security.
                    </Text>
                  </Box>
                </HStack>
              </Box>

              <Text fontSize="14px" color="#64748B" textAlign="center">
                Already have an account?{" "}
                <Link as={RouterLink} to="/signin" color="#002B6B" fontWeight="700"
                  _hover={{ color: "#4CAF1A", textDecoration: "none" }}>
                  Sign In
                </Link>
              </Text>
            </VStack>
          </form>

          {/* Footer */}
          <Box mt={6} pt={5} borderTopWidth="1px" borderColor="#F1F5F9" textAlign="center">
            <HStack justify="center" spacing={1}>
              <Text fontSize="12px">🌿</Text>
              <Text fontSize="12px" color="#94A3B8">
                Delivering{" "}
                <Text as="span" color="#002B6B" fontWeight="700">Purity</Text>,{" "}
                <Text as="span" color="#4CAF1A" fontWeight="700">Flavor</Text>{" "}
                &amp;{" "}
                <Text as="span" color="#D4A53A" fontWeight="700">Trust</Text>{" "}
                in Every Spice.
              </Text>
            </HStack>
          </Box>
        </Box>
      </Flex>
    </Grid>
  );
}
