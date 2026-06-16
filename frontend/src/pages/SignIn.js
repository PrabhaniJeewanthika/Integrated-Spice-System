import { useState, useEffect } from "react";
import { useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Box, Flex, Grid, Heading, Text, VStack, HStack,
  FormControl, Input, InputGroup, InputLeftElement, InputRightElement,
  IconButton, Button, Alert, AlertIcon, Icon, Link, Checkbox,
  PinInput, PinInputField, Image,
} from "@chakra-ui/react";
import {
  FiEye, FiEyeOff, FiShield, FiUser, FiLock, FiArrowRight,
} from "react-icons/fi";
import { useAuth } from "../context/AuthContext";
import { mfaLoginVerify } from "../api/auth";

// ── Brand left panel ──────────────────────────────────────────────────────────
function BrandPanel() {
  return (
    <Flex
      display={{ base: "none", lg: "flex" }}
      direction="column"
      bg="#1E293B"
      position="relative"
      overflow="hidden"
      p={10}
      minH="100vh"
    >
      {/* Decorative circles */}
      <Box position="absolute" top="-60px" right="-60px" w="260px" h="260px"
        bg="#2E7D32" opacity={0.1} borderRadius="full" />
      <Box position="absolute" bottom="120px" left="-80px" w="220px" h="220px"
        bg="#2E7D32" opacity={0.07} borderRadius="full" />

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
          <Text fontSize="11px" color="#2E7D32" fontWeight="700"
            letterSpacing="2px" textTransform="uppercase">
            Spice Products
          </Text>
        </Box>
      </Flex>

      {/* Title */}
      <Box zIndex={1} mb={8}>
        <Heading
          fontSize="38px"
          fontWeight="900"
          color="white"
          lineHeight="1.15"
          letterSpacing="-0.8px"
          mb={4}
        >
          Integrated Spice<br />
          <Text as="span" color="#2E7D32">Operations</Text> System
        </Heading>
        <Text color="whiteAlpha.700" fontSize="15px" lineHeight="1.7" maxW="340px">
          A complete platform for inventory, production, supplier management,
          and AI-powered demand forecasting.
        </Text>
      </Box>

      {/* Role badges */}
      <Box zIndex={1} mb={10}>
        <Text color="whiteAlpha.600" fontSize="13px" mb={3}>
          Role-based access for
        </Text>
        <HStack spacing={2} flexWrap="wrap">
          {[
            { label: "Admin",            color: "#2E7D32" },
            { label: "Production Staff", color: "#60A5FA" },
            { label: "Order Manager",    color: "#FB923C" },
          ].map(({ label, color }) => (
            <Box
              key={label}
              px={3} py={1}
              borderRadius="full"
              border="1px solid"
              borderColor={`${color}55`}
              bg={`${color}18`}
            >
              <Text fontSize="12px" fontWeight="700" color={color}>{label}</Text>
            </Box>
          ))}
        </HStack>
      </Box>

      {/* Spice image decorative area */}
      <Box
        position="absolute"
        bottom={0}
        left={0}
        right={0}
        h="220px"
        bgGradient="linear(to-t, rgba(0,20,60,0.95), transparent)"
        zIndex={1}
      />
      <Image
        src="/spices-bg.png"
        alt=""
        position="absolute"
        bottom={0}
        left={0}
        right={0}
        w="full"
        h="220px"
        objectFit="cover"
        objectPosition="top"
        opacity={0.5}
        fallback={<Box />}
      />

      {/* Footer */}
      <Box position="absolute" bottom={5} left={10} zIndex={2}>
        <Text fontSize="11px" color="whiteAlpha.400" letterSpacing="0.5px">
          Group IIT 21 — University Project 2025/26
        </Text>
      </Box>
    </Flex>
  );
}

// ── Main sign-in page ─────────────────────────────────────────────────────────
export default function SignIn() {
  const { login, isAuthenticated } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  const [form, setForm]         = useState({ username: "", password: "", remember_me: false });
  const [showPw, setShowPw]     = useState(false);
  const [error, setError]       = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [mfaToken, setMfaToken] = useState(null);
  const [otp, setOtp]           = useState("");
  const [mfaLoading, setMfaLoading] = useState(false);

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
      <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1fr 1fr" }}>
        <BrandPanel />
        <Flex align="center" justify="center" bg="#F5F7FA" p={{ base: 4, md: 10 }}>
          <Box w="full" maxW="420px" bg="white" borderWidth="1px" borderColor="#E2E8F0"
            borderRadius="2xl" boxShadow="xl" p={{ base: 6, md: 10 }}>
            <Flex justify="center" mb={5}>
              <Flex w="64px" h="64px" borderRadius="20px" bg="blue.50"
                align="center" justify="center">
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
              <Alert status="error" borderRadius="lg" mb={5} fontSize="sm">
                <AlertIcon />{error}
              </Alert>
            )}
            <VStack spacing={6}>
              <HStack justify="center">
                <PinInput otp size="lg" value={otp} onChange={setOtp} onComplete={handleMFAVerify}>
                  {[0,1,2,3,4,5].map((i) => (
                    <PinInputField key={i} borderColor="#CBD5E1" focusBorderColor="#2E7D32"
                      borderRadius="10px" fontWeight="700" fontSize="xl" />
                  ))}
                </PinInput>
              </HStack>
              <Button w="full" h="48px" borderRadius="xl"
                bgGradient="linear(135deg, #1B5E20, #2E7D32)" color="white"
                fontWeight="700" fontSize="15px" isLoading={mfaLoading}
                loadingText="Verifying…" onClick={handleMFAVerify}
                isDisabled={otp.length < 6}
                _hover={{ bgGradient: "linear(135deg, #143F17, #27692A)", transform: "translateY(-1px)" }}
                transition="all 0.2s">
                Verify Code
              </Button>
              <Button variant="ghost" size="sm" color="#64748B"
                onClick={() => { setMfaToken(null); setOtp(""); setError(""); }}>
                ← Back to sign in
              </Button>
            </VStack>
          </Box>
        </Flex>
      </Grid>
    );
  }

  // ── Login form ────────────────────────────────────────────────────────────
  return (
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1fr 1fr" }}>
      <BrandPanel />

      <Flex
        align="center"
        justify="center"
        bg="#F0F4F8"
        p={{ base: 4, md: 10 }}
        minH="100vh"
        position="relative"
      >
        {/* Subtle background pattern */}
        <Box
          position="absolute" inset={0} opacity={0.03}
          backgroundImage="radial-gradient(circle, #1E293B 1px, transparent 1px)"
          backgroundSize="24px 24px"
        />

        <Box
          w="full"
          maxW="460px"
          bg="white"
          borderRadius="2xl"
          boxShadow="0 8px 40px rgba(0,43,107,0.1), 0 2px 8px rgba(0,0,0,0.06)"
          border="1px solid"
          borderColor="#E8EFF6"
          p={{ base: 7, md: 10 }}
          position="relative"
          zIndex={1}
        >
          {/* Mobile logo */}
          <Flex display={{ base: "flex", lg: "none" }} align="center" gap={3} mb={7}>
            <Image src="/logo.png" alt="Paradise Spices" boxSize="40px"
              objectFit="contain" borderRadius="full"
              fallback={<Text fontSize="24px">🌿</Text>} />
            <Text fontWeight="800" fontSize="16px" color="#1E293B">Paradise Spices</Text>
          </Flex>

          {/* Header */}
          <VStack align="center" spacing={1} mb={8}>
            <HStack spacing={2} mb={1}>
              <Text fontSize="15px">🌿</Text>
              <Text fontSize="14px" fontWeight="700" color="#2E7D32">Welcome back!</Text>
            </HStack>
            <Heading fontSize="26px" fontWeight="800" color="#1E293B" letterSpacing="-0.5px">
              Sign in to your account
            </Heading>
            <Text color="#64748B" fontSize="14px" textAlign="center" mt={1}>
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
                  <InputLeftElement pointerEvents="none" pl={1}>
                    <Icon as={FiUser} color="#2E7D32" fontSize="18px" />
                  </InputLeftElement>
                  <Input
                    name="username"
                    type="text"
                    placeholder="Enter your username"
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    autoComplete="username"
                    autoFocus
                    pl="44px"
                    borderRadius="xl"
                    borderColor="#D1E0F0"
                    borderWidth="1.5px"
                    bg="#F8FAFC"
                    fontSize="15px"
                    h="52px"
                    _placeholder={{ color: "#A0AEC0" }}
                    _focus={{
                      borderColor: "#2E7D32",
                      bg: "white",
                      boxShadow: "0 0 0 3px rgba(76,175,26,0.12)",
                    }}
                    _hover={{ borderColor: "#2E7D32" }}
                  />
                </InputGroup>
              </FormControl>

              {/* Password */}
              <FormControl isRequired>
                <InputGroup size="lg">
                  <InputLeftElement pointerEvents="none" pl={1}>
                    <Icon as={FiLock} color="#2E7D32" fontSize="18px" />
                  </InputLeftElement>
                  <Input
                    name="password"
                    type={showPw ? "text" : "password"}
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    autoComplete="current-password"
                    pl="44px"
                    borderRadius="xl"
                    borderColor="#D1E0F0"
                    borderWidth="1.5px"
                    bg="#F8FAFC"
                    fontSize="15px"
                    h="52px"
                    _placeholder={{ color: "#A0AEC0" }}
                    _focus={{
                      borderColor: "#2E7D32",
                      bg: "white",
                      boxShadow: "0 0 0 3px rgba(76,175,26,0.12)",
                    }}
                    _hover={{ borderColor: "#2E7D32" }}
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

              {/* Remember me + forgot */}
              <Flex w="full" justify="space-between" align="center">
                <Checkbox
                  colorScheme="green"
                  isChecked={form.remember_me}
                  onChange={(e) => setForm({ ...form, remember_me: e.target.checked })}
                  borderColor="#CBD5E1"
                >
                  <Text fontSize="14px" color="#475569" fontWeight="500">Remember me</Text>
                </Checkbox>
                <Link as={RouterLink} to="/forgot-password" fontSize="14px"
                  color="#1E293B" fontWeight="600"
                  _hover={{ color: "#2E7D32", textDecoration: "none" }}>
                  Forgot password?
                </Link>
              </Flex>

              {/* Sign in button */}
              <Button
                type="submit"
                w="full"
                h="52px"
                borderRadius="xl"
                bg="#2E7D32"
                color="white"
                fontWeight="700"
                fontSize="16px"
                rightIcon={<FiArrowRight />}
                isLoading={submitting}
                loadingText="Signing in…"
                _hover={{
                  bg: "#388E3C",
                  transform: "translateY(-1px)",
                  boxShadow: "0 6px 20px rgba(76,175,26,0.4)",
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
                w="full"
                bg="#E8F5E9"
                border="1px solid"
                borderColor="#A5D6A7"
                borderRadius="xl"
                p={4}
              >
                <HStack spacing={3}>
                  <Flex
                    w="36px" h="36px" flexShrink={0}
                    borderRadius="lg"
                    bg="#2E7D32"
                    align="center"
                    justify="center"
                  >
                    <Icon as={FiShield} color="white" fontSize="16px" />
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
              <Text fontSize="14px" color="#64748B" textAlign="center">
                Don't have an account?{" "}
                <Link as={RouterLink} to="/register" color="#1E293B" fontWeight="700"
                  _hover={{ color: "#2E7D32", textDecoration: "none" }}>
                  Register
                </Link>
              </Text>
            </VStack>
          </form>

          {/* Footer */}
          <Box mt={8} pt={5} borderTopWidth="1px" borderColor="#F1F5F9" textAlign="center">
            <HStack justify="center" spacing={1}>
              <Text fontSize="12px">🌿</Text>
              <Text fontSize="12px" color="#94A3B8">
                Delivering{" "}
                <Text as="span" color="#1E293B" fontWeight="700">Purity</Text>,{" "}
                <Text as="span" color="#2E7D32" fontWeight="700">Flavor</Text>{" "}
                &amp;{" "}
                <Text as="span" color="#F4A300" fontWeight="700">Trust</Text>{" "}
                in Every Spice.
              </Text>
            </HStack>
          </Box>
        </Box>
      </Flex>
    </Grid>
  );
}
