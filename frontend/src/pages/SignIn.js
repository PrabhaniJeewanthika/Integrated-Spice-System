import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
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
  useColorModeValue,
} from "@chakra-ui/react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { MdCheckCircle } from "react-icons/md";
import { useAuth } from "../context/AuthContext";

/**
 * SignIn page (Chakra UI)
 * -----------------------
 * Fully responsive two-panel sign-in screen:
 *   - Branding panel (hidden on tablet/mobile)
 *   - Form panel (always visible, centered)
 *
 * Sprint 1: uses the mocked AuthContext.login. Sprint 2 will switch this to
 * the real Django REST API and add MFA.
 */
export default function SignIn() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ username: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from?.pathname || "/dashboard";

  // If already logged in, skip the page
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

  const formBg = useColorModeValue("white", "gray.800");

  return (
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1fr 1fr" }}>
      {/* Branding panel (hidden below lg) */}
      <Flex
        display={{ base: "none", lg: "flex" }}
        align="center"
        justify="center"
        p={10}
        color="white"
        position="relative"
        overflow="hidden"
        bgGradient="linear(135deg, spice.600 0%, spice.700 100%)"
      >
        {/* decorative glow */}
        <Box
          position="absolute"
          top="-120px"
          right="-120px"
          w="420px"
          h="420px"
          bg="turmeric.300"
          opacity={0.18}
          borderRadius="full"
        />
        <VStack align="flex-start" spacing={6} maxW="420px" zIndex={1}>
          <Icon as={GiHotSpices} boxSize={14} />
          <Box>
            <Heading size="2xl">Spice Paradise</Heading>
            <Text fontSize="lg" opacity={0.9} mt={2}>
              Integrated Spice Operations System
            </Text>
          </Box>
          <List spacing={3} fontSize="md">
            <ListItem>
              <ListIcon as={MdCheckCircle} color="turmeric.200" />
              Smart inventory &amp; production tracking
            </ListItem>
            <ListItem>
              <ListIcon as={MdCheckCircle} color="turmeric.200" />
              Demand &amp; supply prediction
            </ListItem>
            <ListItem>
              <ListIcon as={MdCheckCircle} color="turmeric.200" />
              Supplier ranking &amp; SMS coordination
            </ListItem>
          </List>
        </VStack>
      </Flex>

      {/* Form panel */}
      <Flex align="center" justify="center" p={{ base: 4, md: 10 }}>
        <Box
          w="full"
          maxW="400px"
          bg={formBg}
          borderWidth={{ base: 0, md: "1px" }}
          borderColor="gray.200"
          borderRadius="xl"
          boxShadow={{ base: "none", md: "md" }}
          p={{ base: 6, md: 8 }}
        >
          <VStack
            align={{ base: "center", lg: "flex-start" }}
            spacing={1}
            mb={6}
          >
            <Icon
              as={GiHotSpices}
              boxSize={10}
              color="spice.600"
              display={{ base: "block", lg: "none" }}
            />
            <Heading size="lg">Welcome back</Heading>
            <Text color="gray.500">Sign in to continue to your dashboard.</Text>
          </VStack>

          {error && (
            <Alert status="error" borderRadius="md" mb={4}>
              <AlertIcon />
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <VStack spacing={4}>
              <FormControl isRequired>
                <FormLabel>Username</FormLabel>
                <Input
                  name="username"
                  type="text"
                  placeholder="Enter your username"
                  value={form.username}
                  onChange={handleChange}
                  autoComplete="username"
                  focusBorderColor="spice.500"
                  autoFocus
                />
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Password</FormLabel>
                <InputGroup>
                  <Input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    focusBorderColor="spice.500"
                  />
                  <InputRightElement>
                    <IconButton
                      variant="ghost"
                      size="sm"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      icon={showPassword ? <FiEyeOff /> : <FiEye />}
                      onClick={() => setShowPassword((s) => !s)}
                    />
                  </InputRightElement>
                </InputGroup>
              </FormControl>

              <Button
                type="submit"
                colorScheme="spice"
                w="full"
                isLoading={submitting}
                loadingText="Signing in…"
              >
                Sign In
              </Button>
            </VStack>
          </form>

          {/* Demo credentials helper (remove in Sprint 2) */}
          <VStack
            align="flex-start"
            spacing={1}
            mt={6}
            pt={4}
            borderTopWidth="1px"
            borderColor="gray.200"
            borderStyle="dashed"
          >
            <Text fontSize="sm" color="gray.500">
              Demo accounts (Sprint 1):
            </Text>
            <HStack spacing={2} flexWrap="wrap">
              <Code>admin / admin123</Code>
              <Code>staff / staff123</Code>
              <Code>order / order123</Code>
            </HStack>
          </VStack>
        </Box>
      </Flex>
    </Grid>
  );
}
