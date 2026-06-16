import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Box, Flex, HStack, VStack, Text, Icon, IconButton, Image,
  Avatar, Drawer, DrawerOverlay, DrawerContent,
  useDisclosure, useBreakpointValue, Badge, Tooltip,
  Menu, MenuButton, MenuList, MenuItem,
  useColorMode, useColorModeValue,
} from "@chakra-ui/react";
import { keyframes } from "@emotion/react";
import {
  FiMenu, FiBell, FiChevronDown, FiLogOut, FiUser, FiSettings,
  FiSun, FiMoon,
} from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { useAuth } from "../context/AuthContext";
import { getNavForRole } from "../config/navigation";
import { notificationsApi } from "../api/notifications";

const SIDEBAR_W = "248px";
const TOPBAR_H  = "62px";

function getGreeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatClock(d) {
  let h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} ${ampm}`;
}

function formatDate(d) {
  return d.toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });
}

const notifPulse = keyframes`
  0%   { box-shadow: 0 0 0 0 rgba(239,68,68,.7); }
  70%  { box-shadow: 0 0 0 8px rgba(239,68,68,0); }
  100% { box-shadow: 0 0 0 0 rgba(239,68,68,0); }
`;

const onlinePulse = keyframes`
  0%, 100% { opacity: 1; }
  50%       { opacity: 0.5; }
`;

// ── Sidebar nav item ─────────────────────────────────────────────────────────
function NavItem({ item, onNavigate, unreadCount }) {
  const showBadge = item.path === "/notifications" && unreadCount > 0;
  return (
    <Box
      as={NavLink}
      to={item.path}
      onClick={onNavigate}
      display="block"
      mx={2}
      my="1px"
      textDecoration="none !important"
      sx={{
        "& .ni": {
          transition: "all 0.15s ease",
          color: "rgba(255,255,255,0.42)",
          borderColor: "transparent",
          bg: "transparent",
        },
        "&:hover .ni": {
          color: "rgba(255,255,255,0.78)",
          bg: "rgba(255,255,255,0.06)",
          borderColor: "rgba(255,255,255,0.07)",
        },
        "&.active .ni": {
          color: "white",
          fontWeight: "600",
          bg: "rgba(76,175,26,0.13)",
          borderColor: "rgba(76,175,26,0.3)",
          boxShadow: "0 2px 16px rgba(76,175,26,0.1), inset 0 1px 0 rgba(76,175,26,0.12)",
        },
        "&.active .ni-icon": { color: "#6EDE30" },
      }}
    >
      <Flex
        className="ni"
        align="center"
        gap="10px"
        px={3}
        py="9px"
        borderRadius="10px"
        border="1px solid"
        fontSize="13.5px"
        letterSpacing="-0.1px"
      >
        <Icon
          className="ni-icon"
          as={item.icon}
          boxSize="15px"
          flexShrink={0}
          transition="color 0.15s"
        />
        <Text flex="1" noOfLines={1}>{item.label}</Text>
        {showBadge && (
          <Box
            bg="rgba(239,68,68,0.88)"
            color="white"
            borderRadius="5px"
            fontSize="9px"
            fontWeight="700"
            px="5px"
            minH="16px"
            display="flex"
            alignItems="center"
            lineHeight="1"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </Box>
        )}
      </Flex>
    </Box>
  );
}

// ── Sidebar content ──────────────────────────────────────────────────────────
function SidebarContent({ navItems, user, onNavigate, unreadCount }) {
  const groups = [];
  let current = "__INIT__";
  for (const item of navItems) {
    if (item.group !== current) {
      current = item.group;
      groups.push({ label: current, items: [] });
    }
    groups[groups.length - 1].items.push(item);
  }

  const roleTag = {
    "Admin":            { color: "#86EFAC", bg: "rgba(134,239,172,0.1)"  },
    "Production Staff": { color: "#93C5FD", bg: "rgba(147,197,253,0.1)"  },
    "Order Manager":    { color: "#FBB76E", bg: "rgba(251,183,110,0.1)"  },
  }[user.role] || { color: "#86EFAC", bg: "rgba(134,239,172,0.1)" };

  return (
    <Flex
      direction="column"
      h="full"
      position="relative"
      bg="linear-gradient(160deg, #070F1D 0%, #0C1830 55%, #091422 100%)"
      overflow="hidden"
      borderRight="1px solid rgba(255,255,255,0.04)"
    >
      {/* ── Logo ──── */}
      <Flex
        align="center"
        gap={3}
        px={5}
        h={TOPBAR_H}
        borderBottom="1px solid rgba(255,255,255,0.04)"
        flexShrink={0}
        position="relative"
        zIndex={1}
      >
        <Flex
          w="34px" h="34px"
          borderRadius="10px"
          bg="rgba(76,175,26,0.14)"
          border="1px solid rgba(76,175,26,0.28)"
          align="center"
          justify="center"
          flexShrink={0}
          overflow="hidden"
          boxShadow="0 0 22px rgba(76,175,26,0.12)"
        >
          <Image
            src="/logo.png"
            alt="Paradise Spices"
            boxSize="26px"
            objectFit="contain"
            fallback={<Icon as={GiHotSpices} boxSize="17px" color="#6EDE30" />}
          />
        </Flex>
        <Box minW={0}>
          <Text
            fontWeight="800"
            fontSize="14px"
            lineHeight="1.1"
            letterSpacing="-0.4px"
            color="white"
          >
            Paradise Spices
          </Text>
          <Text
            fontSize="9px"
            letterSpacing="1.8px"
            color="rgba(255,255,255,0.26)"
            textTransform="uppercase"
            mt="2px"
          >
            Operations
          </Text>
        </Box>
      </Flex>

      {/* ── Nav ──── */}
      <VStack
        align="stretch"
        spacing={0}
        py={3}
        flex="1"
        overflowY="auto"
        position="relative"
        zIndex={1}
        css={{ "&::-webkit-scrollbar": { display: "none" } }}
      >
        {groups.map((group, gi) => (
          <Box key={gi} mb={2}>
            {group.label && (
              <Text
                px={5}
                pt={gi === 0 ? "2px" : "6px"}
                pb="5px"
                fontSize="9.5px"
                fontWeight="700"
                letterSpacing="1.5px"
                color="rgba(212,165,58,0.6)"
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
              <Box h="1px" bg="rgba(255,255,255,0.05)" mx={4} mt={3} />
            )}
          </Box>
        ))}
      </VStack>

      {/* ── Decorative spice background (fades into footer) ──── */}
      <Box
        position="absolute"
        left={0}
        right={0}
        bottom={0}
        h="200px"
        bgImage="url(/spices-bg.png)"
        bgSize="cover"
        bgPosition="center"
        opacity={0.16}
        pointerEvents="none"
        zIndex={0}
        sx={{
          maskImage: "linear-gradient(to bottom, transparent 0%, black 60%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 60%)",
        }}
      />

      {/* ── User strip ──── */}
      <Box
        px={3}
        py={3}
        borderTop="1px solid rgba(255,255,255,0.05)"
        bg="rgba(0,0,0,0.18)"
        flexShrink={0}
        position="relative"
        zIndex={1}
      >
        <Flex align="center" gap={3} px={2}>
          <Box position="relative" flexShrink={0}>
            <Avatar
              name={user.name}
              size="sm"
              color="white"
              fontSize="12px"
              fontWeight="700"
              sx={{ background: "linear-gradient(135deg, #0E7A2F, #4CAF1A)" }}
            />
            <Box
              position="absolute"
              bottom="0"
              right="0"
              w="9px" h="9px"
              borderRadius="full"
              bg="#22C55E"
              border="1.5px solid #070F1D"
              animation={`${onlinePulse} 3s ease-in-out infinite`}
            />
          </Box>
          <Box flex="1" minW={0}>
            <Text
              fontSize="13px"
              fontWeight="600"
              color="white"
              letterSpacing="-0.2px"
              noOfLines={1}
            >
              {user.name}
            </Text>
            <Box
              display="inline-flex"
              alignItems="center"
              px="7px" py="1.5px"
              mt="3px"
              borderRadius="5px"
              bg={roleTag.bg}
            >
              <Text fontSize="9px" fontWeight="700" color={roleTag.color} letterSpacing="0.4px">
                {user.role}
              </Text>
            </Box>
          </Box>
        </Flex>
        <Text
          fontSize="9px"
          color="rgba(255,255,255,0.17)"
          textAlign="center"
          mt={2.5}
          letterSpacing="0.8px"
          textTransform="uppercase"
        >
          v1.0 · Sprint 5
        </Text>
      </Box>
    </Flex>
  );
}

// ── Main layout ──────────────────────────────────────────────────────────────
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate    = useNavigate();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isDesktop   = useBreakpointValue({ base: false, lg: true });
  const [unread, setUnread] = useState(0);
  const { colorMode, toggleColorMode } = useColorMode();

  // Colours — all called at component top level
  const mainBg            = useColorModeValue("#EEF2F7", "#070D1B");
  const topbarBg          = useColorModeValue("rgba(255,255,255,0.96)", "rgba(10,18,35,0.96)");
  const topbarBorder      = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const titleColor        = useColorModeValue("#0F172A", "#F0F6FF");
  const subtitleColor     = useColorModeValue("#94A3B8", "#3D4F6B");
  const iconColor         = useColorModeValue("#6B7280", "#526070");
  const hoverBg           = useColorModeValue("rgba(0,0,0,0.04)", "rgba(255,255,255,0.05)");
  const userBtnBg         = useColorModeValue("rgba(0,0,0,0.025)", "rgba(255,255,255,0.04)");
  const userBtnBorder     = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.07)");
  const userBtnHoverBorder= useColorModeValue("rgba(0,0,0,0.14)", "rgba(255,255,255,0.12)");
  const userBtnHoverBg    = useColorModeValue("rgba(0,0,0,0.05)", "rgba(255,255,255,0.06)");
  const menuBg            = useColorModeValue("white", "#0E1A2E");
  const menuBorder        = useColorModeValue("rgba(0,0,0,0.07)", "rgba(255,255,255,0.07)");
  const menuItemColor     = useColorModeValue("#1E293B", "#D1E0F0");
  const menuItemHover     = useColorModeValue("rgba(0,0,0,0.04)", "rgba(255,255,255,0.05)");
  const dividerColor      = useColorModeValue("rgba(0,0,0,0.05)", "rgba(255,255,255,0.06)");
  const notifHoverBg      = useColorModeValue("orange.50", "rgba(251,146,60,0.08)");
  const bellBorderColor   = useColorModeValue("white", "rgba(10,18,35,0.96)");

  const navItems = getNavForRole(user.role);

  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    async function fetchCount() {
      try {
        const { data } = await notificationsApi.unreadCount();
        setUnread(data.count);
      } catch {}
    }
    fetchCount();
    const id = setInterval(fetchCount, 60_000);
    return () => clearInterval(id);
  }, []);

  const handleLogout = () => { logout(); navigate("/signin", { replace: true }); };

  const roleInfo = {
    "Admin":            { scheme: "green",  label: "Admin"   },
    "Production Staff": { scheme: "blue",   label: "Staff"   },
    "Order Manager":    { scheme: "orange", label: "Manager" },
  }[user.role] || { scheme: "green", label: user.role };

  return (
    <Flex minH="100vh" bg={mainBg}>

      {/* ── Desktop Sidebar ──────────────────────────────────────────── */}
      {isDesktop && (
        <Box
          as="aside"
          w={SIDEBAR_W}
          flexShrink={0}
          position="sticky"
          top={0}
          h="100vh"
          zIndex={10}
          boxShadow="4px 0 40px rgba(0,0,0,0.28)"
        >
          <SidebarContent navItems={navItems} user={user} unreadCount={unread} />
        </Box>
      )}

      {/* ── Mobile Drawer ────────────────────────────────────────────── */}
      <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
        <DrawerOverlay backdropFilter="blur(8px)" bg="blackAlpha.600" />
        <DrawerContent maxW={SIDEBAR_W} p={0} shadow="none">
          <SidebarContent navItems={navItems} user={user} onNavigate={onClose} unreadCount={unread} />
        </DrawerContent>
      </Drawer>

      {/* ── Main Area ────────────────────────────────────────────────── */}
      <Flex direction="column" flex="1" minW={0}>

        {/* Topbar */}
        <Flex
          as="header"
          h={TOPBAR_H}
          align="center"
          gap={3}
          px={{ base: 4, md: 6 }}
          bg={topbarBg}
          borderBottom="1px solid"
          borderColor={topbarBorder}
          position="sticky"
          top={0}
          zIndex={20}
          boxShadow="0 2px 24px rgba(0,0,0,0.05)"
          backdropFilter="blur(14px)"
        >
          {!isDesktop && (
            <IconButton
              variant="ghost"
              aria-label="Menu"
              icon={<FiMenu />}
              fontSize="20px"
              onClick={onOpen}
              color={iconColor}
              borderRadius="10px"
              _hover={{ bg: hoverBg }}
            />
          )}

          {/* Clock & greeting */}
          <Box flex="1" minW={0}>
            <Flex align="baseline" gap={2} wrap="nowrap">
              <Text
                fontWeight="800"
                fontSize={{ base: "15px", md: "18px" }}
                color={titleColor}
                letterSpacing="-0.5px"
                fontVariantNumeric="tabular-nums"
                lineHeight="1.2"
              >
                {formatClock(now)}
              </Text>
              <Text
                fontSize="11px"
                color={subtitleColor}
                display={{ base: "none", sm: "block" }}
                letterSpacing="-0.1px"
                noOfLines={1}
              >
                {getGreeting(now.getHours())}, {user.name.split(" ")[0]}
              </Text>
            </Flex>
            <Text
              fontSize="10.5px"
              color={subtitleColor}
              display={{ base: "none", md: "block" }}
              letterSpacing="0.05px"
              mt="1px"
            >
              {formatDate(now)}
            </Text>
          </Box>

          <HStack spacing={1}>
            {/* Theme toggle */}
            <Tooltip label={colorMode === "light" ? "Dark mode" : "Light mode"} hasArrow placement="bottom">
              <IconButton
                variant="ghost"
                aria-label="Toggle theme"
                icon={colorMode === "light" ? <FiMoon /> : <FiSun />}
                fontSize="16px"
                color={iconColor}
                onClick={toggleColorMode}
                borderRadius="10px"
                _hover={{ bg: hoverBg, color: titleColor }}
                transition="all 0.15s"
              />
            </Tooltip>

            {/* Bell */}
            <Tooltip
              label={unread > 0 ? `${unread} unread notification${unread !== 1 ? "s" : ""}` : "All clear"}
              hasArrow placement="bottom"
            >
              <Box position="relative">
                <IconButton
                  variant="ghost"
                  aria-label="Notifications"
                  icon={<FiBell />}
                  fontSize="17px"
                  color={unread > 0 ? "orange.500" : iconColor}
                  onClick={() => navigate("/notifications")}
                  borderRadius="10px"
                  _hover={{ bg: unread > 0 ? notifHoverBg : hoverBg }}
                  transition="all 0.15s"
                />
                {unread > 0 && (
                  <Box
                    position="absolute"
                    top="10px" right="10px"
                    w="7px" h="7px"
                    borderRadius="full"
                    bg="red.500"
                    border="1.5px solid"
                    borderColor={bellBorderColor}
                    animation={`${notifPulse} 2s ease-in-out infinite`}
                  />
                )}
              </Box>
            </Tooltip>

            {/* Separator */}
            <Box w="1px" h="20px" bg={dividerColor} mx={1} />

            {/* User dropdown */}
            <Menu placement="bottom-end" closeOnSelect>
              <MenuButton as={Box} cursor="pointer" borderRadius="10px">
                <HStack
                  spacing={2}
                  px={2.5}
                  py="6px"
                  borderRadius="10px"
                  border="1px solid"
                  borderColor={userBtnBorder}
                  bg={userBtnBg}
                  _hover={{ bg: userBtnHoverBg, borderColor: userBtnHoverBorder }}
                  transition="all 0.15s"
                >
                  <Avatar
                    name={user.name}
                    size="xs"
                    color="white"
                    fontSize="10px"
                    fontWeight="800"
                    sx={{ background: "linear-gradient(135deg, #0E7A2F, #4CAF1A)" }}
                  />
                  <Box display={{ base: "none", sm: "block" }} textAlign="left">
                    <Text
                      fontSize="12.5px"
                      fontWeight="600"
                      lineHeight="1.2"
                      color={titleColor}
                      letterSpacing="-0.2px"
                    >
                      {user.name}
                    </Text>
                    <Text fontSize="10px" color={subtitleColor} lineHeight="1">
                      {user.role}
                    </Text>
                  </Box>
                  <Icon
                    as={FiChevronDown}
                    color={iconColor}
                    fontSize="11px"
                    display={{ base: "none", sm: "block" }}
                  />
                </HStack>
              </MenuButton>

              <MenuList
                bg={menuBg}
                border="1px solid"
                borderColor={menuBorder}
                borderRadius="16px"
                boxShadow="0 24px 60px rgba(0,0,0,0.14), 0 8px 20px rgba(0,0,0,0.08)"
                py={1.5}
                minW="220px"
              >
                <Box px={4} py={3} borderBottom="1px solid" borderColor={dividerColor} mb={1}>
                  <Flex align="center" gap={3}>
                    <Avatar
                      name={user.name}
                      size="sm"
                      color="white"
                      fontSize="12px"
                      fontWeight="700"
                      sx={{ background: "linear-gradient(135deg, #0E7A2F, #4CAF1A)" }}
                    />
                    <Box minW={0}>
                      <Text fontWeight="700" fontSize="13.5px" color={menuItemColor} noOfLines={1}>
                        {user.name}
                      </Text>
                      <Text fontSize="11px" color={subtitleColor} noOfLines={1}>
                        {user.email || user.username}
                      </Text>
                    </Box>
                  </Flex>
                  <Badge
                    mt={2}
                    colorScheme={roleInfo.scheme}
                    fontSize="9px"
                    borderRadius="5px"
                    px={2}
                    py="2px"
                    textTransform="uppercase"
                    letterSpacing="0.5px"
                  >
                    {roleInfo.label}
                  </Badge>
                </Box>

                <MenuItem
                  icon={<FiUser size="13px" />}
                  fontSize="13.5px"
                  fontWeight="500"
                  color={menuItemColor}
                  onClick={() => navigate("/settings")}
                  _hover={{ bg: menuItemHover }}
                  bg="transparent"
                  px={4}
                  py={2.5}
                  mx={1.5}
                  borderRadius="8px"
                >
                  My Profile
                </MenuItem>
                <MenuItem
                  icon={<FiSettings size="13px" />}
                  fontSize="13.5px"
                  fontWeight="500"
                  color={menuItemColor}
                  onClick={() => navigate("/settings")}
                  _hover={{ bg: menuItemHover }}
                  bg="transparent"
                  px={4}
                  py={2.5}
                  mx={1.5}
                  borderRadius="8px"
                >
                  Settings
                </MenuItem>
                <Box h="1px" bg={dividerColor} mx={3} my={1.5} />
                <MenuItem
                  icon={<FiLogOut size="13px" />}
                  fontSize="13.5px"
                  fontWeight="500"
                  color="red.400"
                  onClick={handleLogout}
                  _hover={{ bg: "rgba(239,68,68,0.08)" }}
                  bg="transparent"
                  px={4}
                  py={2.5}
                  mx={1.5}
                  borderRadius="8px"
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
