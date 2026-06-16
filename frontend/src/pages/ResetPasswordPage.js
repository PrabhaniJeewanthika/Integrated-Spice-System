import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
  Box, Flex, VStack, HStack, Heading, Text, FormControl, FormLabel,
  FormErrorMessage, Input, InputGroup, InputRightElement, IconButton,
  Button, Alert, AlertIcon, Icon, Link, SimpleGrid, Image,
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiCheck, FiX, FiLock, FiAlertTriangle,
  FiCheckCircle, FiArrowLeft,
} from "react-icons/fi";
import { passwordResetConfirm } from "../api/auth";

// ── Password strength (same as RegisterPage) ──────────────────────────────────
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
        {[0, 1, 2, 3, 4].map((i) => (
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
              <Icon as={ok ? FiCheck : FiX} boxSize="10px" color={ok ? "green.500" : "gray.300"} />
              <Text fontSize="10px" color={ok ? "green.600" : "gray.400"}>{rule.label}</Text>
            </HStack>
          );
        })}
      </SimpleGrid>
    </Box>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const uid   = searchParams.get("uid")   || "";
  const token = searchParams.get("token") || "";

  const [form, setForm]               = useState({ new_password: "", confirm_password: "" });
  const [showPw, setShowPw]           = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errors, setErrors]           = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting]   = useState(false);
  const [success, setSuccess]         = useState(false);

  const strength = getStrength(form.new_password);

  // ── Invalid link ──────────────────────────────────────────────────────────
  if (!uid || !token) {
    return (
      <Flex minH="100vh" align="center" justify="center" bg="#F5F7FA" p={4}>
        <Box w="full" maxW="420px" bg="white" borderRadius="2xl" borderWidth="1px"
          borderColor="#E2E8F0" boxShadow="lg" p={10} textAlign="center">
          <Flex boxSize="72px" borderRadius="full" bg="red.50" align="center"
            justify="center" mx="auto" mb={5}>
            <Icon as={FiAlertTriangle} boxSize={9} color="red.400" />
          </Flex>
          <Heading size="md" color="#1E293B" mb={2}>Invalid Reset Link</Heading>
          <Text color="#64748B" fontSize="sm" mb={7} lineHeight="1.7">
            This password reset link is missing or malformed.
            Please request a new one.
          </Text>
          <VStack spacing={3}>
            <Button as={RouterLink} to="/forgot-password"
              w="full" h="44px" borderRadius="lg"
              bgGradient="linear(90deg, #1B5E20, #2E7D32)"
              color="white" fontWeight="700">
              Request New Link
            </Button>
            <Link as={RouterLink} to="/signin" fontSize="sm" color="#64748B">
              <HStack spacing={1} justify="center">
                <Icon as={FiArrowLeft} boxSize={3} />
                <Text>Back to Sign In</Text>
              </HStack>
            </Link>
          </VStack>
        </Box>
      </Flex>
    );
  }

  // ── Success state ─────────────────────────────────────────────────────────
  if (success) {
    return (
      <Flex minH="100vh" align="center" justify="center" bg="#F5F7FA" p={4}>
        <Box w="full" maxW="420px" bg="white" borderRadius="2xl" borderWidth="1px"
          borderColor="#E2E8F0" boxShadow="lg" p={10} textAlign="center">
          <Flex boxSize="72px" borderRadius="full" bg="green.50" align="center"
            justify="center" mx="auto" mb={5}>
            <Icon as={FiCheckCircle} boxSize={9} color="green.500" />
          </Flex>
          <Heading size="md" color="#1E293B" mb={2}>Password Reset!</Heading>
          <Text color="#64748B" fontSize="sm" mb={7} lineHeight="1.7">
            Your password has been updated successfully.
            You can now sign in with your new password.
          </Text>
          <Button as={RouterLink} to="/signin" w="full" h="44px" borderRadius="lg"
            bgGradient="linear(90deg, #1B5E20, #2E7D32)" color="white" fontWeight="700"
            _hover={{ bgGradient: "linear(90deg, #143F17, #27692A)" }}>
            Sign In Now
          </Button>
        </Box>
      </Flex>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────────
  function handleChange(e) {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
    setErrors((p) => ({ ...p, [name]: "" }));
    setServerError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!form.new_password)      errs.new_password = "Password is required.";
    else if (strength < 2)       errs.new_password = "Password is too weak.";
    if (!form.confirm_password)  errs.confirm_password = "Please confirm your password.";
    else if (form.new_password !== form.confirm_password)
      errs.confirm_password = "Passwords do not match.";

    if (Object.keys(errs).length) { setErrors(errs); return; }

    setSubmitting(true);
    setServerError("");
    try {
      await passwordResetConfirm({ uid, token, ...form });
      setSuccess(true);
    } catch (err) {
      const data = err?.response?.data;
      if (data && typeof data === "object") {
        const msg = data.detail || data.error || Object.values(data)[0];
        setServerError(Array.isArray(msg) ? msg[0] : msg || "Something went wrong.");
      } else {
        setServerError("Reset failed. Please request a new link.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Flex minH="100vh" align="center" justify="center" bg="#F5F7FA" p={4}>
      <Box
        w="full"
        maxW="420px"
        bg="white"
        borderRadius="2xl"
        borderWidth="1px"
        borderColor="#E2E8F0"
        boxShadow="lg"
        p={{ base: 7, md: 10 }}
        my={6}
      >
        {/* Logo */}
        <HStack spacing={3} mb={8}>
          <Image src="/logo.png" alt="Paradise Spices" boxSize="40px"
            objectFit="contain" borderRadius="full"
            fallback={<Text fontSize="24px">🌿</Text>} />
          <Box>
            <Text fontWeight="800" fontSize="15px" color="#1E293B" lineHeight="1.1">PARADISE</Text>
            <Text fontSize="10px" color="#2E7D32" fontWeight="700" letterSpacing="1.5px">SPICE PRODUCTS</Text>
          </Box>
        </HStack>

        <VStack align="flex-start" spacing={1} mb={7}>
          <Flex boxSize="52px" borderRadius="xl" bg="green.50"
            align="center" justify="center" mb={3}>
            <Icon as={FiLock} color="green.600" boxSize={6} />
          </Flex>
          <Heading size="lg" color="#1E293B">Set new password</Heading>
          <Text color="#64748B" fontSize="sm" lineHeight="1.6">
            Choose a strong password. It cannot be reused and must meet all
            requirements below.
          </Text>
        </VStack>

        {serverError && (
          <Alert status="error" borderRadius="lg" mb={5} fontSize="sm">
            <AlertIcon />{serverError}
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate autoComplete="off">
          <VStack spacing={5}>
            {/* New password */}
            <FormControl isRequired isInvalid={!!errors.new_password}>
              <FormLabel color="#475569" fontSize="sm" fontWeight="600">New Password</FormLabel>
              <InputGroup>
                <Input
                  name="new_password"
                  type={showPw ? "text" : "password"}
                  value={form.new_password}
                  onChange={handleChange}
                  placeholder="Create a strong password"
                  autoComplete="new-password"
                  autoFocus
                  focusBorderColor="#2E7D32"
                  borderColor="#CBD5E1"
                  borderRadius="lg"
                />
                <InputRightElement>
                  <IconButton variant="ghost" size="sm"
                    aria-label={showPw ? "Hide" : "Show"}
                    icon={showPw ? <FiEyeOff /> : <FiEye />}
                    color="#94A3B8"
                    onClick={() => setShowPw((s) => !s)} />
                </InputRightElement>
              </InputGroup>
              <FormErrorMessage fontSize="xs">{errors.new_password}</FormErrorMessage>
              <PasswordStrength password={form.new_password} />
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
                  focusBorderColor="#2E7D32"
                  borderColor="#CBD5E1"
                  borderRadius="lg"
                />
                <InputRightElement>
                  <IconButton variant="ghost" size="sm"
                    aria-label={showConfirm ? "Hide" : "Show"}
                    icon={showConfirm ? <FiEyeOff /> : <FiEye />}
                    color="#94A3B8"
                    onClick={() => setShowConfirm((s) => !s)} />
                </InputRightElement>
              </InputGroup>
              {form.confirm_password && (
                <HStack mt={1} spacing={1}>
                  <Icon
                    as={form.new_password === form.confirm_password ? FiCheck : FiX}
                    boxSize={3}
                    color={form.new_password === form.confirm_password ? "green.500" : "red.400"}
                  />
                  <Text
                    fontSize="xs"
                    color={form.new_password === form.confirm_password ? "green.500" : "red.400"}
                  >
                    {form.new_password === form.confirm_password
                      ? "Passwords match"
                      : "Passwords do not match"}
                  </Text>
                </HStack>
              )}
              <FormErrorMessage fontSize="xs">{errors.confirm_password}</FormErrorMessage>
            </FormControl>

            {/* Submit */}
            <Button
              type="submit"
              w="full"
              h="48px"
              borderRadius="lg"
              bgGradient="linear(90deg, #1B5E20, #2E7D32)"
              color="white"
              fontWeight="700"
              fontSize="md"
              isLoading={submitting}
              loadingText="Resetting…"
              _hover={{
                bgGradient: "linear(90deg, #143F17, #27692A)",
                transform: "translateY(-1px)",
                boxShadow: "0 4px 15px rgba(76,175,26,0.35)",
              }}
              _active={{ bgGradient: "linear(90deg, #0D2A0F, #1B5E20)" }}
              transition="all 0.2s"
            >
              Reset Password
            </Button>

            <Link as={RouterLink} to="/forgot-password" fontSize="sm" color="#64748B">
              <HStack spacing={1} justify="center">
                <Icon as={FiArrowLeft} boxSize={3} />
                <Text>Request a different link</Text>
              </HStack>
            </Link>
          </VStack>
        </form>
      </Box>
    </Flex>
  );
}
