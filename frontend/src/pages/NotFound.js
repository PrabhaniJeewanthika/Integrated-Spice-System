import { useNavigate } from "react-router-dom";
import { Center, VStack, Heading, Text, Button } from "@chakra-ui/react";

/**
 * NotFound (404) page
 * -------------------
 * Shown for any unknown route.
 */
export default function NotFound() {
  const navigate = useNavigate();

  return (
    <Center minH="100vh" p={6}>
      <VStack spacing={5} textAlign="center">
        <Heading size="4xl" color="spice.600">
          404
        </Heading>
        <Heading size="md">Page not found</Heading>
        <Text color="gray.500" maxW="sm">
          The page you are looking for doesn’t exist or has been moved.
        </Text>
        <Button colorScheme="spice" onClick={() => navigate("/dashboard")}>
          Back to Dashboard
        </Button>
      </VStack>
    </Center>
  );
}
