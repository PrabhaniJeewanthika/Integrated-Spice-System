import { useState } from "react";
import { useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Box,
  Flex,
  Grid,
  Heading,
  Text,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  InputGroup,
  InputRightElement,
  IconButton,
  Button,
  Alert,
  AlertIcon,
  Icon,
  List,
  ListItem,
  ListIcon,
  Code,
  Link,
  Divider,
} from "@chakra-ui/react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { MdCheckCircle } from "react-icons/md";
import { useAuth } from "../context/AuthContext";

export default function SignIn() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || "/dashboard";

  if (isAuthenticated) {
    navigate(redirectTo, { replace: true });
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!form.username.trim() || !form.password.trim()) {
      setError("Please enter both username and password.");
      return;
    }
    setSubmitting(true);
    const result = await login(form);
    setSubmitting(false);
    if (result.success) {
      navigate(redirectTo, { replace: true });
    } else {
      setError(result.error);
    }
  };

  return (
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1fr 1fr" }}>
      {/* ── Left branding panel (Paradise Royal Blue) ── */}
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
        {/* Decorative green circle — top-right curve accent */}
        <Box
          position="absolute"
          top="-100px"
          right="-100px"
          w="380px"
          h="380px"
          bg="#4CAF1A"
          opacity={0.15}
          borderRadius="full"
        />
        {/* Secondary soft circle — bottom-left */}
        <Box
          position="absolute"
          bottom="-80px"
          left="-80px"
          w="280px"
          h="280px"
          bg="#4CAF1A"
          opacity={0.08}
          borderRadius="full"
        />

        <VStack align="flex-start" spacing={8} maxW="420px" zIndex={1}>
          {/* Logo + brand */}
          <HStack spacing={3}>
            <Flex
              align="center"
              justify="center"
              boxSize={14}
              borderRadius="xl"
              bg="whiteAlpha.100"
            >
              <Icon as={GiHotSpices} boxSize={8} color="#D4A53A" />
            </Flex>
            <Box>
              <Text fontWeight="extrabold" fontSize="xl" color="white" lineHeight="1.1">
                Paradise Spices
              </Text>
              <Text fontSize="sm" color="#4CAF1A" fontWeight="600">
                &amp; Herbs (Pvt) Ltd
              </Text>
            </Box>
          </HStack>

          <Box>
            <Heading
              fontSize="3xl"
              fontWeight="800"
              color="white"
              lineHeight="1.2"
              mb={3}
            >
              Integrated Spice
              <Text as="span" color="#4CAF1A"> Operations</Text>
              <br />System
            </Heading>
            <Text color="#EAF2FF" opacity={0.85} fontSize="md" lineHeight="1.6">
              A complete platform for inventory, production, supplier
              management, and AI-powered demand forecasting.
            </Text>
          </Box>

          <List spacing={4}>
            {[
              "Smart inventory & production tracking",
              "Demand & supply prediction (EWMA)",
              "Supplier ranking & SMS coordination",
              "Role-based access for your team",
            ].map((feat) => (
              <ListItem key={feat} display="flex" alignItems="center" gap={3} color="#EAF2FF">
                <ListIcon as={MdCheckCircle} color="#4CAF1A" boxSize={5} m={0} />
                <Text fontSize="sm">{feat}</Text>
              </ListItem>
            ))}
          </List>

          {/* Gold accent bar */}
          <Box
            h="3px"
            w="60px"
            borderRadius="full"
            bg="#D4A53A"
          />
          <Text fontSize="xs" color="whiteAlpha.500">
            Group IIT 21 — University Project 2025/26
          </Text>
        </VStack>
      </Flex>

      {/* ── Right form panel ── */}
      <Flex
        align="center"
        justify="center"
        bg="#F5F7FA"
        p={{ base: 4, md: 10 }}
      >
        <Box
          w="full"
          maxW="420px"
          bg="white"
          borderWidth="1px"
          borderColor="#E2E8F0"
          borderRadius="2xl"
          boxShadow="lg"
          p={{ base: 6, md: 10 }}
        >
          {/* Mobile logo (shown only below lg) */}
          <Flex
            display={{ base: "flex", lg: "none" }}
            align="center"
            gap={3}
            mb={6}
          >
            <Icon as={GiHotSpices} boxSize={8} color="#D4A53A" />
            <Text fontWeight="bold" fontSize="lg" color="#002B6B">
              Spice Paradise
            </Text>
          </Flex>

          <VStack align="flex-start" spacing={1} mb={8}>
            <Heading size="lg" color="#1E293B">Welcome back</Heading>
            <Text color="#64748B" fontSize="sm">
              Sign in to your operations dashboard.
            </Text>
          </VStack>

          {error && (
            <Alert status="error" borderRadius="lg" mb={5} fontSize="sm">
              <AlertIcon />
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <VStack spacing={5}>
              <FormControl isRequired>
                <FormLabel color="#475569" fontSize="sm" fontWeight="600">
                  Username
                </FormLabel>
                <Input
                  name="username"
                  type="text"
                  placeholder="Enter your username"
                  value={form.username}
                  onChange={handleChange}
                  autoComplete="username"
                  focusBorderColor="#4CAF1A"
                  borderColor="#CBD5E1"
                  borderRadius="lg"
                  _focus={{ boxShadow: "0 0 0 1px #4CAF1A" }}
                  autoFocus
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel color="#475569" fontSize="sm" fontWeight="600">
                  Password
                </FormLabel>
                <InputGroup>
                  <Input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    focusBorderColor="#4CAF1A"
                    borderColor="#CBD5E1"
                    borderRadius="lg"
                    _focus={{ boxShadow: "0 0 0 1px #4CAF1A" }}
                  />
                  <InputRightElement>
                    <IconButton
                      variant="ghost"
                      size="sm"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      icon={showPassword ? <FiEyeOff /> : <FiEye />}
                      color="#94A3B8"
                      onClick={() => setShowPassword((s) => !s)}
                    />
                  </InputRightElement>
                </InputGroup>
              </FormControl>

              {/* Forgot password */}
              <Flex w="full" justify="flex-end" mt={-2}>
                <Link
                  as={RouterLink}
                  to="/forgot-password"
                  fontSize="sm"
                  color="#4CAF1A"
                  fontWeight="600"
                  _hover={{ textDecoration: "underline" }}
                >
                  Forgot password?
                </Link>
              </Flex>

              {/* Primary gradient sign-in button */}
              <Button
                type="submit"
                w="full"
                h="44px"
                borderRadius="lg"
                bgGradient="linear(90deg, #0E7A2F, #4CAF1A)"
                color="white"
                fontWeight="700"
                fontSize="md"
                isLoading={submitting}
                loadingText="Signing in…"
                _hover={{
                  bgGradient: "linear(90deg, #085a20, #3d8d14)",
                  transform: "translateY(-1px)",
                  boxShadow: "0 4px 15px rgba(76,175,26,0.35)",
                }}
                _active={{ bgGradient: "linear(90deg, #064018, #2d6b0e)" }}
                transition="all 0.2s"
              >
                Sign In
              </Button>

              {/* Register link */}
              <HStack w="full" justify="center" spacing={1}>
                <Text fontSize="sm" color="#64748B">Don't have an account?</Text>
                <Link
                  as={RouterLink}
                  to="/register"
                  fontSize="sm"
                  color="#4CAF1A"
                  fontWeight="600"
                  _hover={{ textDecoration: "underline" }}
                >
                  Register
                </Link>
              </HStack>
            </VStack>
          </form>

          {/* Demo credentials */}
          <VStack
            align="flex-start"
            spacing={1}
            mt={7}
            pt={5}
            borderTopWidth="1px"
            borderColor="#E2E8F0"
            borderStyle="dashed"
          >
            <Text fontSize="xs" color="#94A3B8" fontWeight="600" textTransform="uppercase" letterSpacing="wide">
              Demo accounts
            </Text>
            <HStack spacing={2} flexWrap="wrap">
              <Code fontSize="xs" colorScheme="green">admin / admin123</Code>
              <Code fontSize="xs">staff / staff123</Code>
              <Code fontSize="xs">order / order123</Code>
            </HStack>
          </VStack>
        </Box>
      </Flex>
    </Grid>
  );
}
