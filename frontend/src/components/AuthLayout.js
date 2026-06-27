import {
  Box, Flex, Grid, HStack, VStack, Text, Image, Icon,
} from "@chakra-ui/react";
import { keyframes } from "@emotion/react";
import { motion } from "framer-motion";
import { FiBox, FiTrendingUp, FiUsers } from "react-icons/fi";

const blob1 = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.18; }
  50%       { transform: translate(30px, -42px) scale(1.12); opacity: 0.26; }
`;

const blob2 = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.13; }
  50%       { transform: translate(-28px, 36px) scale(0.87); opacity: 0.2; }
`;

const blob3 = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.09; }
  33%       { transform: translate(22px, 14px) scale(1.1); opacity: 0.15; }
  66%       { transform: translate(-14px, -22px) scale(0.91); opacity: 0.07; }
`;

const FEATURES = [
  {
    icon: FiBox,
    title: "Smart Inventory Management",
    desc: "Real-time tracking of raw materials & finished goods",
  },
  {
    icon: FiTrendingUp,
    title: "AI-Powered Demand Forecasting",
    desc: "LightGBM predictions with EWMA + Gemini AI insights",
  },
  {
    icon: FiUsers,
    title: "Role-Based Access Control",
    desc: "Secure access for Admin, Staff & Order Managers",
  },
];

const STATS = [
  { value: "15+", label: "Modules" },
  { value: "3",   label: "Access Roles" },
  { value: "AI",  label: "Powered" },
];

function BrandPanel() {
  return (
    <Flex
      display={{ base: "none", lg: "flex" }}
      direction="column"
      position="relative"
      overflow="hidden"
      p={10}
      minH="100vh"
      bg="#060F0A"
    >
      {/* Subtle grid */}
      <Box
        position="absolute" inset={0} pointerEvents="none" zIndex={0}
        opacity={0.04}
        backgroundImage={`
          linear-gradient(rgba(74,222,128,0.55) 1px, transparent 1px),
          linear-gradient(90deg, rgba(74,222,128,0.55) 1px, transparent 1px)
        `}
        backgroundSize="44px 44px"
      />

      {/* Animated orb — emerald large */}
      <Box
        position="absolute" top="-90px" right="-50px"
        w="400px" h="400px" borderRadius="full"
        bg="#14532d" filter="blur(100px)"
        sx={{ animation: `${blob1} 12s ease-in-out infinite` }}
        zIndex={0}
      />
      {/* Animated orb — green mid */}
      <Box
        position="absolute" bottom="220px" left="-70px"
        w="310px" h="310px" borderRadius="full"
        bg="#166534" filter="blur(88px)"
        sx={{ animation: `${blob2} 16s ease-in-out infinite` }}
        zIndex={0}
      />
      {/* Animated orb — gold accent */}
      <Box
        position="absolute" top="52%" right="18%"
        w="185px" h="185px" borderRadius="full"
        bg="#92400e" filter="blur(65px)"
        sx={{ animation: `${blob3} 21s ease-in-out infinite` }}
        zIndex={0}
      />

      {/* Logo */}
      <Flex align="center" gap={3} mb={12} position="relative" zIndex={1}>
        <Image
          src="/logo.png"
          alt="Paradise Spices"
          boxSize="58px"
          objectFit="contain"
          borderRadius="full"
          border="2px solid rgba(74,222,128,0.22)"
          fallback={
            <Flex
              boxSize="58px" borderRadius="full"
              bg="rgba(74,222,128,0.07)"
              border="2px solid rgba(74,222,128,0.22)"
              align="center" justify="center"
            >
              <Text fontSize="25px">🌿</Text>
            </Flex>
          }
        />
        <Box>
          <Text fontWeight="900" fontSize="19px" color="white" lineHeight="1.1" letterSpacing="0.5px">
            PARADISE
          </Text>
          <Text fontSize="9px" color="#4ade80" fontWeight="700" letterSpacing="3px" textTransform="uppercase">
            Spice Products
          </Text>
        </Box>
      </Flex>

      {/* Headline */}
      <Box position="relative" zIndex={1} mb={10}>
        <Text fontSize="10px" fontWeight="700" color="#4ade80" letterSpacing="3px" textTransform="uppercase" mb={3}>
          Operations Platform
        </Text>
        <Text
          fontSize={{ lg: "31px", xl: "37px" }}
          fontWeight="900"
          color="white"
          lineHeight="1.2"
          letterSpacing="-0.5px"
          mb={4}
        >
          Integrated Spice{"\n"}
          <Text
            as="span"
            sx={{
              background: "linear-gradient(135deg, #4ade80 0%, #22c55e 55%, #86efac 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Operations
          </Text>{" "}System
        </Text>
        <Text color="rgba(255,255,255,0.47)" fontSize="13px" lineHeight="1.85" maxW="320px">
          A complete platform for inventory, production,
          supplier management, and AI‑powered demand forecasting.
        </Text>
      </Box>

      {/* Feature list */}
      <VStack align="stretch" spacing={5} position="relative" zIndex={1} mb={10}>
        {FEATURES.map(({ icon, title, desc }) => (
          <HStack key={title} spacing={4} align="flex-start">
            <Flex
              w="36px" h="36px" flexShrink={0}
              borderRadius="10px"
              bg="rgba(74,222,128,0.07)"
              border="1px solid rgba(74,222,128,0.16)"
              align="center" justify="center"
            >
              <Icon as={icon} color="#4ade80" boxSize="15px" />
            </Flex>
            <Box>
              <Text fontSize="12.5px" fontWeight="700" color="rgba(255,255,255,0.88)" lineHeight="1.4">
                {title}
              </Text>
              <Text fontSize="11px" color="rgba(255,255,255,0.37)" lineHeight="1.6" mt="2px">
                {desc}
              </Text>
            </Box>
          </HStack>
        ))}
      </VStack>

      {/* Stats */}
      <HStack spacing={2} position="relative" zIndex={1}>
        {STATS.map(({ value, label }) => (
          <Box
            key={label} flex={1}
            bg="rgba(255,255,255,0.03)"
            border="1px solid rgba(255,255,255,0.07)"
            borderRadius="14px" p={4} textAlign="center"
          >
            <Text fontSize="20px" fontWeight="900" color="#4ade80" lineHeight="1">{value}</Text>
            <Text
              fontSize="9.5px" color="rgba(255,255,255,0.37)"
              fontWeight="600" mt={1} textTransform="uppercase" letterSpacing="0.8px"
            >
              {label}
            </Text>
          </Box>
        ))}
      </HStack>

      {/* Spice image bottom */}
      <Box position="absolute" bottom={0} left={0} right={0} h="180px" zIndex={1}>
        <Box
          position="absolute" inset={0} zIndex={2}
          bgGradient="linear(to-t, #060F0A 0%, rgba(6,15,10,0.72) 55%, transparent 100%)"
        />
        <Image
          src="/spices-bg.png" alt=""
          w="full" h="full" objectFit="cover" objectPosition="center"
          opacity={0.3} fallback={<Box />}
        />
      </Box>

      {/* Footer label */}
      <Box position="absolute" bottom={4} left={10} zIndex={3}>
        <Text fontSize="10px" color="rgba(255,255,255,0.18)" letterSpacing="0.5px">
          Group IIT 21 — University Project 2025/26
        </Text>
      </Box>
    </Flex>
  );
}

export default function AuthLayout({ children, maxW = "460px" }) {
  return (
    <Grid minH="100vh" templateColumns={{ base: "1fr", lg: "1fr 1fr" }}>
      <BrandPanel />

      <Flex
        align="center"
        justify="center"
        bg="#F0F4F8"
        p={{ base: 4, md: 10 }}
        minH="100vh"
        overflowY="auto"
        position="relative"
      >
        {/* Dot pattern */}
        <Box
          position="absolute" inset={0} pointerEvents="none"
          opacity={0.035}
          backgroundImage="radial-gradient(circle, #475569 1px, transparent 1px)"
          backgroundSize="24px 24px"
        />

        <Box
          w="full"
          maxW={maxW}
          bg="white"
          borderRadius="2xl"
          overflow="hidden"
          boxShadow="0 4px 6px -1px rgba(0,0,0,0.04), 0 20px 50px -10px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)"
          position="relative"
          zIndex={1}
          my={6}
        >
          {/* Signature green accent stripe */}
          <Box
            h="3px"
            bgGradient="linear(90deg, #1B5E20, #2E7D32, #4ade80, #2E7D32, #1B5E20)"
          />

          <Box p={{ base: 7, md: 10 }}>
            {/* Mobile logo — hidden on lg when BrandPanel is visible */}
            <Flex display={{ base: "flex", lg: "none" }} align="center" gap={3} mb={7}>
              <Image
                src="/logo.png" alt="Paradise Spices"
                boxSize="36px" objectFit="contain" borderRadius="full"
                fallback={<Text fontSize="20px">🌿</Text>}
              />
              <Box>
                <Text fontWeight="900" fontSize="14px" color="#1E293B" lineHeight="1.1">PARADISE</Text>
                <Text fontSize="9px" color="#2E7D32" fontWeight="700" letterSpacing="2px">SPICE PRODUCTS</Text>
              </Box>
            </Flex>

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              {children}
            </motion.div>

            {/* Shared footer */}
            <Box mt={8} pt={5} borderTopWidth="1px" borderColor="#F1F5F9" textAlign="center">
              <HStack justify="center" spacing={1}>
                <Text fontSize="11px">🌿</Text>
                <Text fontSize="11px" color="#94A3B8">
                  Delivering{" "}
                  <Text as="span" color="#263238" fontWeight="700">Purity</Text>,{" "}
                  <Text as="span" color="#2E7D32" fontWeight="700">Flavor</Text>{" "}
                  &amp;{" "}
                  <Text as="span" color="#F4A300" fontWeight="700">Trust</Text>{" "}
                  in Every Spice.
                </Text>
              </HStack>
            </Box>
          </Box>
        </Box>
      </Flex>
    </Grid>
  );
}
