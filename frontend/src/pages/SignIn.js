import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Box, Flex, HStack, VStack, Heading, Text, FormControl,
  Input, InputGroup, InputLeftElement, InputRightElement,
  IconButton, Button, Alert, AlertIcon, Icon, Link, Checkbox,
  PinInput, PinInputField,
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiShield, FiUser, FiLock, FiArrowRight,
} from "react-icons/fi";
import { useAuth } from "../context/AuthContext";
import { mfaLoginVerify } from "../api/auth";
import AuthLayout from "../components/AuthLayout";

const INPUT_STYLE = {
  pl: "44px",
  borderRadius: "xl",
  borderColor: "#D1E0F0",
  borderWidth: "1.5px",
  bg: "#F8FAFC",
  fontSize: "15px",
  h: "52px",
  _placeholder: { color: "#A0AEC0" },
  _focus: {
    borderColor: "#2E7D32",
    bg: "white",
    boxShadow: "0 0 0 3px rgba(46,125,50,0.11)",
  },
  _hover: { borderColor: "#2E7D32" },
  transition: "all 0.2s ease",
};

export default function SignIn() {
  const { login, isAuthenticated } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  const [form, setForm]             = useState({ username: "", password: "", remember_me: false });
  const [showPw, setShowPw]         = useState(false);
  const [error, setError]           = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [mfaToken, setMfaToken]       = useState(null);
  const [otp, setOtp]                 = useState("");
  const [mfaLoading, setMfaLoading]   = useState(false);

  const redirectTo = location.state?.from?.pathname || "/dashboard";
  useEffect(() => {
    if (isAuthenticated) navigate(redirectTo, { replace: true });
  }, [isAuthenticated, navigate, redirectTo]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.username.trim() || !form.password.trim()) {
      setError("Please enter both username and password.");
      return;
    }
    setSubmitting(true);
    const result = await login({ ...form });
    setSubmitting(false);
    if (result.success) {
      navigate(redirectTo, { replace: true });
    } else if (result.mfa_required) {
      setMfaToken(result.mfa_token);
    } else {
      setError(result.error);
    }
  };

  const handleMFAVerify = async () => {
    if (otp.length < 6) return;
    setMfaLoading(true);
    setError("");
    try {
      await mfaLoginVerify({ mfa_token: mfaToken, otp_code: otp });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.error || "Invalid code. Try again.");
      setOtp("");
    } finally {
      setMfaLoading(false);
    }
  };

  // ── MFA step ─────────────────────────────────────────────────────────────
  if (mfaToken) {
    return (
      <AuthLayout>
        <Flex justify="center" mb={5}>
          <Flex w="64px" h="64px" borderRadius="20px" bg="blue.50" align="center" justify="center">
            <Icon as={FiShield} boxSize={8} color="blue.500" />
          </Flex>
        </Flex>

        <VStack align="center" spacing={1} mb={6}>
          <Heading size="md" color="#1E293B">Two-Factor Authentication</Heading>
          <Text color="#64748B" fontSize="sm" textAlign="center">
            Enter the 6-digit code from your authenticator app.
          </Text>
        </VStack>

        {error && (
          <Alert status="error" borderRadius="xl" mb={5} fontSize="sm">
            <AlertIcon />{error}
          </Alert>
        )}

        <VStack spacing={6}>
          <HStack justify="center">
            <PinInput otp size="lg" value={otp} onChange={setOtp} onComplete={handleMFAVerify}>
              {[0,1,2,3,4,5].map((i) => (
                <PinInputField
                  key={i}
                  borderColor="#CBD5E1"
                  focusBorderColor="#2E7D32"
                  borderRadius="10px"
                  fontWeight="700"
                  fontSize="xl"
                />
              ))}
            </PinInput>
          </HStack>

          <Button
            w="full" h="50px" borderRadius="xl"
            bg="#2E7D32" color="white"
            fontWeight="700" fontSize="15px"
            isLoading={mfaLoading} loadingText="Verifying…"
            onClick={handleMFAVerify}
            isDisabled={otp.length < 6}
            _hover={{ bg: "#388E3C", transform: "translateY(-1px)", boxShadow: "0 6px 20px rgba(46,125,50,0.4)" }}
            _active={{ bg: "#27692A", transform: "translateY(0)" }}
            transition="all 0.2s"
          >
            Verify Code
          </Button>

          <Button
            variant="ghost" size="sm" color="#64748B"
            onClick={() => { setMfaToken(null); setOtp(""); setError(""); }}
          >
            ← Back to sign in
          </Button>
        </VStack>
      </AuthLayout>
    );
  }

  // ── Login form ────────────────────────────────────────────────────────────
  return (
    <AuthLayout>
      {/* Header */}
      <VStack align="center" spacing={1} mb={8}>
        <Box
          display="inline-flex" px={4} py={1.5}
          bg="#E8F5E9" borderRadius="full" mb={2}
        >
          <HStack spacing={2}>
            <Text fontSize="13px">🌿</Text>
            <Text fontSize="12px" fontWeight="700" color="#2E7D32" letterSpacing="0.3px">
              Welcome back!
            </Text>
          </HStack>
        </Box>
        <Heading fontSize="25px" fontWeight="800" color="#1E293B" letterSpacing="-0.5px">
          Sign in to your account
        </Heading>
        <Text color="#64748B" fontSize="13px" textAlign="center" mt={1}>
          Access your dashboard and manage operations seamlessly.
        </Text>
      </VStack>

      {error && (
        <Alert status="error" borderRadius="xl" mb={5} fontSize="sm">
          <AlertIcon />{error}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <VStack spacing={4}>
          {/* Username */}
          <FormControl isRequired>
            <InputGroup size="lg">
              <InputLeftElement pointerEvents="none" pl={1} h="52px">
                <Icon as={FiUser} color="#2E7D32" fontSize="17px" />
              </InputLeftElement>
              <Input
                name="username"
                type="text"
                placeholder="Enter your username"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                autoComplete="username"
                autoFocus
                {...INPUT_STYLE}
              />
            </InputGroup>
          </FormControl>

          {/* Password */}
          <FormControl isRequired>
            <InputGroup size="lg">
              <InputLeftElement pointerEvents="none" pl={1} h="52px">
                <Icon as={FiLock} color="#2E7D32" fontSize="17px" />
              </InputLeftElement>
              <Input
                name="password"
                type={showPw ? "text" : "password"}
                placeholder="Enter your password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="current-password"
                {...INPUT_STYLE}
              />
              <InputRightElement h="52px">
                <IconButton
                  variant="ghost" size="sm"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  icon={showPw ? <FiEyeOff /> : <FiEye />}
                  color="#94A3B8"
                  onClick={() => setShowPw((s) => !s)}
                  _hover={{ color: "#2E7D32", bg: "transparent" }}
                />
              </InputRightElement>
            </InputGroup>
          </FormControl>

          {/* Remember me + Forgot */}
          <Flex w="full" justify="space-between" align="center">
            <Checkbox
              colorScheme="green"
              isChecked={form.remember_me}
              onChange={(e) => setForm({ ...form, remember_me: e.target.checked })}
              borderColor="#CBD5E1"
            >
              <Text fontSize="13px" color="#475569" fontWeight="500">Remember me</Text>
            </Checkbox>
            <Link
              as={RouterLink} to="/forgot-password"
              fontSize="13px" color="#1E293B" fontWeight="600"
              _hover={{ color: "#2E7D32", textDecoration: "none" }}
            >
              Forgot password?
            </Link>
          </Flex>

          {/* Sign in button */}
          <Button
            type="submit"
            w="full" h="52px"
            borderRadius="xl"
            bg="#2E7D32" color="white"
            fontWeight="700" fontSize="16px"
            rightIcon={<FiArrowRight />}
            isLoading={submitting}
            loadingText="Signing in…"
            _hover={{
              bg: "#388E3C",
              transform: "translateY(-1px)",
              boxShadow: "0 6px 24px rgba(46,125,50,0.42)",
            }}
            _active={{ bg: "#27692A", transform: "translateY(0)" }}
            transition="all 0.2s"
            mt={1}
          >
            Sign In
          </Button>

          {/* Divider */}
          <Flex align="center" w="full" gap={3}>
            <Box flex={1} h="1px" bg="#E2E8F0" />
            <Text fontSize="12px" color="#94A3B8">or</Text>
            <Box flex={1} h="1px" bg="#E2E8F0" />
          </Flex>

          {/* Security banner */}
          <Box
            w="full" bg="#E8F5E9"
            border="1px solid" borderColor="#A5D6A7"
            borderRadius="xl" p={4}
          >
            <HStack spacing={3}>
              <Flex
                w="36px" h="36px" flexShrink={0}
                borderRadius="lg" bg="#2E7D32"
                align="center" justify="center"
              >
                <Icon as={FiShield} color="white" fontSize="15px" />
              </Flex>
              <Box>
                <Text fontSize="13px" fontWeight="700" color="#1B5E20">
                  Secure. Reliable. Efficient.
                </Text>
                <Text fontSize="12px" color="#2E7D32">
                  Your data is protected with enterprise-grade security.
                </Text>
              </Box>
            </HStack>
          </Box>

          {/* Register link */}
          <Text fontSize="13px" color="#64748B" textAlign="center">
            Don't have an account?{" "}
            <Link
              as={RouterLink} to="/register"
              color="#1E293B" fontWeight="700"
              _hover={{ color: "#2E7D32", textDecoration: "none" }}
            >
              Register
            </Link>
          </Text>
        </VStack>
      </form>
    </AuthLayout>
  );
}
