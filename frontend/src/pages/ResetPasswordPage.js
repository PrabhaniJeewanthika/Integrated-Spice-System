import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
  Box, Flex, VStack, HStack, Heading, Text,
  FormControl, FormLabel, FormErrorMessage,
  Input, InputGroup, InputRightElement, IconButton,
  Button, Alert, AlertIcon, Icon, Link, SimpleGrid,
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiCheck, FiX, FiLock,
  FiAlertTriangle, FiCheckCircle, FiArrowLeft,
} from "react-icons/fi";
import { passwordResetConfirm } from "../api/auth";
import AuthLayout from "../components/AuthLayout";

// ── Password strength (same rules as RegisterPage) ────────────────────────────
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
  borderRadius: "xl",
  borderColor: "#F8FAFC",
  borderWidth: "1.5px",
  bg: "#F8FAFC",
  h: "50px",
  fontSize: "15px",
  _placeholder: { color: "#A0AEC0" },
  _focus: {
    borderColor: "#75B841",
    bg: "white",
    boxShadow: "0 0 0 3px rgba(117,184,65,0.11)",
  },
  _hover: { borderColor: "#75B841" },
};

const LABEL_STYLE = {
  color: "#475569",
  fontSize: "xs",
  fontWeight: "700",
  textTransform: "uppercase",
  letterSpacing: "0.5px",
  mb: 1,
};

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
      <AuthLayout>
        <Flex justify="center" mb={5}>
          <Flex
            boxSize="72px" borderRadius="full"
            bg="red.50" align="center" justify="center"
          >
            <Icon as={FiAlertTriangle} boxSize={9} color="red.400" />
          </Flex>
        </Flex>

        <VStack spacing={1} textAlign="center" mb={7}>
          <Heading fontSize="21px" fontWeight="800" color="#1E293B">Invalid Reset Link</Heading>
          <Text color="#64748B" fontSize="sm" lineHeight="1.7" mt={1}>
            This password reset link is missing or malformed.
            Please request a new one.
          </Text>
        </VStack>

        <VStack spacing={3}>
          <Button
            as={RouterLink} to="/forgot-password"
            w="full" h="48px" borderRadius="xl"
            bg="#75B841" color="white" fontWeight="700"
            _hover={{ bg: "#388E3C", transform: "translateY(-1px)" }}
            transition="all 0.2s"
          >
            Request New Link
          </Button>
          <Link as={RouterLink} to="/signin" fontSize="sm" color="#64748B">
            <HStack spacing={1} justify="center">
              <Icon as={FiArrowLeft} boxSize={3} />
              <Text>Back to Sign In</Text>
            </HStack>
          </Link>
        </VStack>
      </AuthLayout>
    );
  }

  // ── Success state ─────────────────────────────────────────────────────────
  if (success) {
    return (
      <AuthLayout>
        <Flex justify="center" mb={5}>
          <Flex
            boxSize="72px" borderRadius="full"
            bg="#E8F5E9" align="center" justify="center"
          >
            <Icon as={FiCheckCircle} boxSize={9} color="#75B841" />
          </Flex>
        </Flex>

        <VStack spacing={1} textAlign="center" mb={7}>
          <Heading fontSize="21px" fontWeight="800" color="#1E293B">Password Reset!</Heading>
          <Text color="#64748B" fontSize="sm" lineHeight="1.7" mt={1}>
            Your password has been updated successfully.
            You can now sign in with your new password.
          </Text>
        </VStack>

        <Button
          as={RouterLink} to="/signin"
          w="full" h="50px" borderRadius="xl"
          bg="#75B841" color="white" fontWeight="700" fontSize="15px"
          _hover={{
            bg: "#388E3C",
            transform: "translateY(-1px)",
            boxShadow: "0 6px 24px rgba(117,184,65,0.42)",
          }}
          transition="all 0.2s"
        >
          Sign In Now
        </Button>
      </AuthLayout>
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
    if (!form.new_password)     errs.new_password = "Password is required.";
    else if (strength < 2)      errs.new_password = "Password is too weak.";
    if (!form.confirm_password) errs.confirm_password = "Please confirm your password.";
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
    <AuthLayout>
      {/* Header */}
      <VStack align="flex-start" spacing={1} mb={7}>
        <Flex
          boxSize="52px" borderRadius="xl"
          bg="#E8F5E9" align="center" justify="center" mb={3}
        >
          <Icon as={FiLock} color="#75B841" boxSize={6} />
        </Flex>
        <Heading fontSize="22px" fontWeight="800" color="#1E293B">Set new password</Heading>
        <Text color="#64748B" fontSize="sm" lineHeight="1.7" mt={1}>
          Choose a strong password. It cannot be reused and must meet all requirements below.
        </Text>
      </VStack>

      {serverError && (
        <Alert status="error" borderRadius="xl" mb={5} fontSize="sm">
          <AlertIcon />{serverError}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <VStack spacing={5}>
          {/* New password */}
          <FormControl isRequired isInvalid={!!errors.new_password}>
            <FormLabel {...LABEL_STYLE}>New Password</FormLabel>
            <InputGroup>
              <Input
                name="new_password"
                type={showPw ? "text" : "password"}
                value={form.new_password}
                onChange={handleChange}
                placeholder="Create a strong password"
                autoComplete="new-password"
                autoFocus
                {...INPUT_STYLE}
              />
              <InputRightElement h="50px">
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
            <FormErrorMessage fontSize="xs">{errors.new_password}</FormErrorMessage>
            <PasswordStrength password={form.new_password} />
          </FormControl>

          {/* Confirm password */}
          <FormControl isRequired isInvalid={!!errors.confirm_password}>
            <FormLabel {...LABEL_STYLE}>Confirm Password</FormLabel>
            <InputGroup>
              <Input
                name="confirm_password"
                type={showConfirm ? "text" : "password"}
                value={form.confirm_password}
                onChange={handleChange}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                {...INPUT_STYLE}
              />
              <InputRightElement h="50px">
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
            w="full" h="50px"
            borderRadius="xl"
            bg="#75B841" color="white"
            fontWeight="700" fontSize="15px"
            isLoading={submitting}
            loadingText="Resetting…"
            _hover={{
              bg: "#388E3C",
              transform: "translateY(-1px)",
              boxShadow: "0 6px 24px rgba(117,184,65,0.42)",
            }}
            _active={{ bg: "#27692A", transform: "translateY(0)" }}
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
    </AuthLayout>
  );
}
