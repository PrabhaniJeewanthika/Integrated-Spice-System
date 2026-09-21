import {
  Outlet,
  NavLink,
  useNavigate,
  useLocation,
  Link as RouterLink,
} from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Box,
  Flex,
  HStack,
  VStack,
  Text,
  Icon,
  IconButton,
  Image,
  Avatar,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  useDisclosure,
  useBreakpointValue,
  Badge,
  Tooltip,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  useColorMode,
  useColorModeValue,
} from "@chakra-ui/react";
import { keyframes } from "@emotion/react";
import {
  FiMenu,
  FiBell,
  FiChevronDown,
  FiChevronRight,
  FiLogOut,
  FiSettings,
  FiSun,
  FiMoon,
  FiHome,
} from "react-icons/fi";
import { GiHotSpices } from "react-icons/gi";
import { useAuth } from "../context/AuthContext";
import { getNavForRole, NAV_ITEMS } from "../config/navigation";
import { notificationsApi } from "../api/notifications";
import { predictionsApi } from "../api/predictions";
import { FiCloud, FiCloudRain, FiMapPin } from "react-icons/fi";
const SIDEBAR_W = "260px";
const TOPBAR_H = "62px";
function BreadcrumbBar() {
  const location = useLocation();
  const bg = useColorModeValue("#F8FAFC", "#0F172A");
  const border = useColorModeValue("#E8EDF2", "#1E293B");
  const muted = useColorModeValue("#6B7280", "#94A3B8");
  const active = useColorModeValue("#204491", "#F8FAFC");
  const hover = useColorModeValue("#75B841", "#4ADE80");
  const current = NAV_ITEMS.find((item) => item.path === location.pathname);
  const crumbs = [
    { label: "Home", path: "/dashboard", icon: FiHome },
    ...(current && current.group ? [{ label: current.group, path: null }] : []),
    ...(current ? [{ label: current.label, path: current.path }] : []),
  ];
  if (!current) return null;
  return (
    <Box
      bg={bg}
      borderBottom="1px solid"
      borderColor={border}
      px={{ base: 4, md: 6 }}
      py="7px"
      flexShrink={0}
    >
      <Flex align="center" gap="6px">
        {crumbs.map((crumb, i) => (
          <Flex key={i} align="center" gap="6px">
            {i > 0 && <Icon as={FiChevronRight} boxSize="11px" color={muted} />}
            {crumb.path && i < crumbs.length - 1 ? (
              <Flex
                as={RouterLink}
                to={crumb.path}
                align="center"
                gap="4px"
                fontSize="11.5px"
                fontWeight="500"
                color={muted}
                _hover={{ color: hover, textDecoration: "none" }}
                transition="color 0.15s"
              >
                {crumb.icon && <Icon as={crumb.icon} boxSize="11px" />}
                <Text>{crumb.label}</Text>
              </Flex>
            ) : (
              <Flex align="center" gap="4px">
                {crumb.icon && (
                  <Icon
                    as={crumb.icon}
                    boxSize="11px"
                    color={i === crumbs.length - 1 ? "#75B841" : muted}
                  />
                )}
                <Text
                  fontSize="11.5px"
                  fontWeight={i === crumbs.length - 1 ? "700" : "500"}
                  color={i === crumbs.length - 1 ? active : muted}
                >
                  {crumb.label}
                </Text>
              </Flex>
            )}
          </Flex>
        ))}
      </Flex>
    </Box>
  );
}
function getGreeting(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
function formatClock(d) {
  let h = d.getHours(),
    m = d.getMinutes(),
    s = d.getSeconds();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} ${ampm}`;
}
function formatDate(d) {
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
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
function NavItem({ item, onNavigate, unreadCount }) {
  const showBadge = item.path === "/notifications" && unreadCount > 0;
  const activeBg = useColorModeValue("white", "rgba(255,255,255,0.1)");
  const activeColor = useColorModeValue("#16a34a", "#4ade80");
  const hoverBg = useColorModeValue("rgba(0,0,0,0.04)", "rgba(255,255,255,0.06)");
  const textColor = useColorModeValue("#475569", "#94A3B8");
  const hoverColor = useColorModeValue("#111827", "#F8FAFC");
  return (
    <Box
      as={NavLink}
      to={item.path}
      onClick={onNavigate}
      display="block"
      mx={3}
      my={1}
      borderRadius="12px"
      textDecoration="none !important"
      sx={{
        "& .ni": {
          transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
          color: textColor,
          bg: "transparent",
          borderRadius: "12px",
        },
        "& .ni-icon": {
          color: textColor,
          transition: "all 0.3s ease",
        },
        "&:hover .ni": {
          bg: hoverBg,
          color: hoverColor,
        },
        "&:hover .ni-icon": { 
          color: hoverColor, 
          transform: "scale(1.15)" 
        },
        "&.active .ni": {
          bg: activeBg,
          color: activeColor,
          fontWeight: "700",
          boxShadow: useColorModeValue(
            "0 4px 12px rgba(0,0,0,0.05)",
            "0 4px 12px rgba(0,0,0,0.2)"
          ),
        },
        "&.active .ni-icon": { 
          color: activeColor,
        },
      }}
    >
      <Flex
        className="ni"
        align="center"
        gap="14px"
        px={4}
        py="12px"
        fontSize="14px"
        letterSpacing="-0.2px"
      >
        <Icon
          className="ni-icon"
          as={item.icon}
          boxSize="18px"
          flexShrink={0}
        />
        <Text flex="1" noOfLines={1}>
          {item.label}
        </Text>
        {showBadge && (
          <Box
            bg="#DC2626"
            color="white"
            borderRadius="full"
            fontSize="10px"
            fontWeight="800"
            px={2}
            py="2px"
            display="flex"
            alignItems="center"
            lineHeight="1"
            boxShadow="0 2px 8px rgba(239,68,68,0.4)"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </Box>
        )}
      </Flex>
    </Box>
  );
}
function SidebarContent({ navItems, user, onNavigate, unreadCount }) {
  const bg = useColorModeValue("#F8FAFC", "#0F172A");
  const border = useColorModeValue("#D1D5DB", "#1E293B");
  const groupLabelColor = useColorModeValue("#6B7280", "#94A3B8");
  const userStripBg = useColorModeValue("white", "#1E293B");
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
    <Flex direction="column" h="full" bg={bg} overflow="hidden" borderRight="1px solid" borderColor={border}>
      {}
      <Flex
        align="center"
        gap={3}
        px={6}
        py={5}
        flexShrink={0}
      >
        {}
        <Box
          display="flex"
          alignItems="center"
          justifyContent="center"
          flexShrink={0}
        >
          <Image
            src="/logo.png"
            alt="Paradise Spices"
            h="65px"
            objectFit="contain"
            fallback={<Icon as={GiHotSpices} boxSize="40px" color="#204491" />}
          />
        </Box>
        <Box minW={0}>
          <Text
            fontWeight="800"
            fontSize="15px"
            letterSpacing="-0.3px"
            color={useColorModeValue("#111827", "white")}
            lineHeight="1.2"
          >
            Paradise Spices
          </Text>
          <Text
            fontSize="11px"
            color={groupLabelColor}
            fontWeight="500"
            mt="2px"
            noOfLines={1}
          >
            Management System
          </Text>
        </Box>
      </Flex>
      {}
      <VStack
        align="stretch"
        spacing={0}
        py={2}
        flex="1"
        overflowY="auto"
        css={{
          "&::-webkit-scrollbar": { width: "4px" },
          "&::-webkit-scrollbar-track": { background: "transparent" },
          "&::-webkit-scrollbar-thumb": { background: "rgba(0,0,0,0.1)", borderRadius: "10px" },
          "html.dark &::-webkit-scrollbar-thumb": { background: "rgba(255,255,255,0.1)" },
        }}
      >
        {groups.map((group, gi) => (
          <Box key={gi} mb={3}>
            {group.label && (
              <Box px={6} pt={gi === 0 ? 2 : 4} pb={2}>
                <Text
                  fontSize="10px"
                  fontWeight="700"
                  letterSpacing="1px"
                  color={groupLabelColor}
                  textTransform="uppercase"
                  noOfLines={1}
                >
                  {group.label}
                </Text>
              </Box>
            )}
            {group.items.map((item) => (
              <NavItem
                key={item.path}
                item={item}
                onNavigate={onNavigate}
                unreadCount={unreadCount}
              />
            ))}
          </Box>
        ))}
      </VStack>
      {}
      <Box
        p={4}
        flexShrink={0}
      >
        <Flex 
          align="center" 
          gap={3} 
          p={3}
          bg={userStripBg}
          borderRadius="16px"
          border="1px solid"
          borderColor={border}
          boxShadow="sm"
        >
          <Box position="relative" flexShrink={0}>
            <Avatar
              name={user.name}
              size="sm"
              color="white"
              fontWeight="700"
              sx={{ background: "linear-gradient(135deg, #0ea5e9, #2563eb)" }}
            />
            <Box
              position="absolute"
              bottom="-2px"
              right="-2px"
              w="12px"
              h="12px"
              borderRadius="full"
              bg="#22C55E"
              border="2px solid"
              borderColor={userStripBg}
              animation={`${onlinePulse} 3s ease-in-out infinite`}
            />
          </Box>
          <Box flex="1" minW={0}>
            <Text
              fontSize="13px"
              fontWeight="700"
              color={useColorModeValue("#111827", "white")}
              letterSpacing="-0.2px"
              noOfLines={1}
            >
              {user.name}
            </Text>
            <Text
              fontSize="11px"
              color={groupLabelColor}
              fontWeight="500"
              noOfLines={1}
            >
              {user.role}
            </Text>
          </Box>
        </Flex>
      </Box>
    </Flex>
  );
}
function Footer() {
  const bg = useColorModeValue("white", "#111827");
  const muted = useColorModeValue("#6B7280", "#6B7280");
  const copy = useColorModeValue("#B0BEC5", "#475569");
  return (
    <Box
      as="footer"
      bg={bg}
      flexShrink={0}
      position="relative"
      overflow="hidden"
      borderTop="3px solid transparent"
      sx={{
        borderImage:
          "linear-gradient(to right, #22C55E 0%, #F59E0B 50%, #DC2626 100%) 1",
      }}
    >
      <Flex align="center" px={6} py={3} gap={4}>
        {}
        <Flex align="center" gap={2} flex="1" minW={0}>
          <Text fontSize="18px" lineHeight="1" flexShrink={0}>
            🌿
          </Text>
          <Box minW={0}>
            <Text fontSize="12.5px" color={muted} noOfLines={1}>
              Delivering{" "}
              <Text as="span" fontWeight="700" color="#75B841">
                Purity
              </Text>
              {", "}
              <Text as="span" fontWeight="700" color="#F59E0B">
                Flavor
              </Text>
              {" & "}
              <Text as="span" fontWeight="700" color="#DC2626">
                Trust
              </Text>
              {" in Every Spice."}
            </Text>
            <Text fontSize="10px" color={copy} mt="2px" noOfLines={1}>
              Paradise Spices &amp; Herbs (Pvt) Ltd · ISOS Sprint 5 · © 2026
            </Text>
          </Box>
        </Flex>
      </Flex>
    </Box>
  );
}
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { isOpen, onOpen, onClose } = useDisclosure();
  const isDesktop = useBreakpointValue({ base: false, lg: true });
  const [unread, setUnread] = useState(0);
  const [notifsList, setNotifsList] = useState([]);
  const { colorMode, toggleColorMode } = useColorMode();
  const mainBg = useColorModeValue("#F4F7F4", "#0B1120");
  const topbarBg = useColorModeValue("rgba(255, 255, 255, 0.8)", "rgba(15, 23, 42, 0.8)");
  const topbarBorder = useColorModeValue("#D1D5DB", "#1E293B");
  const titleColor = useColorModeValue("#1B3A78", "#F8FAFC");
  const subtitleColor = useColorModeValue("#6B7280", "#94A3B8");
  const iconColor = useColorModeValue("#6B7280", "#94A3B8");
  const hoverBg = useColorModeValue("#F8FAFC", "#1E293B");
  const userBtnBg = useColorModeValue("#F8FAFC", "#1E293B");
  const userBtnBorder = useColorModeValue("#D1D5DB", "#334155");
  const userBtnHoverBorder = useColorModeValue("#D1D5DB", "#475569");
  const userBtnHoverBg = useColorModeValue("#EEF2F7", "#334155");
  const menuBg = useColorModeValue("white", "#1E293B");
  const menuBorder = useColorModeValue("#E5E9F0", "#334155");
  const menuItemColor = useColorModeValue("#374151", "#F1F5F9");
  const menuItemHover = useColorModeValue("#F1F4F8", "#334155");
  const dividerColor = useColorModeValue("#EAEDF2", "#334155");
  const notifHoverBg = useColorModeValue("orange.50", "#334155");
  const bellBorderColor = useColorModeValue("white", "#1E293B");
  const logoutHoverBg = useColorModeValue("#FDEAEA", "rgba(239, 68, 68, 0.15)");
  const [now, setNow] = useState(new Date());
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    async function fetchWeather() {
      try {
        const { data } = await predictionsApi.currentWeather();
        setWeather(data);
      } catch (err) {
        console.error("Failed to fetch weather", err);
      }
    }
    fetchWeather();
    const id = setInterval(fetchWeather, 30 * 60 * 1000); // 30 minutes
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    async function fetchNotifs() {
      try {
        const { data } = await notificationsApi.list();
        setNotifsList(data.slice(0, 5));
        setUnread(data.filter(n => n.status === "UNREAD").length);
      } catch {}
    }
    fetchNotifs();
    const id = setInterval(fetchNotifs, 60_000);
    return () => clearInterval(id);
  }, []);
  if (!user) return null;
  const navItems = getNavForRole(user.role);
  const handleLogout = () => {
    logout();
    navigate("/signin", { replace: true });
  };
  const roleInfo = {
    Admin: { scheme: "green", label: "Admin" },
    "Production Staff": { scheme: "blue", label: "Staff" },
    "Order Manager": { scheme: "orange", label: "Manager" },
  }[user.role] || { scheme: "green", label: user.role };
  return (
    <Flex minH="100vh" bg={mainBg}>
      {}
      {isDesktop && (
        <Box
          as="aside"
          w={SIDEBAR_W}
          flexShrink={0}
          position="fixed"
          top={0}
          left={0}
          h="100vh"
          zIndex={10}
          boxShadow="4px 0 24px rgba(0,0,0,0.25)"
        >
          <SidebarContent
            navItems={navItems}
            user={user}
            unreadCount={unread}
          />
        </Box>
      )}
      {}
      <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
        <DrawerOverlay backdropFilter="blur(8px)" bg="blackAlpha.600" />
        <DrawerContent maxW={SIDEBAR_W} p={0} shadow="none">
          <SidebarContent
            navItems={navItems}
            user={user}
            onNavigate={onClose}
            unreadCount={unread}
          />
        </DrawerContent>
      </Drawer>
      {}
      <Flex direction="column" flex="1" minW={0} ml={isDesktop ? SIDEBAR_W : 0}>
        {}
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
          backdropFilter="blur(12px)"
          boxShadow="0 4px 20px rgba(0,0,0,0.03)"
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
          {}
          <Box flex="1" minW={0}>
            <Flex align="center" gap={3} wrap="nowrap">
              <Text
                fontWeight="800"
                fontSize={{ base: "15px", md: "18px" }}
                color={titleColor}
                letterSpacing="-0.5px"
                sx={{ fontVariantNumeric: "tabular-nums" }}
                lineHeight="1.2"
              >
                {formatClock(now)}
              </Text>

              {weather && (
                <Flex align="center" gap={1.5} display={{ base: "none", sm: "flex" }}>
                  <Icon
                    as={weather.rainfall > 5 ? FiCloudRain : (weather.rainfall > 0 ? FiCloud : FiSun)}
                    color={weather.rainfall > 5 ? "blue.400" : (weather.rainfall > 0 ? "gray.400" : "orange.400")}
                    boxSize="15px"
                  />
                  <Text fontSize="12px" fontWeight="700" color={titleColor}>
                    {weather.temperature}°C
                  </Text>
                  <Tooltip label={weather.location} hasArrow placement="bottom">
                    <Flex align="center" gap={1} color={subtitleColor}>
                      <Icon as={FiMapPin} boxSize="10px" />
                      <Text fontSize="10px" fontWeight="600" letterSpacing="0.5px" textTransform="uppercase">
                        {weather.location}
                      </Text>
                    </Flex>
                  </Tooltip>
                </Flex>
              )}

              <Text
                fontSize="11px"
                color={subtitleColor}
                display={{ base: "none", lg: "block" }}
                letterSpacing="-0.1px"
                noOfLines={1}
                ml={1}
              >
                {getGreeting(now.getHours())}, {(user.name || user.username || "").split(" ")[0]}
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
            {}
            <Tooltip
              label={colorMode === "light" ? "Dark mode" : "Light mode"}
              hasArrow
              placement="bottom"
            >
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
            {}
            <Menu placement="bottom-end" closeOnSelect>
              <Box position="relative" display="inline-block">
                <Tooltip
                  label={
                    unread > 0
                      ? `${unread} unread notification${unread !== 1 ? "s" : ""}`
                      : "All clear"
                  }
                  hasArrow
                  placement="bottom"
                >
                  <MenuButton
                    as={IconButton}
                    variant="ghost"
                    aria-label="Notifications"
                    icon={<FiBell />}
                    fontSize="17px"
                    color={unread > 0 ? "orange.500" : iconColor}
                    borderRadius="10px"
                    _hover={{ bg: unread > 0 ? notifHoverBg : hoverBg }}
                    transition="all 0.15s"
                  />
                </Tooltip>
                {unread > 0 && (
                  <Box
                    position="absolute"
                    top="10px"
                    right="10px"
                    w="7px"
                    h="7px"
                    borderRadius="full"
                    bg="red.500"
                    border="1.5px solid"
                    borderColor={bellBorderColor}
                    animation={`${notifPulse} 2s ease-in-out infinite`}
                    pointerEvents="none"
                  />
                )}
              </Box>
              <MenuList
                bg={menuBg}
                border="1px solid"
                borderColor={menuBorder}
                borderRadius="16px"
                boxShadow="xl"
                w="320px"
                p={2}
                zIndex={10}
              >
                <Flex px={3} py={2} justify="space-between" align="center">
                  <Text fontSize="14px" fontWeight="600" color={titleColor}>
                    Notifications
                  </Text>
                  {unread > 0 && (
                    <Badge colorScheme="red" borderRadius="full" px={2}>
                      {unread} New
                    </Badge>
                  )}
                </Flex>
                <Box w="100%" h="1px" bg={menuBorder} my={1} />
                {notifsList.length === 0 ? (
                  <Text px={4} py={6} fontSize="13px" color={subtitleColor} textAlign="center">
                    No recent notifications.
                  </Text>
                ) : (
                  <VStack align="stretch" spacing={1} maxH="300px" overflowY="auto">
                    {notifsList.map(n => (
                      <MenuItem
                        key={n.id}
                        onClick={() => navigate("/notifications")}
                        bg="transparent"
                        _hover={{ bg: hoverBg, borderRadius: "8px" }}
                        px={3}
                        py={2}
                      >
                        <Box flex="1" w="100%">
                          <Text fontSize="13px" fontWeight={n.status === "UNREAD" ? "600" : "500"} color={titleColor} noOfLines={1}>
                            {n.title}
                          </Text>
                          <Text fontSize="12px" color={subtitleColor} noOfLines={2} mt="2px">
                            {n.message}
                          </Text>
                        </Box>
                      </MenuItem>
                    ))}
                  </VStack>
                )}
                <Box w="100%" h="1px" bg={menuBorder} my={1} />
                <MenuItem
                  onClick={() => navigate("/notifications")}
                  bg="transparent"
                  _hover={{ bg: hoverBg, borderRadius: "8px" }}
                  justifyContent="center"
                >
                  <Text fontSize="13px" fontWeight="600" color="blue.500">
                    View All Notifications
                  </Text>
                </MenuItem>
              </MenuList>
            </Menu>
            {}
            <Box w="1px" h="20px" bg={dividerColor} mx={1} />
            {}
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
                  _hover={{
                    bg: userBtnHoverBg,
                    borderColor: userBtnHoverBorder,
                  }}
                  transition="all 0.15s"
                >
                  <Avatar
                    name={user.name}
                    size="xs"
                    color="white"
                    fontSize="10px"
                    fontWeight="800"
                    sx={{
                      background: "linear-gradient(135deg, #1B3A78, #22C55E)",
                    }}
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
                <Box
                  px={4}
                  py={3}
                  borderBottom="1px solid"
                  borderColor={dividerColor}
                  mb={1}
                >
                  <Flex align="center" gap={3}>
                    <Avatar
                      name={user.name}
                      size="sm"
                      color="white"
                      fontSize="12px"
                      fontWeight="700"
                      sx={{
                        background: "linear-gradient(135deg, #1B3A78, #22C55E)",
                      }}
                    />
                    <Box minW={0}>
                      <Text
                        fontWeight="700"
                        fontSize="13.5px"
                        color={menuItemColor}
                        noOfLines={1}
                      >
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
                  _hover={{ bg: logoutHoverBg }}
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
        {}
        <BreadcrumbBar />
        {}
        <Box as="main" flex="1" p={{ base: 4, md: 6 }} overflowX="hidden">
          <Outlet />
        </Box>
        {}
        <Footer />
      </Flex>
    </Flex>
  );
}