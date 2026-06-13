import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
  Box,
  Flex,
  HStack,
  VStack,
  Text,
  Icon,
  IconButton,
  Button,
  Avatar,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  useDisclosure,
  useBreakpointValue,
} from "@chakra-ui/react";
import { FiMenu } from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { useAuth } from "../context/AuthContext";
import { getNavForRole } from "../config/navigation";

const SIDEBAR_WIDTH = "260px";
const TOPBAR_HEIGHT = "64px";

/* ---------- Sidebar content (shared by desktop + mobile drawer) ---------- */
function SidebarContent({ navItems, onNavigate }) {
  return (
    <Flex direction="column" h="full" bg="#002B6B" color="white">
      {/* Brand */}
      <HStack
        spacing={3}
        px={5}
        h={TOPBAR_HEIGHT}
        borderBottomWidth="1px"
        borderColor="whiteAlpha.200"
      >
        <Icon as={GiHotSpices} boxSize={6} color="#D4A53A" />
        <Text fontWeight="bold" fontSize="lg" color="#EAF2FF">
          Spice Paradise
        </Text>
      </HStack>

      {/* Nav links */}
      <VStack align="stretch" spacing={1} px={3} py={4} flex="1" overflowY="auto">
        {navItems.map((item) => (
          <Button
            key={item.path}
            as={NavLink}
            to={item.path}
            onClick={onNavigate}
            variant="ghost"
            justifyContent="flex-start"
            leftIcon={<Icon as={item.icon} boxSize={5} />}
            color="#EAF2FF"
            fontWeight="500"
            _hover={{ bg: "#003B8E", color: "white" }}
            _activeLink={{
              bg: "#4CAF1A",
              color: "white",
              fontWeight: "bold",
            }}
          >
            {item.label}
          </Button>
        ))}
      </VStack>

      {/* Footer */}
      <Box
        px={5}
        py={4}
        borderTopWidth="1px"
        borderColor="whiteAlpha.200"
        fontSize="sm"
        color="whiteAlpha.600"
      >
        v1.0 · Sprint 4
      </Box>
    </Flex>
  );
}

/**
 * DashboardLayout (Chakra UI)
 * ---------------------------
 * Responsive app shell:
 *   - Desktop (≥ lg): fixed sidebar always visible.
 *   - Mobile/Tablet (< lg): sidebar collapses into a slide-in Drawer.
 *   - Topbar shows menu toggle (mobile), brand title, user info + logout.
 */
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isDesktop = useBreakpointValue({ base: false, lg: true });

  const navItems = getNavForRole(user.role);

  const handleLogout = () => {
    logout();
    navigate("/signin", { replace: true });
  };

  return (
    <Flex minH="100vh">
      {/* Desktop sidebar */}
      {isDesktop && (
        <Box
          as="aside"
          w={SIDEBAR_WIDTH}
          flexShrink={0}
          position="sticky"
          top={0}
          h="100vh"
        >
          <SidebarContent navItems={navItems} />
        </Box>
      )}

      {/* Mobile drawer sidebar */}
      <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
        <DrawerOverlay />
        <DrawerContent maxW={SIDEBAR_WIDTH}>
          <SidebarContent navItems={navItems} onNavigate={onClose} />
        </DrawerContent>
      </Drawer>

      {/* Main area */}
      <Flex direction="column" flex="1" minW={0}>
        {/* Topbar */}
        <Flex
          as="header"
          h={TOPBAR_HEIGHT}
          align="center"
          gap={4}
          px={{ base: 4, md: 6 }}
          bg="white"
          borderBottomWidth="1px"
          borderColor="gray.200"
          position="sticky"
          top={0}
          zIndex={20}
        >
          {!isDesktop && (
            <IconButton
              variant="ghost"
              aria-label="Open menu"
              icon={<FiMenu />}
              fontSize="20px"
              onClick={onOpen}
            />
          )}

          <Text fontWeight="bold" fontSize={{ base: "sm", md: "md" }} noOfLines={1}>
            Integrated Spice Operations System
          </Text>

          <HStack spacing={3} ml="auto">
            <VStack
              spacing={0}
              align="flex-end"
              display={{ base: "none", sm: "flex" }}
            >
              <Text fontWeight="600" fontSize="sm">
                {user.name}
              </Text>
              <Text fontSize="xs" color="gray.500">
                {user.role}
              </Text>
            </VStack>
            <Avatar name={user.name} bg="#4CAF1A" color="white" size="sm" />
            <Button size="sm" colorScheme="spice" onClick={handleLogout}>
              Logout
            </Button>
          </HStack>
        </Flex>

        {/* Page content */}
        <Box as="main" flex="1" p={{ base: 4, md: 6 }}>
          <Outlet />
        </Box>
      </Flex>
    </Flex>
  );
}
