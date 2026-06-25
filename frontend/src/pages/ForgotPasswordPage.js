import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box, Flex, VStack, HStack, Heading, Text,
  FormControl, FormLabel, FormErrorMessage,
  Input, Button, Icon, Link, Code,
} from "@chakra-ui/react";
import {
  FiMail, FiCheckCircle, FiArrowLeft, FiExternalLink,
} from "react-icons/fi";
import { passwordResetRequest } from "../api/auth";
import AuthLayout from "../components/AuthLayout";

export default function ForgotPasswordPage() {
  const [email, setEmail]           = useState("");
  const [emailError, setEmailError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent]             = useState(false);
  const [devLink, setDevLink]       = useState("");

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
      <AuthLayout>
        <Flex justify="center" mb={5}>
          <Flex
            boxSize="72px" borderRadius="full"
            bg="#E8F5E9" align="center" justify="center"
          >
            <Icon as={FiCheckCircle} boxSize={9} color="#2E7D32" />
          </Flex>
        </Flex>

        <VStack spacing={1} mb={6} textAlign="center">
          <Heading fontSize="21px" fontWeight="800" color="#1E293B">Check your email</Heading>
          <Text color="#64748B" fontSize="sm" lineHeight="1.7" mt={1}>
            If an account with{" "}
            <Text as="strong" color="#1E293B">{email}</Text>{" "}
            exists, we've sent a password reset link.
            It will expire in <Text as="strong">1 hour</Text>.
          </Text>
        </VStack>

        {/* Dev mode reset link */}
        {devLink && (
          <Box
            bg="blue.50" borderWidth="1px" borderColor="blue.200"
            borderRadius="xl" p={4} mb={6} textAlign="left"
          >
            <HStack mb={2}>
              <Box
                bg="blue.500" color="white" fontSize="9px"
                fontWeight="800" px={2} py={0.5}
                borderRadius="md" letterSpacing="1px"
              >
                DEV MODE
              </Box>
              <Text fontSize="xs" color="blue.700" fontWeight="600">
                Reset link (no email server needed)
              </Text>
            </HStack>
            <Code
              fontSize="10px" colorScheme="blue"
              display="block" p={2} borderRadius="md"
              wordBreak="break-all" mb={3}
            >
              {devLink}
            </Code>
            <Button
              as="a" href={devLink}
              size="sm" colorScheme="blue"
              leftIcon={<FiExternalLink />}
              variant="outline" w="full"
            >
              Open Reset Link
            </Button>
          </Box>
        )}

        <VStack spacing={3}>
          <Button
            variant="outline" colorScheme="spice" w="full"
            borderRadius="xl" h="46px" fontWeight="600"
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
      </AuthLayout>
    );
  }

  // ── Request form ──────────────────────────────────────────────────────────
  return (
    <AuthLayout>
      {/* Header */}
      <VStack align="flex-start" spacing={1} mb={7}>
        <Flex
          boxSize="52px" borderRadius="xl"
          bg="#EBF4FF" align="center" justify="center" mb={3}
        >
          <Icon as={FiMail} color="#3182CE" boxSize={6} />
        </Flex>
        <Heading fontSize="22px" fontWeight="800" color="#1E293B">Forgot password?</Heading>
        <Text color="#64748B" fontSize="sm" lineHeight="1.7" mt={1}>
          Enter your registered email and we'll send you a secure reset link.
          It will expire in <Text as="strong">1 hour</Text>.
        </Text>
      </VStack>

      <form onSubmit={handleSubmit} noValidate>
        <VStack spacing={5}>
          <FormControl isRequired isInvalid={!!emailError}>
            <FormLabel
              color="#475569" fontSize="xs" fontWeight="700"
              textTransform="uppercase" letterSpacing="0.5px" mb={1}
            >
              Email Address
            </FormLabel>
            <Input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setEmailError(""); }}
              placeholder="you@example.com"
              autoComplete="email"
              autoFocus
              borderRadius="xl"
              borderColor="#D1E0F0"
              borderWidth="1.5px"
              bg="#F8FAFC"
              h="50px"
              fontSize="15px"
              _placeholder={{ color: "#A0AEC0" }}
              _focus={{
                borderColor: "#2E7D32",
                bg: "white",
                boxShadow: "0 0 0 3px rgba(46,125,50,0.11)",
              }}
              _hover={{ borderColor: "#2E7D32" }}
            />
            <FormErrorMessage fontSize="xs">{emailError}</FormErrorMessage>
          </FormControl>

          <Button
            type="submit"
            w="full" h="50px"
            borderRadius="xl"
            bg="#2E7D32" color="white"
            fontWeight="700" fontSize="15px"
            isLoading={submitting}
            loadingText="Sending…"
            _hover={{
              bg: "#388E3C",
              transform: "translateY(-1px)",
              boxShadow: "0 6px 24px rgba(46,125,50,0.42)",
            }}
            _active={{ bg: "#27692A", transform: "translateY(0)" }}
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
    </AuthLayout>
  );
}
