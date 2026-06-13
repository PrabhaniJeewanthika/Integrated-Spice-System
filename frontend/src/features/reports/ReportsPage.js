import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Heading, Text, VStack, HStack, SimpleGrid, Flex, Spinner,
  Stat, StatLabel, StatNumber, StatHelpText, StatArrow,
  Badge, Select, Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Tabs, TabList, TabPanels, Tab, TabPanel, Icon, Progress,
  Button, Menu, MenuButton, MenuList, MenuItem, MenuDivider,
  useColorModeValue, useToast, Divider,
} from "@chakra-ui/react";
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip as RTooltip,
  Legend, ResponsiveContainer, PieChart, Pie, Cell, ReferenceLine,
} from "recharts";
import {
  FiTrendingUp, FiTrendingDown, FiPackage, FiTruck, FiAlertTriangle,
  FiBarChart2, FiDownload, FiFileText, FiImage, FiChevronDown,
  FiDollarSign, FiGrid, FiShoppingCart,
} from "react-icons/fi";
import { reportsApi } from "../../api/reports";

const COLORS = [
  "#4CAF1A","#002B6B","#D4A53A","#E53E3E","#805AD5",
  "#DD6B20","#319795","#2B6CB0","#C05621","#2F855A",
];

const COMPANY = "Paradise Spices & Herbs (Pvt) Ltd";
const TODAY   = new Date().toLocaleDateString("en-GB",
  { day:"2-digit", month:"short", year:"numeric" });

// ── Formatters ─────────────────────────────────────────────────────────────
function fmtNum(n)  { return Number(n || 0).toLocaleString(); }
function fmtLKR(n)  {
  const v = Number(n || 0);
  if (v >= 1_000_000) return `LKR ${(v/1_000_000).toFixed(2)}M`;
  if (v >= 1_000)     return `LKR ${(v/1_000).toFixed(1)}K`;
  return `LKR ${v.toLocaleString()}`;
}

// ── KPI Card ───────────────────────────────────────────────────────────────
function KpiCard({ label, value, sub, icon: Ic, color, arrow }) {
  const bg     = useColorModeValue("white","#1E293B");
  const border = useColorModeValue("gray.100","gray.700");
  return (
    <Box bg={bg} borderRadius="xl" p={4} boxShadow="sm"
      borderLeftWidth={4} borderLeftColor={color}
      borderWidth="1px" borderColor={border}>
      <HStack justify="space-between">
        <Stat>
          <StatLabel color="gray.500" fontSize="xs">{label}</StatLabel>
          <StatNumber fontSize="xl" fontWeight="800"
            color="gray.800" _dark={{ color:"gray.100" }}>{value}</StatNumber>
          {sub && (
            <StatHelpText mb={0} fontSize="xs">
              {arrow && <StatArrow type={arrow} />}{sub}
            </StatHelpText>
          )}
        </Stat>
        <Flex w={10} h={10} align="center" justify="center"
          bg={color + "22"} borderRadius="lg">
          <Icon as={Ic} color={color} boxSize={5} />
        </Flex>
      </HStack>
    </Box>
  );
}

function StatusBadge({ status }) {
  const map = { OK:"green", LOW:"orange", OUT:"red" };
  return <Badge colorScheme={map[status]||"gray"}>{status}</Badge>;
}

// ── Export Menu ─────────────────────────────────────────────────────────────
function ExportMenu({ onPDF, onExcel, onImage, loading }) {
  return (
    <Menu>
      <MenuButton as={Button} colorScheme="blue" size="sm"
        leftIcon={<FiDownload />} rightIcon={<FiChevronDown />}
        borderRadius="lg" isLoading={loading}>
        Export
      </MenuButton>
      <MenuList borderRadius="xl" shadow="xl" py={2}>
        <MenuItem icon={<FiFileText />} onClick={onPDF} borderRadius="lg" mx={1}>
          Export as PDF
        </MenuItem>
        <MenuItem icon={<FiGrid />} onClick={onExcel} borderRadius="lg" mx={1} color="green.600">
          Export as Excel (.xlsx)
        </MenuItem>
        <MenuDivider />
        <MenuItem icon={<FiImage />} onClick={onImage} borderRadius="lg" mx={1}>
          Save as Image (.png)
        </MenuItem>
      </MenuList>
    </Menu>
  );
}

// ── Custom Tooltip ──────────────────────────────────────────────────────────
function LKRTooltip({ active, payload, label }) {
  const bg = useColorModeValue("white","#1E293B");
  if (!active || !payload?.length) return null;
  return (
    <Box bg={bg} p={3} borderRadius="xl" boxShadow="xl"
      borderWidth="1px" borderColor="gray.200" minW="160px">
      <Text fontSize="xs" fontWeight="700" mb={2} color="gray.500">{label}</Text>
      {payload.map((p, i) => (
        <HStack key={i} justify="space-between" spacing={4}>
          <HStack spacing={1}>
            <Box w="8px" h="8px" borderRadius="full" bg={p.color} />
            <Text fontSize="xs" color="gray.600" _dark={{ color:"gray.300" }}>{p.name}</Text>
          </HStack>
          <Text fontSize="xs" fontWeight="700">{fmtLKR(p.value)}</Text>
        </HStack>
      ))}
    </Box>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
export default function ReportsPage() {
  const [overview,  setOverview]  = useState(null);
  const [revenue,   setRevenue]   = useState(null);
  const [sales,     setSales]     = useState(null);
  const [inventory, setInventory] = useState(null);
  const [suppliers, setSuppliers] = useState(null);
  const [accuracy,  setAccuracy]  = useState(null);
  const [months,    setMonths]    = useState(12);
  const [loading,   setLoading]   = useState(true);
  const [exporting, setExporting] = useState(false);

  const reportRef = useRef(null);
  const toast     = useToast();

  const bg      = useColorModeValue("white","#1E293B");
  const panelBg = useColorModeValue("#F8FAFC","#0F172A");
  const border  = useColorModeValue("gray.100","gray.700");
  const muted   = useColorModeValue("gray.500","gray.400");
  const thBg    = useColorModeValue("#F1F5F9","#0F172A");
  const thColor = useColorModeValue("#475569","#94A3B8");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, rv, sl, inv, sup, acc] = await Promise.all([
        reportsApi.overview(),
        reportsApi.revenueTrend(months),
        reportsApi.salesTrend(months),
        reportsApi.inventoryStatus(),
        reportsApi.supplierPerformance(),
        reportsApi.predictionAccuracy(),
      ]);
      setOverview(ov.data);
      setRevenue(rv.data);
      setSales(sl.data);
      setInventory(inv.data);
      setSuppliers(sup.data);
      setAccuracy(acc.data);
    } finally { setLoading(false); }
  }, [months]);

  useEffect(() => { load(); }, [load]);

  // ══ PDF Export ══════════════════════════════════════════════════════════
  async function exportPDF() {
    setExporting(true);
    try {
      const { default: jsPDF }    = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const doc = new jsPDF({ orientation:"portrait", unit:"mm", format:"a4" });
      const W = doc.internal.pageSize.getWidth();
      let y = 15;

      doc.setFillColor(0,43,107);
      doc.rect(0,0,W,28,"F");
      doc.setTextColor(255,255,255);
      doc.setFontSize(16); doc.setFont("helvetica","bold");
      doc.text(COMPANY, 14, 12);
      doc.setFontSize(10); doc.setFont("helvetica","normal");
      doc.text("Reports & Analytics", 14, 20);
      doc.text(`Generated: ${TODAY}`, W-14, 20, { align:"right" });
      y = 36;

      // Revenue KPIs
      doc.setTextColor(30,41,59);
      doc.setFontSize(13); doc.setFont("helvetica","bold");
      doc.text("Revenue Summary", 14, y); y += 6;
      autoTable(doc, {
        startY: y,
        head: [["Metric","Value"]],
        body: [
          ["Total Revenue",  `LKR ${fmtNum(revenue?.total_revenue)}`],
          ["Total Cost",     `LKR ${fmtNum(revenue?.total_cost)}`],
          ["Net Profit",     `LKR ${fmtNum(revenue?.total_profit)}`],
          ["Avg Margin",     `${revenue?.avg_margin}%`],
          ["Total Orders",   fmtNum(revenue?.total_orders)],
          ["Best Month",     revenue?.best_month || "—"],
        ],
        theme:"grid",
        headStyles:{ fillColor:[0,43,107], textColor:255, fontStyle:"bold" },
        styles:{ fontSize:10 },
        margin:{ left:14, right:14 },
        columnStyles:{ 1:{ halign:"right", fontStyle:"bold" } },
      });
      y = doc.lastAutoTable.finalY + 10;

      // Monthly revenue table
      if (y > 200) { doc.addPage(); y = 15; }
      doc.setFontSize(13); doc.setFont("helvetica","bold");
      doc.text("Monthly Revenue Breakdown", 14, y); y += 6;
      autoTable(doc, {
        startY: y,
        head: [["Month","Revenue (LKR)","Cost (LKR)","Profit (LKR)","Margin %","Orders"]],
        body: (revenue?.chart_data || []).map(r => [
          r.month, fmtNum(r.revenue), fmtNum(r.cost), fmtNum(r.profit),
          `${r.margin}%`, r.orders,
        ]),
        theme:"striped",
        headStyles:{ fillColor:[76,175,26], textColor:255, fontStyle:"bold" },
        styles:{ fontSize:8 },
        margin:{ left:14, right:14 },
      });

      // Inventory
      doc.addPage(); y = 15;
      doc.setFontSize(13); doc.setFont("helvetica","bold"); doc.setTextColor(30,41,59);
      doc.text("Raw Material Inventory", 14, y); y += 6;
      autoTable(doc, {
        startY: y,
        head: [["Material","Unit","Stock","Reorder","Status"]],
        body: (inventory?.raw_materials||[]).map(m => [
          m.name, m.unit, fmtNum(m.current_stock), fmtNum(m.reorder_level), m.status,
        ]),
        theme:"striped",
        headStyles:{ fillColor:[212,165,58], textColor:255, fontStyle:"bold" },
        styles:{ fontSize:9 },
        margin:{ left:14, right:14 },
      });

      const pageCount = doc.internal.getNumberOfPages();
      for (let i=1; i<=pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8); doc.setTextColor(148,163,184);
        doc.text(`${COMPANY} — Confidential`, 14, 290);
        doc.text(`Page ${i} of ${pageCount}`, W-14, 290, { align:"right" });
      }
      doc.save(`SpiceParadise_Revenue_${TODAY.replace(/ /g,"_")}.pdf`);
      toast({ title:"PDF exported", status:"success", duration:2500 });
    } catch (err) {
      toast({ title:"PDF failed", description:err.message, status:"error", duration:3000 });
    } finally { setExporting(false); }
  }

  // ══ Excel Export ════════════════════════════════════════════════════════
  async function exportExcel() {
    setExporting(true);
    try {
      const XLSX         = await import("xlsx");
      const { saveAs }   = await import("file-saver");
      const wb = XLSX.utils.book_new();

      const revRows = [
        ["Paradise Spices — Revenue Report", `Generated: ${TODAY}`], [],
        ["Month","Revenue (LKR)","Cost (LKR)","Profit (LKR)","Margin %","Orders","Units"],
        ...(revenue?.chart_data||[]).map(r => [
          r.month, r.revenue, r.cost, r.profit, r.margin, r.orders, r.units,
        ]),
        [],
        ["TOTAL", revenue?.total_revenue, revenue?.total_cost, revenue?.total_profit,
          `${revenue?.avg_margin}%`, revenue?.total_orders],
      ];
      const wsRev = XLSX.utils.aoa_to_sheet(revRows);
      wsRev["!cols"] = [{wch:12},{wch:16},{wch:16},{wch:16},{wch:10},{wch:8},{wch:10}];
      XLSX.utils.book_append_sheet(wb, wsRev, "Revenue Trend");

      const catRows = [
        ["Category","Revenue (LKR)","Units"],
        ...(revenue?.by_category||[]).map(c => [c.category, c.revenue, c.units]),
      ];
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(catRows), "By Category");

      if (sales?.chart_data?.length) {
        const header = ["Month", ...(sales.products||[])];
        const rows   = sales.chart_data.map(r => header.map(k => r[k]??0));
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header,...rows]), "Sales Trend");
      }

      if (inventory?.raw_materials?.length) {
        const h = ["Material","Unit","Current Stock","Reorder Level","Status","Coverage %"];
        const r = inventory.raw_materials.map(m =>
          [m.name, m.unit, m.current_stock, m.reorder_level, m.status, m.pct]);
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([h,...r]), "Inventory");
      }

      if (suppliers?.suppliers?.length) {
        const h = ["Rank","Supplier","Reliability","Avg Price","Materials","In-Stock %"];
        const r = suppliers.suppliers.map((s,i) =>
          [i+1, s.name, s.reliability_score, s.avg_price_lkr, s.materials_supplied, s.availability_pct]);
        XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([h,...r]), "Suppliers");
      }

      const buf = XLSX.write(wb, { bookType:"xlsx", type:"array" });
      saveAs(new Blob([buf],{type:"application/octet-stream"}),
        `SpiceParadise_Report_${TODAY.replace(/ /g,"_")}.xlsx`);
      toast({ title:"Excel exported", status:"success", duration:2500 });
    } catch (err) {
      toast({ title:"Excel failed", description:err.message, status:"error", duration:3000 });
    } finally { setExporting(false); }
  }

  // ══ Image Export ════════════════════════════════════════════════════════
  async function exportImage() {
    setExporting(true);
    try {
      const html2canvas = (await import("html2canvas")).default;
      const { saveAs }  = await import("file-saver");
      const canvas = await html2canvas(reportRef.current, {
        scale:2, useCORS:true, backgroundColor:"#F8FAFC", logging:false,
      });
      canvas.toBlob(blob => {
        saveAs(blob, `SpiceParadise_Report_${TODAY.replace(/ /g,"_")}.png`);
        toast({ title:"Image saved", status:"success", duration:2500 });
        setExporting(false);
      }, "image/png");
    } catch (err) {
      toast({ title:"Image failed", description:err.message, status:"error", duration:3000 });
      setExporting(false);
    }
  }

  if (loading || !overview) {
    return (
      <Flex justify="center" align="center" minH="300px">
        <Spinner size="xl" color="blue.500" thickness="3px" />
      </Flex>
    );
  }

  const revGrowth = overview.last_month_revenue > 0
    ? ((overview.this_month_revenue - overview.last_month_revenue) / overview.last_month_revenue * 100).toFixed(1)
    : null;
  const orderGrowth = overview.last_month_orders > 0
    ? ((overview.this_month_orders - overview.last_month_orders) / overview.last_month_orders * 100).toFixed(1)
    : null;

  const pieData = (revenue?.by_category || []).map((c, i) => ({
    name: c.category, value: c.revenue, fill: COLORS[i % COLORS.length],
  }));

  return (
    <VStack align="stretch" spacing={6} ref={reportRef}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={3}>
        <Box>
          <Heading size="lg" fontWeight="700">Reports &amp; Analytics</Heading>
          <Text color={muted} fontSize="sm" mt={0.5}>
            {COMPANY} · Generated {TODAY}
          </Text>
        </Box>
        <HStack spacing={3}>
          <HStack spacing={2}>
            <Text fontSize="sm" color={muted}>Period:</Text>
            <Select size="sm" w="130px" value={months} borderRadius="lg"
              onChange={e => setMonths(Number(e.target.value))}>
              <option value={3}>3 months</option>
              <option value={6}>6 months</option>
              <option value={12}>12 months</option>
              <option value={24}>24 months</option>
            </Select>
          </HStack>
          <ExportMenu onPDF={exportPDF} onExcel={exportExcel}
            onImage={exportImage} loading={exporting} />
        </HStack>
      </Flex>

      {/* ── KPI Row ─────────────────────────────────────────────────────── */}
      <SimpleGrid columns={{ base:2, md:4 }} spacing={4}>
        <KpiCard label="This Month Revenue"
          value={fmtLKR(overview.this_month_revenue)}
          sub={revGrowth ? `${revGrowth > 0 ? "+" : ""}${revGrowth}% vs last month` : ""}
          arrow={revGrowth > 0 ? "increase" : revGrowth < 0 ? "decrease" : undefined}
          icon={FiDollarSign} color="#4CAF1A" />
        <KpiCard label="This Month Orders"
          value={fmtNum(overview.this_month_orders)}
          sub={orderGrowth ? `${orderGrowth > 0 ? "+" : ""}${orderGrowth}% vs last month` : ""}
          arrow={orderGrowth > 0 ? "increase" : orderGrowth < 0 ? "decrease" : undefined}
          icon={FiShoppingCart} color="#002B6B" />
        <KpiCard label="Low Stock Materials"
          value={overview.low_stock_materials}
          sub={`of ${overview.total_materials} total`}
          icon={FiAlertTriangle}
          color={overview.low_stock_materials > 0 ? "#E53E3E" : "#4CAF1A"} />
        <KpiCard label="Pending Orders"
          value={fmtNum(overview.pending_orders)}
          icon={FiTruck} color="#D4A53A" />
      </SimpleGrid>

      {/* ── Tabs ─────────────────────────────────────────────────────────── */}
      <Tabs colorScheme="blue" variant="enclosed">
        <TabList>
          <Tab fontSize="sm" fontWeight="600">Revenue Trend</Tab>
          <Tab fontSize="sm">Sales Volume</Tab>
          <Tab fontSize="sm">Inventory</Tab>
          <Tab fontSize="sm">Suppliers</Tab>
          <Tab fontSize="sm">Predictions</Tab>
        </TabList>

        <TabPanels>

          {/* ══ REVENUE TREND TAB ════════════════════════════════════════ */}
          <TabPanel px={0}>
            <VStack spacing={5} align="stretch">

              {/* Revenue KPI cards */}
              <SimpleGrid columns={{ base:2, md:4 }} spacing={4}>
                <Box bg={bg} borderRadius="xl" p={4} borderWidth="1px"
                  borderColor={border} boxShadow="sm" textAlign="center">
                  <Text fontSize="xs" color={muted} fontWeight="600" textTransform="uppercase">
                    Total Revenue
                  </Text>
                  <Text fontSize="2xl" fontWeight="800" color="green.500" mt={1}>
                    {fmtLKR(revenue?.total_revenue)}
                  </Text>
                  <Text fontSize="xs" color={muted} mt={0.5}>
                    {months}-month period
                  </Text>
                </Box>
                <Box bg={bg} borderRadius="xl" p={4} borderWidth="1px"
                  borderColor={border} boxShadow="sm" textAlign="center">
                  <Text fontSize="xs" color={muted} fontWeight="600" textTransform="uppercase">
                    Net Profit
                  </Text>
                  <Text fontSize="2xl" fontWeight="800"
                    color={revenue?.total_profit >= 0 ? "blue.500" : "red.500"} mt={1}>
                    {fmtLKR(revenue?.total_profit)}
                  </Text>
                  <Text fontSize="xs" color={muted} mt={0.5}>
                    after cost of goods
                  </Text>
                </Box>
                <Box bg={bg} borderRadius="xl" p={4} borderWidth="1px"
                  borderColor={border} boxShadow="sm" textAlign="center">
                  <Text fontSize="xs" color={muted} fontWeight="600" textTransform="uppercase">
                    Avg Profit Margin
                  </Text>
                  <Text fontSize="2xl" fontWeight="800"
                    color={revenue?.avg_margin >= 30 ? "green.500" : revenue?.avg_margin >= 15 ? "orange.500" : "red.500"}
                    mt={1}>
                    {revenue?.avg_margin}%
                  </Text>
                  <Progress
                    value={Math.min(revenue?.avg_margin || 0, 100)}
                    size="xs" colorScheme="green" borderRadius="full" mt={2}
                  />
                </Box>
                <Box bg={bg} borderRadius="xl" p={4} borderWidth="1px"
                  borderColor={border} boxShadow="sm" textAlign="center">
                  <Text fontSize="xs" color={muted} fontWeight="600" textTransform="uppercase">
                    Best Month
                  </Text>
                  <Text fontSize="lg" fontWeight="800" color="purple.500" mt={1}>
                    {revenue?.best_month || "—"}
                  </Text>
                  <Text fontSize="xs" color={muted} mt={0.5}>
                    {fmtLKR(revenue?.best_month_rev)}
                  </Text>
                </Box>
              </SimpleGrid>

              {/* Revenue vs Cost area chart */}
              <Box bg={bg} borderRadius="xl" p={5} boxShadow="sm"
                borderWidth="1px" borderColor={border}>
                <HStack justify="space-between" mb={4}>
                  <Box>
                    <Heading size="sm" color="gray.700" _dark={{ color:"gray.200" }}>
                      Revenue vs Cost vs Profit
                    </Heading>
                    <Text fontSize="xs" color={muted} mt={0.5}>
                      Monthly breakdown — quantity × product price
                    </Text>
                  </Box>
                  <HStack spacing={4}>
                    {[["Revenue","#4CAF1A"],["Cost","#E53E3E"],["Profit","#002B6B"]].map(([l,c]) => (
                      <HStack key={l} spacing={1}>
                        <Box w="10px" h="10px" borderRadius="sm" bg={c} />
                        <Text fontSize="xs" color={muted}>{l}</Text>
                      </HStack>
                    ))}
                  </HStack>
                </HStack>
                {revenue?.chart_data?.some(r => r.revenue > 0) ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={revenue.chart_data}
                      margin={{ top:5, right:10, bottom:5, left:10 }}>
                      <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4CAF1A" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#4CAF1A" stopOpacity={0.02}/>
                        </linearGradient>
                        <linearGradient id="costGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#E53E3E" stopOpacity={0.25}/>
                          <stop offset="95%" stopColor="#E53E3E" stopOpacity={0.02}/>
                        </linearGradient>
                        <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#002B6B" stopOpacity={0.25}/>
                          <stop offset="95%" stopColor="#002B6B" stopOpacity={0.02}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize:10 }} />
                      <YAxis tickFormatter={v => fmtLKR(v)} tick={{ fontSize:10 }} width={80} />
                      <RTooltip content={<LKRTooltip />} />
                      <Area type="monotone" dataKey="revenue" name="Revenue"
                        stroke="#4CAF1A" fill="url(#revGrad)" strokeWidth={2} dot={false} />
                      <Area type="monotone" dataKey="cost" name="Cost"
                        stroke="#E53E3E" fill="url(#costGrad)" strokeWidth={2} dot={false} />
                      <Area type="monotone" dataKey="profit" name="Profit"
                        stroke="#002B6B" fill="url(#profitGrad)" strokeWidth={2} dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <Flex h="200px" align="center" justify="center" direction="column" gap={2}>
                    <Icon as={FiBarChart2} boxSize={10} color="gray.300" />
                    <Text color={muted} fontSize="sm">No fulfilled orders in this period.</Text>
                    <Text color={muted} fontSize="xs">Fulfill some orders to see revenue data.</Text>
                  </Flex>
                )}
              </Box>

              {/* Profit Margin trend */}
              <Box bg={bg} borderRadius="xl" p={5} boxShadow="sm"
                borderWidth="1px" borderColor={border}>
                <Heading size="sm" mb={4} color="gray.700" _dark={{ color:"gray.200" }}>
                  Profit Margin % — Monthly
                </Heading>
                {revenue?.chart_data?.some(r => r.margin > 0) ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={revenue.chart_data}
                      margin={{ top:5, right:10, bottom:5, left:10 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize:10 }} />
                      <YAxis tickFormatter={v => `${v}%`} tick={{ fontSize:10 }} domain={[0,"auto"]} />
                      <RTooltip formatter={v => [`${v}%`, "Margin"]}
                        contentStyle={{ borderRadius:12 }} />
                      <ReferenceLine y={30} stroke="#4CAF1A" strokeDasharray="4 4"
                        label={{ value:"30% target", position:"right", fontSize:10, fill:"#4CAF1A" }} />
                      <Line type="monotone" dataKey="margin" name="Margin %"
                        stroke="#805AD5" strokeWidth={2.5} dot={{ r:3 }}
                        activeDot={{ r:5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <Text color={muted} textAlign="center" py={8} fontSize="sm">No margin data yet.</Text>
                )}
              </Box>

              {/* Revenue by category + product */}
              <SimpleGrid columns={{ base:1, lg:2 }} spacing={4}>

                {/* By Category */}
                <Box bg={bg} borderRadius="xl" p={5} boxShadow="sm"
                  borderWidth="1px" borderColor={border}>
                  <Heading size="sm" mb={4} color="gray.700" _dark={{ color:"gray.200" }}>
                    Revenue by Category
                  </Heading>
                  {pieData.length > 0 && pieData.some(p => p.value > 0) ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie data={pieData} dataKey="value" nameKey="name"
                          cx="50%" cy="50%" outerRadius={80}
                          label={({ name, percent }) =>
                            `${name} ${(percent*100).toFixed(0)}%`}>
                          {pieData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                        </Pie>
                        <RTooltip formatter={v => [fmtLKR(v)]} contentStyle={{ borderRadius:10 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <Text color={muted} textAlign="center" py={10} fontSize="sm">No category data.</Text>
                  )}
                </Box>

                {/* Top Products by Revenue */}
                <Box bg={bg} borderRadius="xl" p={5} boxShadow="sm"
                  borderWidth="1px" borderColor={border}>
                  <Heading size="sm" mb={4} color="gray.700" _dark={{ color:"gray.200" }}>
                    Top Products by Revenue
                  </Heading>
                  {(revenue?.by_product || []).some(p => p.revenue > 0) ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={revenue.by_product} layout="vertical"
                        margin={{ top:0, right:10, bottom:0, left:10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" tickFormatter={v => fmtLKR(v)} tick={{ fontSize:9 }} />
                        <YAxis type="category" dataKey="name" width={140} tick={{ fontSize:10 }} />
                        <RTooltip formatter={v => [fmtLKR(v),"Revenue"]}
                          contentStyle={{ borderRadius:10 }} />
                        <Bar dataKey="revenue" fill="#4CAF1A" radius={[0,6,6,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <Text color={muted} textAlign="center" py={10} fontSize="sm">No product data.</Text>
                  )}
                </Box>
              </SimpleGrid>

              {/* Monthly table */}
              <Box bg={bg} borderRadius="xl" boxShadow="sm" overflow="hidden"
                borderWidth="1px" borderColor={border}>
                <Box p={4} borderBottomWidth="1px" borderColor={border}>
                  <Heading size="sm" color="gray.700" _dark={{ color:"gray.200" }}>
                    Monthly Revenue Breakdown
                  </Heading>
                </Box>
                <TableContainer maxH="340px" overflowY="auto">
                  <Table size="sm" variant="simple">
                    <Thead bg={thBg} position="sticky" top={0}>
                      <Tr>
                        <Th color={thColor}>Month</Th>
                        <Th color={thColor} isNumeric>Revenue</Th>
                        <Th color={thColor} isNumeric>Cost</Th>
                        <Th color={thColor} isNumeric>Profit</Th>
                        <Th color={thColor} isNumeric>Margin</Th>
                        <Th color={thColor} isNumeric>Orders</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(revenue?.chart_data || []).slice().reverse().map(r => (
                        <Tr key={r.month} _hover={{ bg: panelBg }}>
                          <Td fontWeight="600" fontSize="sm">{r.month}</Td>
                          <Td isNumeric fontSize="sm" color="green.600" fontWeight="600">
                            {fmtLKR(r.revenue)}
                          </Td>
                          <Td isNumeric fontSize="sm" color="red.500">
                            {fmtLKR(r.cost)}
                          </Td>
                          <Td isNumeric fontSize="sm"
                            color={r.profit >= 0 ? "blue.600" : "red.600"} fontWeight="700">
                            {fmtLKR(r.profit)}
                          </Td>
                          <Td isNumeric>
                            <Badge fontSize="xs" variant="subtle"
                              colorScheme={r.margin >= 30 ? "green" : r.margin >= 15 ? "yellow" : "red"}>
                              {r.margin}%
                            </Badge>
                          </Td>
                          <Td isNumeric fontSize="sm" color={muted}>{r.orders}</Td>
                        </Tr>
                      ))}
                      {/* Totals row */}
                      {revenue?.total_revenue > 0 && (
                        <Tr bg={thBg} fontWeight="800">
                          <Td fontSize="sm">TOTAL</Td>
                          <Td isNumeric fontSize="sm" color="green.600">
                            {fmtLKR(revenue.total_revenue)}
                          </Td>
                          <Td isNumeric fontSize="sm" color="red.500">
                            {fmtLKR(revenue.total_cost)}
                          </Td>
                          <Td isNumeric fontSize="sm" color="blue.600">
                            {fmtLKR(revenue.total_profit)}
                          </Td>
                          <Td isNumeric>
                            <Badge colorScheme={revenue.avg_margin>=30?"green":"orange"} variant="solid">
                              {revenue.avg_margin}%
                            </Badge>
                          </Td>
                          <Td isNumeric fontSize="sm">{revenue.total_orders}</Td>
                        </Tr>
                      )}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>
            </VStack>
          </TabPanel>

          {/* ══ SALES VOLUME TAB ═════════════════════════════════════════ */}
          <TabPanel px={0}>
            <Box bg={bg} borderRadius="xl" p={5} boxShadow="sm"
              borderWidth="1px" borderColor={border}>
              <Heading size="sm" mb={4} color="gray.700" _dark={{ color:"gray.200" }}>
                Monthly Sales Volume (units)
              </Heading>
              {sales?.chart_data?.length > 0 ? (
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={sales.chart_data}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize:11 }} />
                    <YAxis tick={{ fontSize:11 }} />
                    <RTooltip contentStyle={{ borderRadius:12 }} />
                    <Legend />
                    {(sales.products||[]).slice(0,6).map((p, i) => (
                      <Line key={p} type="monotone" dataKey={p}
                        stroke={COLORS[i%COLORS.length]} strokeWidth={2} dot={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <Text color={muted} textAlign="center" py={10}>No sales data.</Text>
              )}
            </Box>

            {/* Top products bar */}
            {sales?.top_products?.length > 0 && (
              <Box bg={bg} borderRadius="xl" p={5} boxShadow="sm"
                borderWidth="1px" borderColor={border} mt={4}>
                <Heading size="sm" mb={4} color="gray.700" _dark={{ color:"gray.200" }}>
                  Top 5 Products by Volume
                </Heading>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={sales.top_products} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" tick={{ fontSize:11 }} />
                    <YAxis type="category" dataKey="name" width={150} tick={{ fontSize:11 }} />
                    <RTooltip formatter={v => [`${fmtNum(v)} units`]}
                      contentStyle={{ borderRadius:10 }} />
                    <Bar dataKey="qty" fill="#4CAF1A" radius={[0,6,6,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            )}
          </TabPanel>

          {/* ══ INVENTORY TAB ════════════════════════════════════════════ */}
          <TabPanel px={0}>
            <Box bg={bg} borderRadius="xl" boxShadow="sm" overflow="hidden"
              borderWidth="1px" borderColor={border}>
              <Box p={4} borderBottomWidth="1px" borderColor={border}>
                <Heading size="sm" color="gray.700" _dark={{ color:"gray.200" }}>
                  Raw Material Stock Levels
                </Heading>
                <HStack mt={2} spacing={4} flexWrap="wrap">
                  {["OK","LOW","OUT"].map(s => (
                    <HStack key={s} spacing={1}>
                      <StatusBadge status={s} />
                      <Text fontSize="xs" color={muted}>
                        {(inventory?.raw_materials||[]).filter(m=>m.status===s).length}
                      </Text>
                    </HStack>
                  ))}
                </HStack>
              </Box>
              <TableContainer maxH="440px" overflowY="auto">
                <Table size="sm" variant="simple">
                  <Thead bg={thBg} position="sticky" top={0}>
                    <Tr>
                      <Th color={thColor}>Material</Th>
                      <Th color={thColor} isNumeric>Stock</Th>
                      <Th color={thColor} isNumeric>Reorder</Th>
                      <Th color={thColor}>Unit</Th>
                      <Th color={thColor}>Status</Th>
                      <Th color={thColor}>Coverage</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {(inventory?.raw_materials||[]).map(m => (
                      <Tr key={m.name} _hover={{ bg:panelBg }}>
                        <Td fontWeight="600" fontSize="sm">{m.name}</Td>
                        <Td isNumeric fontSize="sm">{fmtNum(m.current_stock)}</Td>
                        <Td isNumeric fontSize="sm">{fmtNum(m.reorder_level)}</Td>
                        <Td color={muted} fontSize="sm">{m.unit}</Td>
                        <Td><StatusBadge status={m.status} /></Td>
                        <Td w="140px">
                          <HStack spacing={2}>
                            <Progress value={Math.min(m.pct,100)} size="xs" flex={1}
                              colorScheme={m.status==="OK"?"green":m.status==="LOW"?"orange":"red"}
                              borderRadius="full" />
                            <Text fontSize="xs" color={muted} w="36px">
                              {Math.min(m.pct,100).toFixed(0)}%
                            </Text>
                          </HStack>
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            </Box>
          </TabPanel>

          {/* ══ SUPPLIERS TAB ════════════════════════════════════════════ */}
          <TabPanel px={0}>
            <VStack spacing={4} align="stretch">
              <Box bg={bg} borderRadius="xl" boxShadow="sm" overflow="hidden"
                borderWidth="1px" borderColor={border}>
                <Box p={4} borderBottomWidth="1px" borderColor={border}>
                  <Heading size="sm" color="gray.700" _dark={{ color:"gray.200" }}>
                    Supplier Ranking
                  </Heading>
                </Box>
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg={thBg}>
                      <Tr>
                        <Th color={thColor}>#</Th>
                        <Th color={thColor}>Supplier</Th>
                        <Th color={thColor} isNumeric>Reliability</Th>
                        <Th color={thColor} isNumeric>Avg Price (LKR)</Th>
                        <Th color={thColor} isNumeric>Materials</Th>
                        <Th color={thColor} isNumeric>In-Stock %</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(suppliers?.suppliers||[]).map((s, i) => (
                        <Tr key={s.id} _hover={{ bg:panelBg }}>
                          <Td>
                            <Badge colorScheme={i===0?"yellow":i===1?"gray":i===2?"orange":"gray"}
                              variant="outline" fontSize="xs">#{i+1}</Badge>
                          </Td>
                          <Td fontWeight="600" fontSize="sm">{s.name}</Td>
                          <Td isNumeric>
                            <Badge colorScheme={s.reliability_score>=8.5?"green":s.reliability_score>=7.5?"yellow":"red"}>
                              {s.reliability_score}/10
                            </Badge>
                          </Td>
                          <Td isNumeric fontSize="sm">{fmtNum(s.avg_price_lkr)}</Td>
                          <Td isNumeric fontSize="sm">{s.materials_supplied}</Td>
                          <Td isNumeric>
                            <HStack justify="flex-end" spacing={2}>
                              <Text fontSize="sm">{s.availability_pct}%</Text>
                              <Progress value={s.availability_pct} w="50px" size="xs"
                                colorScheme="green" borderRadius="full" />
                            </HStack>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>

              <Box bg={bg} borderRadius="xl" boxShadow="sm" overflow="hidden"
                borderWidth="1px" borderColor={border}>
                <Box p={4} borderBottomWidth="1px" borderColor={border}>
                  <Heading size="sm" color="gray.700" _dark={{ color:"gray.200" }}>
                    Best Price per Material
                  </Heading>
                </Box>
                <TableContainer maxH="300px" overflowY="auto">
                  <Table size="sm" variant="simple">
                    <Thead bg={thBg} position="sticky" top={0}>
                      <Tr>
                        <Th color={thColor}>Material</Th>
                        <Th color={thColor}>Best Supplier</Th>
                        <Th color={thColor} isNumeric>Price (LKR)</Th>
                        <Th color={thColor}>Unit</Th>
                        <Th color={thColor}>Availability</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {(suppliers?.best_prices||[]).map(bp => (
                        <Tr key={bp.material} _hover={{ bg:panelBg }}>
                          <Td fontWeight="600" fontSize="sm">{bp.material}</Td>
                          <Td fontSize="sm">{bp.supplier}</Td>
                          <Td isNumeric fontWeight="700" fontSize="sm">{fmtNum(bp.price)}</Td>
                          <Td color={muted} fontSize="sm">{bp.unit}</Td>
                          <Td>
                            <Badge fontSize="xs" variant="subtle"
                              colorScheme={bp.availability==="IN_STOCK"?"green":bp.availability==="LIMITED"?"yellow":"red"}>
                              {bp.availability.replace("_"," ")}
                            </Badge>
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>
            </VStack>
          </TabPanel>

          {/* ══ PREDICTIONS TAB ══════════════════════════════════════════ */}
          <TabPanel px={0}>
            <Box bg={bg} borderRadius="xl" p={5} boxShadow="sm"
              borderWidth="1px" borderColor={border}>
              <HStack justify="space-between" mb={4} wrap="wrap" gap={2}>
                <Heading size="sm" color="gray.700" _dark={{ color:"gray.200" }}>
                  Predicted vs Actual Demand
                </Heading>
                {accuracy?.overall_mape != null && (
                  <Badge
                    colorScheme={accuracy.overall_mape<20?"green":accuracy.overall_mape<35?"yellow":"red"}
                    fontSize="sm" px={3} py={1} borderRadius="lg">
                    Overall MAPE: {accuracy.overall_mape}%
                  </Badge>
                )}
              </HStack>
              {accuracy?.rows?.length > 0 ? (
                <TableContainer>
                  <Table size="sm" variant="simple">
                    <Thead bg={thBg}>
                      <Tr>
                        <Th color={thColor}>Product</Th>
                        <Th color={thColor}>Period</Th>
                        <Th color={thColor} isNumeric>Predicted</Th>
                        <Th color={thColor} isNumeric>Actual</Th>
                        <Th color={thColor} isNumeric>MAPE %</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {accuracy.rows.map((r, i) => (
                        <Tr key={i} _hover={{ bg:panelBg }}>
                          <Td fontWeight="600" fontSize="sm">{r.product}</Td>
                          <Td color={muted} fontSize="sm">{r.label}</Td>
                          <Td isNumeric fontSize="sm">{fmtNum(r.predicted)}</Td>
                          <Td isNumeric fontSize="sm">{fmtNum(r.actual)}</Td>
                          <Td isNumeric>
                            {r.mape != null ? (
                              <Badge fontSize="xs" variant="subtle"
                                colorScheme={r.mape<20?"green":r.mape<35?"yellow":"red"}>
                                {r.mape}%
                              </Badge>
                            ) : "—"}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              ) : (
                <Text color={muted} textAlign="center" py={8} fontSize="sm">
                  No prediction vs actual data yet.
                </Text>
              )}
            </Box>
          </TabPanel>

        </TabPanels>
      </Tabs>
    </VStack>
  );
}
