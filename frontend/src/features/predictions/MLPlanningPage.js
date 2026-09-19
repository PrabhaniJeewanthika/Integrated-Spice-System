import React from "react";
import { Box, VStack, Tabs, TabList, Tab, TabPanels, TabPanel, useColorModeValue } from "@chakra-ui/react";
import { FiTrendingUp, FiTarget } from "react-icons/fi";
import PageHeader from "../../components/PageHeader";
import PredictionsPage from "./PredictionsPage";
import SupplyPredictionPage from "../supply/SupplyPredictionPage";

export default function MLPlanningPage() {
  const bg = useColorModeValue("white", "#1E293B");
  const border = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const tabColor = useColorModeValue("blue.600", "blue.400");

  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="AI Planning Workflow"
        description="Predict future spice demand and plan your supply chain effortlessly."
        breadcrumbs={[{ label: "Dashboard", path: "/dashboard" }, { label: "AI Planning" }]}
      />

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

