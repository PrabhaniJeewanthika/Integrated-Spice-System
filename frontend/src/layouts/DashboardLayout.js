import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import {
  Box, Flex, HStack, VStack, Text, Icon, IconButton, Button,
  Avatar, AvatarBadge, Drawer, DrawerOverlay, DrawerContent,
  useDisclosure, useBreakpointValue, Badge, Tooltip,
  Menu, MenuButton, MenuList, MenuItem, MenuDivider,
  Divider, useColorMode, useColorModeValue,
} from "@chakra-ui/react";
import { keyframes } from "@emotion/react";
import {
  FiMenu, FiBell, FiChevronRight, FiLogOut, FiUser, FiSettings, FiX,
  FiSun, FiMoon,
} from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { useAuth } from "../context/AuthContext";
import { getNavForRole } from "../config/navigation";
import { notificationsApi } from "../api/notifications";

const SIDEBAR_W = "260px";
const TOPBAR_H  = "64px";

// page title from path
const PAGE_TITLES = {
  "/dashboard":     "Dashboard",
  "/raw-materials": "Raw Materials",
  "/production":    "Production",
  "/products":      "Products",
  "/suppliers":     "Suppliers",
  "/orders":        "Orders",
  "/predictions":   "Predictions",
  "/reports":       "Reports & Analytics",
  "/purchases":     "Purchase Orders",
  "/supply":        "Supply Prediction",
  "/notifications": "Notifications",
  "/settings":      "Settings",
};

const pulse = keyframes`
  0%   { box-shadow: 0 0 0 0 rgba(229,62,62,.7); }
  70%  { box-shadow: 0 0 0 8px rgba(229,62,62,0); }
  100% { box-shadow: 0 0 0 0 rgba(229,62,62,0); }
`;

// ── Sidebar nav item ─────────────────────────────────────────────────────────
function NavItem({ item, onNavigate, unreadCount }) {
  const showBadge = item.path === "/notifications" && unreadCount > 0;
  return (
    <Box
      as={NavLink}
      to={item.path}
      onClick={onNavigate}
      display="flex"
      alignItems="center"
      gap={3}
      px={4}
      py="10px"
      borderRadius="10px"
      mx={2}
      fontSize="sm"
      fontWeight="500"
      color="whiteAlpha.800"
      transition="all .18s"
      position="relative"
      _hover={{
        bg: "whiteAlpha.100",
        color: "white",
        transform: "translateX(2px)",
      }}
      sx={{
        "&.active": {
          bg: "rgba(76,175,26,.18)",
          color: "white",
          fontWeight: "700",
          "&::before": {
            content: '""',
            position: "absolute",
            left: 0,
            top: "20%",
            bottom: "20%",
            width: "3px",
            bg: "#4CAF1A",
            borderRadius: "0 4px 4px 0",
          },
        },
      }}
    >
      <Icon as={item.icon} boxSize="18px" flexShrink={0} />
      <Text flex="1" noOfLines={1}>{item.label}</Text>
      {showBadge && (
        <Badge
          colorScheme="red"
          borderRadius="full"
          fontSize="10px"
          minW="18px"
          h="18px"
          display="flex"
          alignItems="center"
          justifyContent="center"
        >
          {unreadCount > 9 ? "9+" : unreadCount}
        </Badge>
      )}
    </Box>
  );
}

// ── Sidebar ──────────────────────────────────────────────────────────────────
function SidebarContent({ navItems, user, onNavigate, unreadCount }) {
  // Group items by their `group` field
  const groups = [];
  let current = "__INIT__";
  for (const item of navItems) {
    if (item.group !== current) {
      current = item.group;
      groups.push({ label: current, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  }

  return (
    <Flex
      direction="column"
      h="full"
      bg="linear-gradient(180deg, #001840 0%, #002B6B 60%, #003580 100%)"
      color="white"
      overflow="hidden"
    >
      {/* Logo */}
      <HStack
        spacing={3}
        px={5}
        h={TOPBAR_H}
        borderBottom="1px solid"
        borderColor="whiteAlpha.100"
        flexShrink={0}
      >
        <Flex
          w="34px" h="34px"
          borderRadius="10px"
          bg="rgba(76,175,26,.25)"
          align="center"
          justify="center"
          border="1px solid rgba(76,175,26,.4)"
        >
          <Icon as={GiHotSpices} boxSize={5} color="#4CAF1A" />
        </Flex>
        <Box>
          <Text fontWeight="800" fontSize="sm" lineHeight="1.1" letterSpacing="-0.2px">
            Spice Paradise
          </Text>
          <Text fontSize="10px" color="whiteAlpha.500" letterSpacing="0.5px">
            OPERATIONS SYSTEM
          </Text>
        </Box>
      </HStack>

      {/* Nav groups */}
      <VStack align="stretch" spacing={0} py={3} flex="1" overflowY="auto"
        css={{ "&::-webkit-scrollbar": { width: "0px" } }}>
        {groups.map((group, gi) => (
          <Box key={gi} mb={1}>
            {group.label && (
              <Text
                px={6}
                py="6px"
                fontSize="10px"
                fontWeight="700"
                letterSpacing="1.2px"
                color="#D4A53A"
                textTransform="uppercase"
              >
                {group.label}
              </Text>
            )}
            {group.items.map((item) => (
              <NavItem
                key={item.path}
                item={item}
                onNavigate={onNavigate}
                unreadCount={unreadCount}
              />
            ))}
            {gi < groups.length - 1 && (
              <Divider
                borderColor="whiteAlpha.100"
                my={2}
                mx={4}
                w="auto"
              />
            )}
          </Box>
        ))}
      </VStack>

      {/* Bottom: user strip */}
      <Box
        px={4}
        py={3}
        borderTop="1px solid"
        borderColor="whiteAlpha.100"
        bg="rgba(0,0,0,.2)"
        flexShrink={0}
      >
        <HStack spacing={3}>
          <Avatar
            name={user.name}
            size="sm"
            bg="#4CAF1A"
            color="white"
            fontSize="xs"
          >
            <AvatarBadge boxSize="10px" bg="green.400" border="2px solid" borderColor="#001840" />
          </Avatar>
          <Box flex="1" minW={0}>
            <Text fontSize="sm" fontWeight="600" noOfLines={1}>{user.name}</Text>
            <Text fontSize="10px" color="whiteAlpha.500" noOfLines={1}>{user.role}</Text>
          </Box>
        </HStack>
        <Text fontSize="10px" color="whiteAlpha.300" mt={2} textAlign="center">
          v1.0 · Sprint 5
        </Text>
      </Box>
    </Flex>
  );
}

// ── Main layout ──────────────────────────────────────────────────────────────
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isDesktop = useBreakpointValue({ base: false, lg: true });
  const [unreadCount, setUnreadCount] = useState(0);
  const { colorMode, toggleColorMode } = useColorMode();

  const mainBg      = useColorModeValue("#F0F4F8", "#0F172A");
  const topbarBg    = useColorModeValue("white", "#1E293B");
  const topbarBorder = useColorModeValue("gray.100", "gray.700");
  const titleColor  = useColorModeValue("#1E293B", "white");
  const subtitleColor = useColorModeValue("gray.400", "gray.500");
  const toggleHover = useColorModeValue("gray.100", "gray.700");

  const navItems = getNavForRole(user.role);
  const pageTitle = PAGE_TITLES[location.pathname] || "Paradise Spices";

  useEffect(() => {
    async function fetchCount() {
      try {
        const { data } = await notificationsApi.unreadCount();
        setUnreadCount(data.count);
      } catch {}
    }
    fetchCount();
    const id = setInterval(fetchCount, 60000);
    return () => clearInterval(id);
  }, []);

  const handleLogout = () => {
    logout();
    navigate("/signin", { replace: true });
  };

  // Initials for avatar
  const initials = user.name
    ? user.name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase()
    : "U";

  const roleColors = {
    "Admin":            { bg: "#4CAF1A", label: "Admin" },
    "Production Staff": { bg: "#3F51B5", label: "Staff" },
    "Order Manager":    { bg: "#FB8C00", label: "Manager" },
  };
  const roleInfo = roleColors[user.role] || { bg: "#4CAF1A", label: user.role };

  return (
    <Flex minH="100vh" bg={mainBg}>
      {/* Desktop sidebar */}
      {isDesktop && (
        <Box
          as="aside"
          w={SIDEBAR_W}
          flexShrink={0}
          position="sticky"
          top={0}
          h="100vh"
          boxShadow="4px 0 24px rgba(0,43,107,.15)"
          zIndex={10}
        >
          <SidebarContent
            navItems={navItems}
            user={user}
            unreadCount={unreadCount}
          />
        </Box>
      )}

      {/* Mobile drawer */}
      <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
        <DrawerOverlay backdropFilter="blur(4px)" />
        <DrawerContent maxW={SIDEBAR_W} p={0}>
          <SidebarContent
            navItems={navItems}
            user={user}
            onNavigate={onClose}
            unreadCount={unreadCount}
          />
        </DrawerContent>
      </Drawer>

      {/* Main area */}
      <Flex direction="column" flex="1" minW={0}>

        {/* ── Topbar ────────────────────────────────────────────────────── */}
        <Flex
          as="header"
          h={TOPBAR_H}
          align="center"
          gap={3}
          px={{ base: 4, md: 5 }}
          bg={topbarBg}
          borderBottom="1px solid"
          borderColor={topbarBorder}
          position="sticky"
          top={0}
          zIndex={20}
          boxShadow="0 1px 12px rgba(0,0,0,.06)"
        >
          {/* Mobile hamburger */}
          {!isDesktop && (
            <IconButton
              variant="ghost"
              aria-label="Menu"
              icon={<FiMenu />}
              fontSize="20px"
              onClick={onOpen}
              color="gray.600"
            />
          )}

          {/* Page title + breadcrumb */}
          <Box flex="1" minW={0}>
            <Text
              fontWeight="700"
              fontSize={{ base: "md", md: "lg" }}
              color={titleColor}
              noOfLines={1}
            >
              {pageTitle}
            </Text>
            <Text
              fontSize="11px"
              color={subtitleColor}
              display={{ base: "none", md: "block" }}
              noOfLines={1}
            >
              Paradise Spices &amp; Herbs · Integrated Operations System
            </Text>
          </Box>

          {/* Right controls */}
          <HStack spacing={2}>

            {/* Dark mode toggle */}
            <Tooltip
              label={colorMode === "light" ? "Switch to dark mode" : "Switch to light mode"}
              placement="bottom"
            >
              <IconButton
                variant="ghost"
                aria-label="Toggle color mode"
                icon={colorMode === "light" ? <FiMoon /> : <FiSun />}
                fontSize="17px"
                color={subtitleColor}
                onClick={toggleColorMode}
                _hover={{ bg: toggleHover }}
              />
            </Tooltip>

            {/* Bell */}
            <Tooltip
              label={
                unreadCount > 0
                  ? `${unreadCount} unread alert${unreadCount > 1 ? "s" : ""}`
                  : "All caught up"
              }
              placement="bottom"
            >
              <Box position="relative">
                <IconButton
                  variant="ghost"
                  aria-label="Notifications"
                  icon={<FiBell />}
                  fontSize="18px"
                  color={unreadCount > 0 ? "orange.500" : "gray.400"}
                  onClick={() => navigate("/notifications")}
                  _hover={{ bg: "orange.50" }}
                />
                {unreadCount > 0 && (
                  <Box
                    position="absolute"
                    top="6px"
                    right="6px"
                    w="9px"
                    h="9px"
                    borderRadius="full"
                    bg="red.500"
                    border="2px solid white"
                    animation={`${pulse} 1.8s ease-in-out infinite`}
                  />
                )}
              </Box>
            </Tooltip>

            {/* User dropdown */}
            <Menu placement="bottom-end" closeOnSelect>
              <MenuButton
                as={Box}
                cursor="pointer"
                _hover={{ opacity: 0.85 }}
                transition="opacity .15s"
              >
                <HStack spacing={2} pl={1} pr={2} py="6px"
                  borderRadius="10px"
                  _hover={{ bg: "gray.50" }}
                  transition="background .15s"
                >
                  <Avatar
                    name={user.name}
                    size="sm"
                    bg={roleInfo.bg}
                    color="white"
                    fontSize="xs"
                    fontWeight="700"
                  >
                    <AvatarBadge boxSize="10px" bg="green.400" border="2px solid white" />
                  </Avatar>
                  <Box display={{ base: "none", sm: "block" }} textAlign="left">
                    <Text fontSize="sm" fontWeight="600" lineHeight="1.2" color={titleColor}>
                      {user.name}
                    </Text>
                    <Text fontSize="11px" color={subtitleColor} lineHeight="1">
                      {user.role}
                    </Text>
                  </Box>
                  <Icon as={FiChevronRight}
                    transform="rotate(90deg)"
                    color="gray.400"
                    fontSize="12px"
                    display={{ base: "none", sm: "block" }}
                  />
                </HStack>
              </MenuButton>

              <MenuList
                shadow="xl"
                borderColor="gray.100"
                borderRadius="14px"
                py={2}
                minW="200px"
                overflow="hidden"
              >
                {/* User info header */}
                <Box px={4} pb={3} pt={1} borderBottom="1px solid" borderColor="gray.100" mb={1}>
                  <Text fontWeight="700" fontSize="sm" color={titleColor}>{user.name}</Text>
                  <Text fontSize="11px" color="gray.400">{user.email || user.username}</Text>
                  <Badge
                    mt={1}
                    colorScheme={
                      user.role === "Admin" ? "green"
                      : user.role === "Production Staff" ? "blue"
                      : "orange"
                    }
                    fontSize="10px"
                    borderRadius="full"
                    px={2}
                  >
                    {user.role}
                  </Badge>
                </Box>

                <MenuItem
                  icon={<FiUser />}
                  fontSize="sm"
                  fontWeight="500"
                  onClick={() => navigate("/settings")}
                  _hover={{ bg: "blue.50", color: "blue.600" }}
                >
                  My Profile
                </MenuItem>
                <MenuItem
                  icon={<FiSettings />}
                  fontSize="sm"
                  fontWeight="500"
                  onClick={() => navigate("/settings")}
                  _hover={{ bg: "gray.50" }}
                >
                  Settings
                </MenuItem>
                <MenuDivider />
                <MenuItem
                  icon={<FiLogOut />}
                  fontSize="sm"
                  fontWeight="500"
                  color="red.500"
                  onClick={handleLogout}
                  _hover={{ bg: "red.50", color: "red.600" }}
                >
                  Sign Out
                </MenuItem>
              </MenuList>
            </Menu>
          </HStack>
        </Flex>

        {/* Page content */}
        <Box as="main" flex="1" p={{ base: 4, md: 6 }} overflowX="hidden">
          <Outlet />
        </Box>
      </Flex>
    </Flex>
  );
}
