import {
  Box, Flex, Grid, HStack, VStack, Text, Image, Icon,
} from "@chakra-ui/react";
import { motion } from "framer-motion";
import { FiCheckCircle, FiShield, FiTrendingUp } from "react-icons/fi";

const FEATURES = [
  {
    icon: FiCheckCircle,
    title: "End-to-End Traceability",
    desc: "Monitor raw materials from procurement to final dispatch.",
  },
  {
    icon: FiTrendingUp,
    title: "AI-Powered Forecasting",
    desc: "Predict market demand using advanced machine learning.",
  },
  {
    icon: FiShield,
    title: "Enterprise-Grade Security",
    desc: "Role-based access control and secure authentication.",
  },
];

function BrandPanel() {
  return (
    <Flex
      display={{ base: "none", lg: "flex" }}
      direction="column"
      justify="space-between"
      position="relative"
      p={12}
      bg="#1E293B"
      color="white"
      overflow="hidden"
    >
      {/* Background Image with Overlay */}
      <Box
        position="absolute"
        inset={0}
        backgroundImage="url('/spices-bg-new.jpg')"
        backgroundSize="cover"
        backgroundRepeat="no-repeat"
        backgroundPosition="center"
        opacity={0.35}
        zIndex={0}
      />
      
      {/* Subtle Pattern */}
      <Box
        position="absolute"
        inset={0}
        opacity={0.4}
        backgroundImage="radial-gradient(circle at 2px 2px, rgba(255,255,255,0.1) 1px, transparent 0)"
        backgroundSize="24px 24px"
        zIndex={1}
      />

      <Box position="relative" zIndex={2}>
        <Flex justify="flex-end" mb={16}>
          <Image
            src="/logo.png"
            alt="Paradise Spices"
            h="180px"
            objectFit="contain"
          />
        </Flex>

        <Text
          fontSize="46px"
          fontWeight="800"
          lineHeight="1.1"
          letterSpacing="-0.5px"
          mb={6}
          maxW="500px"
        >
          Integrated Spice <br /> Operations System
        </Text>
        <Text fontSize="16px" color="rgba(255,255,255,0.8)" mb={12} maxW="400px" lineHeight="1.6">
          A centralized, intelligent platform for managing production, inventory, and enterprise resources efficiently.
        </Text>

        <VStack align="stretch" spacing={8}>
          {FEATURES.map((feature, idx) => (
            <HStack key={idx} spacing={4} align="flex-start">
              <Flex
                boxSize="40px"
                bg="rgba(255,255,255,0.1)"
                borderRadius="lg"
                align="center"
                justify="center"
                flexShrink={0}
              >
                <Icon as={feature.icon} boxSize="20px" color="#75B841" />
              </Flex>
              <Box>
                <Text fontWeight="700" fontSize="15px" mb={1}>{feature.title}</Text>
                <Text fontSize="13px" color="rgba(255,255,255,0.7)" lineHeight="1.5">{feature.desc}</Text>
              </Box>
            </HStack>
          ))}
        </VStack>
      </Box>

      <Box position="relative" zIndex={2} mt={12}>
        <Text fontSize="12px" color="rgba(255,255,255,0.5)">
          © {new Date().getFullYear()} Paradise Spices & Herbs. All rights reserved.
        </Text>
      </Box>
    </Flex>
  );
}

export default function AuthLayout({ children, maxW = "440px" }) {
  return (
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "6fr 5fr" }}>
      <BrandPanel />
      <Flex
        align="center"
        justify="center"
        bg="#FFFFFF"
        p={{ base: 6, md: 12 }}
        position="relative"
      >
        <Box w="full" maxW={maxW}>
          {/* Mobile logo */}
          <Flex display={{ base: "flex", lg: "none" }} justify="center" mb={10}>
            <Image src="/logo.png" alt="Paradise Spices" h="50px" objectFit="contain" />
          </Flex>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {children}
          </motion.div>
        </Box>
      </Flex>
    </Grid>
  );
}
