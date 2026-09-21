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
import AuthLayout from "../components/AuthLayout";

const INPUT_STYLE = {
  pl: "44px",
  borderRadius: "xl",
  borderColor: "gray.200",
  borderWidth: "1px",
  bg: "white",
  fontSize: "15px",
  h: "54px",
  _placeholder: { color: "#94A3B8" },
  _focus: {
    borderColor: "#75B841",
    bg: "white",
    boxShadow: "0 0 0 4px rgba(117,184,65,0.15)",
  },
  _hover: { borderColor: "#75B841" },
  transition: "all 0.2s ease",
};

export default function SignIn() {
  const { login, verifyMfa, isAuthenticated } = useAuth();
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
    console.log("SignIn useEffect: isAuthenticated is", isAuthenticated);
    if (isAuthenticated) {
      console.log("Navigating to", redirectTo);
      navigate(redirectTo, { replace: true });
    }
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
      // Handled by useEffect when isAuthenticated becomes true
    } else if (result.mfa_required) {
      setMfaToken(result.mfa_token);
    } else {
      setError(result.error);
    }
  };

  const handleMFAVerify = async (completedOtp) => {
    const finalOtp = typeof completedOtp === "string" ? completedOtp : otp;
    console.log("handleMFAVerify started. finalOtp:", finalOtp, "length:", finalOtp.length);
    if (finalOtp.length < 6) {
      console.log("Final OTP less than 6 digits, returning early.");
      return;
    }
    setMfaLoading(true);
    setError("");
    try {
      console.log("Calling verifyMfa...");
      await verifyMfa(mfaToken, finalOtp);
      console.log("verifyMfa success! Waiting for useEffect to navigate.");
    } catch (err) {
      console.log("verifyMfa failed. Error:", err);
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
        <Box 
          bg="white" 
          p={10} 
          borderRadius="3xl" 
          boxShadow="0 10px 40px rgba(0,0,0,0.08)"
          border="1px solid rgba(255,255,255,0.5)"
        >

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
              <PinInput otp size="lg" value={otp} onChange={setOtp} onComplete={(val) => handleMFAVerify(val)}>
                {[0,1,2,3,4,5].map((i) => (
                  <PinInputField
                    key={i}
                    borderColor="#D1D5DB"
                    focusBorderColor="#75B841"
                    borderRadius="10px"
                    fontWeight="700"
                    fontSize="xl"
                  />
                ))}
              </PinInput>
            </HStack>

            <Button
              w="full" h="50px" borderRadius="xl"
              bg="#75B841" color="white"
              fontWeight="700" fontSize="15px"
              isLoading={mfaLoading} loadingText="Verifying…"
              onClick={handleMFAVerify}
              isDisabled={otp.length < 6}
              _hover={{ bg: "#388E3C", transform: "translateY(-1px)", boxShadow: "0 6px 20px rgba(117,184,65,0.4)" }}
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
        </Box>
      </AuthLayout>
    );
  }

  // ── Login form ────────────────────────────────────────────────────────────
  return (
    <AuthLayout>
      <Box 
        bg="white" 
        p={10} 
        borderRadius="3xl" 
        boxShadow="0 10px 40px rgba(0,0,0,0.08)"
        border="1px solid rgba(255,255,255,0.5)"
      >

        {/* Header */}
        <VStack align="flex-start" spacing={2} mb={8}>
          <Heading fontSize="32px" fontWeight="800" color="#1E293B" letterSpacing="-1px">
            Welcome Back
          </Heading>
          <Text color="#6B7280" fontSize="15px">
            Sign in to access your dashboard and manage operations.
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
                <Icon as={FiUser} color="#75B841" fontSize="17px" />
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
                <Icon as={FiLock} color="#75B841" fontSize="17px" />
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
                  color="#6B7280"
                  onClick={() => setShowPw((s) => !s)}
                  _hover={{ color: "#75B841", bg: "transparent" }}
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
              borderColor="#D1D5DB"
            >
              <Text fontSize="13px" color="#475569" fontWeight="500">Remember me</Text>
            </Checkbox>
            <Link
              as={RouterLink} to="/forgot-password"
              fontSize="13px" color="#1E293B" fontWeight="600"
              _hover={{ color: "#75B841", textDecoration: "none" }}
            >
              Forgot password?
            </Link>
          </Flex>

          {/* Sign in button */}
          <Button
            type="submit"
            w="full" h="52px"
            borderRadius="xl"
            bg="#75B841" color="white"
            fontWeight="700" fontSize="16px"
            rightIcon={<FiArrowRight />}
            isLoading={submitting}
            loadingText="Signing in…"
            _hover={{
              bg: "#388E3C",
              transform: "translateY(-1px)",
              boxShadow: "0 6px 24px rgba(117,184,65,0.42)",
            }}
            _active={{ bg: "#27692A", transform: "translateY(0)" }}
            transition="all 0.2s"
            mt={4}
          >
            Sign In
          </Button>

          {/* Divider */}
          <Flex align="center" w="full" gap={3}>
            <Box flex={1} h="1px" bg="#D1D5DB" />
            <Text fontSize="12px" color="#6B7280">or</Text>
            <Box flex={1} h="1px" bg="#D1D5DB" />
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
                borderRadius="lg" bg="#75B841"
                align="center" justify="center"
              >
                <Icon as={FiShield} color="white" fontSize="15px" />
              </Flex>
              <Box>
                <Text fontSize="13px" fontWeight="700" color="#579B52">
                  Secure. Reliable. Efficient.
                </Text>
                <Text fontSize="12px" color="#75B841">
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
              _hover={{ color: "#75B841", textDecoration: "none" }}
            >
              Register
            </Link>
          </Text>
        </VStack>
      </form>
      </Box>
    </AuthLayout>
  );
}
