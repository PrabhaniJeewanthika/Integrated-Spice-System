import React, { useState, useEffect } from "react";
import { Box, VStack, Tabs, TabList, Tab, TabPanels, TabPanel, useColorModeValue, Flex, Text, HStack, Icon, Skeleton, Alert, AlertIcon, AlertTitle, AlertDescription } from "@chakra-ui/react";
import { FiTrendingUp, FiTarget, FiCloudDrizzle, FiThermometer } from "react-icons/fi";
import PageHeader from "../../components/PageHeader";
import PredictionsPage from "./PredictionsPage";
import SupplyPredictionPage from "../supply/SupplyPredictionPage";
import { predictionsApi } from "../../api/predictions";

export default function MLPlanningPage() {
  const bg = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const tabColor = useColorModeValue("blue.600", "blue.400");
  const widgetBg = useColorModeValue("blue.50", "rgba(66, 153, 225, 0.1)");
  
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          predictionsApi.currentWeather(position.coords.latitude, position.coords.longitude)
            .then(res => setWeather(res.data)).catch(() => {});
        },
        (error) => {
          // Fallback to default (Colombo) if user denies permission
          predictionsApi.currentWeather().then(res => setWeather(res.data)).catch(() => {});
        }
      );
    } else {
      predictionsApi.currentWeather().then(res => setWeather(res.data)).catch(() => {});
    }
  }, []);

  return (
    <VStack align="stretch" spacing={6}>
      <Flex justify="space-between" align="flex-start" wrap="wrap" gap={4}>
        <PageHeader
          title="AI Planning Workflow"
          description="Predict future spice demand and plan your supply chain effortlessly."
          breadcrumbs={[{ label: "Dashboard", path: "/dashboard" }, { label: "AI Planning" }]}
        />
        
        <VStack align="flex-end" spacing={2}>
          <Box bg={widgetBg} p={4} borderRadius="xl" borderWidth="1px" borderColor={border} minW="220px">
            <Text fontSize="xs" fontWeight="bold" color={useColorModeValue("blue.600", "blue.300")} mb={2} textTransform="uppercase" letterSpacing="wider">
              Live Weather ({weather ? weather.location : "Loading..."})
            </Text>
            {weather ? (
              <HStack spacing={6}>
                <HStack>
                  <Icon as={FiThermometer} color="orange.400" boxSize={5} />
                  <Text fontWeight="bold" fontSize="lg">{weather.temperature}°C</Text>
                </HStack>
                {weather.rainfall > 0 && (
                  <HStack>
                    <Icon as={FiCloudDrizzle} color="blue.400" boxSize={5} />
                    <Text fontWeight="bold" fontSize="lg">{weather.rainfall} mm</Text>
                  </HStack>
                )}
              </HStack>
            ) : (
              <HStack spacing={6}>
                <Skeleton height="24px" width="60px" />
                {weather?.rainfall > 0 && <Skeleton height="24px" width="60px" />}
              </HStack>
            )}
          </Box>
          {weather && weather.rainfall > 100 && (
            <Alert status="warning" borderRadius="md" size="sm" py={2} maxW="400px" fontSize="sm">
              <AlertIcon />
              <Box>
                <AlertTitle fontSize="sm">Harvest Warning!</AlertTitle>
                <AlertDescription>
                  Due to heavy rainfall, upcoming spice harvests may be affected. Consider increasing raw material buffer stocks now.
                </AlertDescription>
              </Box>
            </Alert>
          )}
        </VStack>
      </Flex>

      <Box bg={bg} borderRadius="2xl" borderWidth="1px" borderColor={border} overflow="hidden">
        <Tabs variant="enclosed-colored" colorScheme="blue" lazyBehavior="keepMounted" isLazy>
          <TabList bg={useColorModeValue("gray.50", "gray.800")} borderBottomWidth="1px" borderColor={border} pt={4} px={4}>
            <Tab 
              _selected={{ color: tabColor, bg: bg, borderColor: border, borderBottomColor: "transparent", fontWeight: "700" }}
              borderTopRadius="lg"
            >
              <Box as={FiTrendingUp} mr={2} />
              1. Demand Prediction
            </Tab>
            <Tab 
              _selected={{ color: tabColor, bg: bg, borderColor: border, borderBottomColor: "transparent", fontWeight: "700" }}
              borderTopRadius="lg"
            >
              <Box as={FiTarget} mr={2} />
              2. Supply Plan & Supplier SMS
            </Tab>
          </TabList>

          <TabPanels>
            <TabPanel p={0} bg="transparent">
              <PredictionsPage />
            </TabPanel>
            <TabPanel p={0} bg="transparent">
              <SupplyPredictionPage />
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Box>
    </VStack>
  );
}

