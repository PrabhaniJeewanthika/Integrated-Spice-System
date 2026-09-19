import {
  Box,
  Flex,
  Grid,
  HStack,
  VStack,
  Text,
  Image,
  Icon,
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
      color="white"
      overflow="hidden"
    >
      {/* High-End Background Image */}
      <Box
        position="absolute"
        inset={0}
        backgroundImage="url('/spices-bg-new.jpg')"
        backgroundSize="cover"
        backgroundRepeat="no-repeat"
        backgroundPosition="center right"
        opacity={0.35}
        zIndex={0}
      />

      {/* Rich Cinematic Gradient Overlay (Navy to Emerald) */}
      <Box
        position="absolute"
        inset={0}
        bgGradient="linear(to-br, rgba(15, 23, 42, 0.85), rgba(16, 185, 129, 0.4))"
        zIndex={1}
      />

      {/* Glassmorphic Decorative Pattern */}
      <Box
        position="absolute"
        inset={0}
        opacity={0.3}
        backgroundImage="radial-gradient(circle at 2px 2px, rgba(255,255,255,0.15) 1px, transparent 0)"
        backgroundSize="32px 32px"
        zIndex={1}
      />

      <Box position="relative" zIndex={2}>
        <Flex justify="flex-end" mb={6}>
          {/* Logo with slight drop shadow for contrast */}
          <Box filter="drop-shadow(0px 4px 6px rgba(0,0,0,0.4))">
            <Image
              src="/logo.png"
              alt="Paradise Spices"
              h="160px"
              objectFit="contain"
            />
          </Box>
        </Flex>

        <Text
          fontSize="52px"
          fontWeight="900"
          lineHeight="1.1"
          letterSpacing="-1px"
          mb={6}
          maxW="550px"
          textShadow="0px 4px 20px rgba(0,0,0,0.5)"
        >
          Integrated Spice <br /> Operations System
        </Text>
        <Text
          fontSize="17px"
          color="rgba(255,255,255,0.9)"
          mb={12}
          maxW="420px"
          lineHeight="1.6"
          textShadow="0px 2px 10px rgba(0,0,0,0.5)"
        >
          A centralized, intelligent platform for managing production,
          inventory, and enterprise resources efficiently.
        </Text>

        <VStack align="stretch" spacing={8}>
          {FEATURES.map((feature, idx) => (
            <HStack key={idx} spacing={5} align="flex-start">
              <Flex
                boxSize="44px"
                bg="rgba(255,255,255,0.15)"
                backdropFilter="blur(10px)"
                border="1px solid rgba(255,255,255,0.2)"
                borderRadius="xl"
                align="center"
                justify="center"
                flexShrink={0}
                boxShadow="0 4px 15px rgba(0,0,0,0.2)"
              >
                <Icon as={feature.icon} boxSize="22px" color="#A7F3D0" />
              </Flex>
              <Box>
                <Text
                  fontWeight="700"
                  fontSize="16px"
                  mb={1}
                  textShadow="0px 1px 4px rgba(0,0,0,0.3)"
                >
                  {feature.title}
                </Text>
                <Text
                  fontSize="14px"
                  color="rgba(255,255,255,0.8)"
                  lineHeight="1.5"
                >
                  {feature.desc}
                </Text>
              </Box>
            </HStack>
          ))}
        </VStack>
      </Box>

      <Box position="relative" zIndex={2} mt={12}>
        <Text fontSize="13px" color="rgba(255,255,255,0.6)" fontWeight="500">
          © {new Date().getFullYear()} Paradise Spices & Herbs. All rights
          reserved.
        </Text>
      </Box>
    </Flex>
  );
}

export default function AuthLayout({ children, maxW = "440px" }) {
  return (
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1.1fr 1fr" }}>
      <BrandPanel />
      <Flex
        align="center"
        justify="center"
        bg="#F1F5F9" // Slight off-white modern background
        p={{ base: 6, md: 12 }}
        position="relative"
      >
        <Box w="full" maxW={maxW} position="relative" zIndex={10}>
          {/* Mobile logo */}
          <Flex display={{ base: "flex", lg: "none" }} justify="center" mb={10}>
            <Image
              src="/logo.png"
              alt="Paradise Spices"
              h="80px"
              objectFit="contain"
            />
          </Flex>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </Box>
      </Flex>
    </Grid>
  );
}
