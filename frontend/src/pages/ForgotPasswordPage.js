import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box, Flex, VStack, HStack, Heading, Text, FormControl, FormLabel,
  FormErrorMessage, Input, InputGroup, InputLeftElement, Button,
  Alert, AlertIcon, Icon, Link, Code, Image,
} from "@chakra-ui/react";
import { FiMail, FiCheckCircle, FiArrowLeft, FiExternalLink, FiArrowRight } from "react-icons/fi";
import { passwordResetRequest } from "../api/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail]         = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent]           = useState(false);
  const [devLink, setDevLink]     = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setEmailError("Email address is required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError("Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await passwordResetRequest(trimmed);
      if (res.dev_link) setDevLink(res.dev_link);
      setSent(true);
    } catch {
      // Show success even on error — prevents user enumeration
      setSent(true);
    } finally {
      setSubmitting(false);
    }
  }

  // ── Success state ─────────────────────────────────────────────────────────
  if (sent) {
    return (
      <Flex minH="100vh" align="center" justify="center" bg="#F5F7FA" p={4}>
        <Box
          w="full"
          maxW="440px"
          bg="white"
          borderRadius="2xl"
          borderWidth="1px"
          borderColor="#E2E8F0"
          boxShadow="lg"
          p={{ base: 7, md: 10 }}
          textAlign="center"
        >
          <Flex
            boxSize="72px"
            borderRadius="full"
            bg="green.50"
            align="center"
            justify="center"
            mx="auto"
            mb={5}
          >
            <Icon as={FiCheckCircle} boxSize={9} color="green.500" />
          </Flex>

          <Heading size="md" color="#1E293B" mb={2}>Check your email</Heading>
          <Text color="#64748B" fontSize="sm" mb={6} lineHeight="1.7">
            If an account with <Text as="strong">{email}</Text> exists, we've
            sent a password reset link. It will expire in <Text as="strong">1 hour</Text>.
          </Text>

          {/* Dev mode reset link */}
          {devLink && (
            <Box
              bg="blue.50"
              borderWidth="1px"
              borderColor="blue.200"
              borderRadius="xl"
              p={4}
              mb={6}
              textAlign="left"
            >
              <HStack mb={2}>
                <Box
                  bg="blue.500"
                  color="white"
                  fontSize="9px"
                  fontWeight="800"
                  px={2}
                  py={0.5}
                  borderRadius="md"
                  letterSpacing="1px"
                >
                  DEV MODE
                </Box>
                <Text fontSize="xs" color="blue.700" fontWeight="600">
                  Reset link (no email server needed)
                </Text>
              </HStack>
              <Code fontSize="10px" colorScheme="blue" display="block"
                p={2} borderRadius="md" wordBreak="break-all" mb={3}>
                {devLink}
              </Code>
              <Button
                as="a"
                href={devLink}
                size="sm"
                colorScheme="blue"
                leftIcon={<FiExternalLink />}
                variant="outline"
                w="full"
              >
                Open Reset Link
              </Button>
            </Box>
          )}

          <VStack spacing={3}>
            <Button
              variant="outline"
              colorScheme="spice"
              w="full"
              borderRadius="lg"
              onClick={() => { setSent(false); setDevLink(""); }}
            >
              Try a different email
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

  // ── Request form ──────────────────────────────────────────────────────────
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
      >
        {/* Logo */}
        <HStack spacing={3} mb={8}>
          <Image src="/logo.png" alt="Paradise Spices" boxSize="40px"
            objectFit="contain" borderRadius="full"
            fallback={<Text fontSize="24px">🌿</Text>} />
          <Box>
            <Text fontWeight="800" fontSize="15px" color="#002B6B" lineHeight="1.1">PARADISE</Text>
            <Text fontSize="10px" color="#4CAF1A" fontWeight="700" letterSpacing="1.5px">SPICE PRODUCTS</Text>
          </Box>
        </HStack>

        {/* Icon + heading */}
        <VStack align="flex-start" spacing={1} mb={7}>
          <Flex
            boxSize="52px"
            borderRadius="xl"
            bg="#EBF4FF"
            align="center"
            justify="center"
            mb={3}
          >
            <Icon as={FiMail} color="#3182CE" boxSize={6} />
          </Flex>
          <Heading size="lg" color="#1E293B">Forgot password?</Heading>
          <Text color="#64748B" fontSize="sm" lineHeight="1.6">
            Enter your registered email and we'll send you a secure reset link.
            It will expire in <Text as="strong">1 hour</Text>.
          </Text>
        </VStack>

        <form onSubmit={handleSubmit} noValidate>
          <VStack spacing={5}>
            <FormControl isRequired isInvalid={!!emailError}>
              <FormLabel color="#475569" fontSize="sm" fontWeight="600">
                Email Address
              </FormLabel>
              <Input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
                placeholder="you@example.com"
                autoComplete="email"
                autoFocus
                focusBorderColor="#4CAF1A"
                borderColor="#CBD5E1"
                borderRadius="lg"
                h="44px"
              />
              <FormErrorMessage fontSize="xs">{emailError}</FormErrorMessage>
            </FormControl>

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
              loadingText="Sending…"
              _hover={{
                bgGradient: "linear(90deg, #085a20, #3d8d14)",
                transform: "translateY(-1px)",
                boxShadow: "0 4px 15px rgba(76,175,26,0.35)",
              }}
              _active={{ bgGradient: "linear(90deg, #064018, #2d6b0e)" }}
              transition="all 0.2s"
            >
              Send Reset Link
            </Button>

            <Link as={RouterLink} to="/signin" fontSize="sm" color="#64748B">
              <HStack spacing={1} justify="center">
                <Icon as={FiArrowLeft} boxSize={3} />
                <Text>Back to Sign In</Text>
              </HStack>
            </Link>
          </VStack>
        </form>
      </Box>
    </Flex>
  );
}
