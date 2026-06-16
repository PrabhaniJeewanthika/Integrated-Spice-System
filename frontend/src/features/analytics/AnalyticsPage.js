import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Box, Flex, VStack, HStack, Text, Heading, Button, Select, Badge, Icon,
  Spinner, Center, SimpleGrid, Progress, Divider,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  Stat, StatLabel, StatNumber, StatHelpText, StatArrow,
  Tooltip, useToast, useColorModeValue,
} from "@chakra-ui/react";
import {
  FiTrendingUp, FiTrendingDown, FiDollarSign, FiShoppingCart, FiPackage,
  FiActivity, FiTruck, FiTarget, FiBarChart2, FiRefreshCw,
  FiAlertTriangle, FiCheckCircle, FiPieChart, FiGrid, FiZap,
} from "react-icons/fi";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar,
  LineChart, Line, ComposedChart, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, Legend,
} from "recharts";
import { reportsApi } from "../../api/reports";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";

// ── Constants ─────────────────────────────────────────────────────────────────
const PIE_COLORS  = ["#2E7D32","#1E293B","#F4A300","#E53E3E","#805AD5","#DD6B20","#319795","#2B6CB0","#C05621","#2F855A"];
const STAGE_MAP   = { MIXING:"#3F51B5", PACKAGING:"#2E7D32", QUALITY_CHECK:"#F4A300", COMPLETED:"#38A169", CANCELLED:"#E53E3E" };
const ORD_COL     = { FULFILLED:"#38A169", PENDING:"#F4A300", CONFIRMED:"#3F51B5", PROCESSING:"#805AD5", CANCELLED:"#E53E3E" };
const COMPANY     = "Paradise Spices & Herbs (Pvt) Ltd";

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtLKR = n => {
  const v = Number(n || 0);
  if (v >= 1_000_000) return `LKR ${(v/1_000_000).toFixed(2)}M`;
  if (v >= 1_000)     return `LKR ${(v/1_000).toFixed(1)}K`;
  return `LKR ${v.toLocaleString()}`;
};
const fmtN   = n => Number(n || 0).toLocaleString();
const fmtPct = n => `${Number(n || 0).toFixed(1)}%`;
const tickFmt = v => v >= 1_000_000 ? `${(v/1_000_000).toFixed(1)}M` : v >= 1_000 ? `${(v/1_000).toFixed(0)}K` : v;

function salesHeatColor(value, max) {
  if (value <= 0) return "#F1F5F9";
  const t = Math.min(value / max, 1);
  return `rgb(${Math.round(241 - 241*t)},${Math.round(245 - 202*t)},${Math.round(249 - 142*t)})`;
}
function salesHeatColorDark(value, max) {
  if (value <= 0) return "#1E293B";
  const t = Math.min(value / max, 1);
  return `rgb(${Math.round(30 + 46*t)},${Math.round(41 + 166*t)},${Math.round(59 - 33*t)})`;
}

// ── Shared sub-components ─────────────────────────────────────────────────────
function ChartCard({ title, subtitle, children, controls, cardBg, borderColor, minH = "280px" }) {
  return (
    <SectionCard title={title} subtitle={subtitle} action={controls && <HStack spacing={2}>{controls}</HStack>}>
      <Box minH={minH}>{children}</Box>
    </SectionCard>
  );
}

function KpiMetricCard({ label, value, change, changePct, icon: Ic, color, sub, cardBg, borderColor }) {
  const up = changePct >= 0;
  return (
    <Box bg={cardBg} borderRadius="14px" p={4} boxShadow="sm"
      borderLeftWidth={4} borderLeftColor={color} borderWidth="1px" borderColor={borderColor}>
      <HStack justify="space-between" align="flex-start">
        <Stat>
          <StatLabel color="gray.500" fontSize="xs" fontWeight="700">{label}</StatLabel>
          <StatNumber fontSize="xl" fontWeight="800">{value}</StatNumber>
          {changePct !== undefined && (
            <StatHelpText mb={0} fontSize="xs">
              <StatArrow type={up ? "increase" : "decrease"} />
              {Math.abs(changePct)}% vs last month
            </StatHelpText>
          )}
          {sub && <Text fontSize="11px" color="gray.500" mt={0.5}>{sub}</Text>}
        </Stat>
        <Flex w={10} h={10} align="center" justify="center" bg={color + "22"} borderRadius="lg" flexShrink={0}>
          <Icon as={Ic} color={color} boxSize={5} />
        </Flex>
      </HStack>
    </Box>
  );
}

function GaugeBar({ label, value, max = 100, color, note }) {
  return (
    <Box>
      <Flex justify="space-between" mb={1}>
        <Text fontSize="12px" fontWeight="600">{label}</Text>
        <Text fontSize="12px" fontWeight="800" color={color}>{fmtPct(value)}</Text>
      </Flex>
      <Progress value={Math.min(value, 100)} colorScheme={
        color === "#38A169" ? "green" : color === "#E53E3E" ? "red" :
        color === "#F4A300" ? "yellow" : "blue"
      } borderRadius="full" size="sm" />
      {note && <Text fontSize="10px" color="gray.500" mt={0.5}>{note}</Text>}
    </Box>
  );
}

// ── Heatmap components ────────────────────────────────────────────────────────
function SalesHeatmap({ months, products, matrix, revMatrix, maxVal, dark }) {
  const CELL_W = 54, CELL_H = 34, LABEL_W = 130;
  const subColor  = dark ? "#94A3B8" : "#64748B";
  const textColor = dark ? "white"    : "#1E293B";
  const colorFn   = dark ? salesHeatColorDark : salesHeatColor;

  if (!products.length) return <Center py={10} color="gray.400"><Text fontSize="sm">No sales data in this period</Text></Center>;

  return (
    <Box overflowX="auto" overflowY="auto" maxH="420px">
      <Box display="inline-block" minW={`${LABEL_W + months.length * (CELL_W + 2) + 20}px`}>
        <Flex mb={1}>
          <Box w={`${LABEL_W}px`} flexShrink={0} />
          {months.map(m => (
            <Box key={m} w={`${CELL_W}px`} flexShrink={0} mx="1px" textAlign="center" fontSize="9px" color={subColor} noOfLines={1}>
              {m}
            </Box>
          ))}
        </Flex>
        {products.map((p, ri) => (
          <Flex key={p} align="center" mb="1px">
            <Box w={`${LABEL_W}px`} flexShrink={0} fontSize="10px" color={textColor} pr={2} noOfLines={1} title={p}>{p}</Box>
            {months.map((m, ci) => {
              const qty = matrix[ri]?.[ci] || 0;
              const rev = revMatrix[ri]?.[ci] || 0;
              const bg  = colorFn(qty, maxVal);
              const light = qty / maxVal < 0.45;
              return (
                <Tooltip key={m} label={`${p} · ${m}\n${fmtN(qty)} units · ${fmtLKR(rev)}`} hasArrow placement="top" fontSize="xs">
                  <Box w={`${CELL_W}px`} h={`${CELL_H}px`} flexShrink={0} mx="1px"
                    bg={bg} borderRadius="4px" cursor="default"
                    display="flex" alignItems="center" justifyContent="center">
                    {qty > 0 && (
                      <Text fontSize="9px" fontWeight="700"
                        color={light ? subColor : "white"}>
                        {qty >= 1000 ? `${(qty/1000).toFixed(1)}K` : qty}
                      </Text>
                    )}
                  </Box>
                </Tooltip>
              );
            })}
          </Flex>
        ))}
        <Flex align="center" mt={3} gap={1} justify="flex-end">
          <Text fontSize="9px" color={subColor} mr={1}>Low</Text>
          {[0, 0.25, 0.5, 0.75, 1].map(t => (
            <Box key={t} w="20px" h="10px" borderRadius="2px" bg={colorFn(t * maxVal, maxVal)} />
          ))}
          <Text fontSize="9px" color={subColor} ml={1}>High</Text>
        </Flex>
      </Box>
    </Box>
  );
}

function AvailabilityHeatmap({ suppliers, materials, matrix, dark }) {
  const CELL_W = 52, CELL_H = 30, LABEL_W = 140;
  const subColor  = dark ? "#94A3B8" : "#64748B";
  const textColor = dark ? "white"   : "#1E293B";

  const cellBg  = v => v === 1 ? (dark ? "#1C4532" : "#C6F6D5") : v === 0 ? (dark ? "#742A2A" : "#FED7D7") : (dark ? "#2D3748" : "#F8FAFC");
  const cellTxt = v => v === 1 ? (dark ? "#68D391" : "#276749") : v === 0 ? (dark ? "#FC8181" : "#C53030") : subColor;
  const cellLbl = v => v === 1 ? "✓" : v === 0 ? "✗" : "—";

  if (!suppliers.length) return <Center py={10} color="gray.400"><Text fontSize="sm">No supplier material data available</Text></Center>;

  return (
    <Box overflowX="auto" overflowY="auto" maxH="420px">
      <Box display="inline-block" minW={`${LABEL_W + materials.length * (CELL_W + 2) + 20}px`}>
        <Flex mb={1}>
          <Box w={`${LABEL_W}px`} flexShrink={0} />
          {materials.map(m => (
            <Box key={m} w={`${CELL_W}px`} flexShrink={0} mx="1px" textAlign="center" fontSize="9px" color={subColor}
              noOfLines={1} title={m}>{m.length > 8 ? m.slice(0,8)+"…" : m}</Box>
          ))}
        </Flex>
        {suppliers.map((s, ri) => (
          <Flex key={s} align="center" mb="1px">
            <Box w={`${LABEL_W}px`} flexShrink={0} fontSize="10px" color={textColor} pr={2} noOfLines={1} title={s}>{s}</Box>
            {materials.map((m, ci) => {
              const val = matrix[ri]?.[ci] ?? -1;
              return (
                <Tooltip key={m} label={`${s} → ${m}: ${val === 1 ? "In Stock" : val === 0 ? "Out of Stock" : "Not Listed"}`}
                  hasArrow placement="top" fontSize="xs">
                  <Box w={`${CELL_W}px`} h={`${CELL_H}px`} flexShrink={0} mx="1px"
                    bg={cellBg(val)} borderRadius="4px" cursor="default"
                    display="flex" alignItems="center" justifyContent="center">
                    <Text fontSize="12px" fontWeight="700" color={cellTxt(val)}>{cellLbl(val)}</Text>
                  </Box>
                </Tooltip>
              );
            })}
          </Flex>
        ))}
        <HStack mt={3} spacing={4} justify="flex-end" fontSize="10px" color={subColor}>
          <HStack spacing={1}><Box w="10px" h="10px" borderRadius="2px" bg={dark ? "#1C4532" : "#C6F6D5"} /><Text>In Stock</Text></HStack>
          <HStack spacing={1}><Box w="10px" h="10px" borderRadius="2px" bg={dark ? "#742A2A" : "#FED7D7"} /><Text>Out of Stock</Text></HStack>
          <HStack spacing={1}><Box w="10px" h="10px" borderRadius="2px" bg={dark ? "#2D3748" : "#F8FAFC"} border="1px solid" borderColor={subColor} /><Text>Not Listed</Text></HStack>
        </HStack>
      </Box>
    </Box>
  );
}

// ── Business Intelligence sections ───────────────────────────────────────────

function KPIDashboard({ theme }) {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.analyticsKpi(); setData(r.data); }
    catch { toast({ title: "Failed to load KPIs", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  if (loading && !data) return <Center py={16}><Spinner size="lg" /></Center>;

  const d = data || {};
  return (
    <VStack spacing={5} align="stretch">
      {/* Revenue & Orders */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <KpiMetricCard label="Revenue This Month" value={fmtLKR(d.revenue?.this_month)} changePct={d.revenue?.change_pct}
          icon={FiDollarSign} color="#38A169" {...theme} />
        <KpiMetricCard label="Orders This Month"  value={fmtN(d.orders?.this_month)} changePct={d.orders?.change_pct}
          icon={FiShoppingCart} color="#3F51B5" {...theme} />
        <KpiMetricCard label="YTD Revenue"    value={fmtLKR(d.revenue?.ytd)}        sub={`Profit: ${fmtLKR(d.revenue?.ytd_profit)}`}
          icon={FiTrendingUp} color="#805AD5" {...theme} />
        <KpiMetricCard label="YTD Orders"     value={fmtN(d.revenue?.ytd_orders)}   sub={`Fulfilled: ${fmtPct(d.orders?.fulfilled_pct)}`}
          icon={FiTarget} color="#F4A300" {...theme} />
      </SimpleGrid>

      {/* Inventory & Production */}
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <KpiMetricCard label="Materials OK"     value={fmtN(d.inventory?.ok_stock)}   sub={`Low: ${d.inventory?.low_stock} · Out: ${d.inventory?.out_stock}`}
          icon={FiCheckCircle} color="#38A169" {...theme} />
        <KpiMetricCard label="Total Products"   value={fmtN(d.inventory?.total_products)} sub={`${d.inventory?.total_materials} raw materials`}
          icon={FiPackage} color="#DD6B20" {...theme} />
        <KpiMetricCard label="Active Batches"   value={fmtN(d.production?.active)}        sub={`${d.production?.completed} completed total`}
          icon={FiActivity} color="#3F51B5" {...theme} />
        <KpiMetricCard label="Active Suppliers" value={fmtN(d.suppliers?.active)}          sub={`Avg reliability: ${d.suppliers?.avg_reliability}/10`}
          icon={FiTruck} color="#319795" {...theme} />
      </SimpleGrid>

      {/* Rate gauges */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={5}>
        <SectionCard title="Order Fulfillment Rate">
          <VStack spacing={3} align="stretch">
            <GaugeBar label="Fulfilled" value={d.orders?.fulfilled_pct || 0} color="#38A169"
              note={`${d.orders?.fulfilled} of ${d.orders?.total} orders fulfilled`} />
            <GaugeBar label="Pending"   value={d.orders?.total > 0 ? d.orders?.pending / d.orders?.total * 100 : 0} color="#F4A300"
              note={`${d.orders?.pending} orders pending`} />
            <GaugeBar label="Cancelled" value={d.orders?.total > 0 ? d.orders?.cancelled / d.orders?.total * 100 : 0} color="#E53E3E"
              note={`${d.orders?.cancelled} orders cancelled`} />
          </VStack>
        </SectionCard>

        <SectionCard title="Production Completion Rate">
          <VStack spacing={3} align="stretch">
            <GaugeBar label="Completed" value={d.production?.completion_rate || 0} color="#38A169"
              note={`${d.production?.completed} of ${d.production?.total_batches} batches`} />
            <GaugeBar label="In Progress" value={d.production?.total_batches > 0 ? d.production?.active / d.production?.total_batches * 100 : 0} color="#3F51B5"
              note={`${d.production?.active} active batches`} />
            <GaugeBar label="Cancelled" value={d.production?.total_batches > 0 ? d.production?.cancelled / d.production?.total_batches * 100 : 0} color="#E53E3E"
              note={`${d.production?.cancelled} cancelled`} />
          </VStack>
        </SectionCard>

        <SectionCard title="Supplier & Prediction Health">
          <VStack spacing={3} align="stretch">
            <GaugeBar label="Avg Supplier Reliability" value={(d.suppliers?.avg_reliability || 0) * 10} color="#319795"
              note={`Score: ${d.suppliers?.avg_reliability || 0}/10`} />
            <GaugeBar label="Prediction Accuracy" value={d.predictions?.avg_accuracy || 0} color="#805AD5"
              note={d.predictions?.total ? `Based on ${d.predictions.total} predictions` : "No actuals yet"} />
            <GaugeBar label="Stock Health"
              value={d.inventory?.total_materials > 0 ? d.inventory?.ok_stock / d.inventory?.total_materials * 100 : 0}
              color="#38A169" note={`${d.inventory?.ok_stock} of ${d.inventory?.total_materials} materials OK`} />
          </VStack>
        </SectionCard>
      </SimpleGrid>
    </VStack>
  );
}

function TrendAnalysis({ theme }) {
  const [months, setMonths]   = useState(12);
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const axisColor = theme.subColor;

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.analyticsTrends(months); setData(r.data); }
    catch { toast({ title: "Failed to load trends", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const periodSel = (
    <Select size="sm" w="130px" borderRadius="8px" value={months} onChange={e => setMonths(Number(e.target.value))}>
      <option value={3}>3 months</option><option value={6}>6 months</option>
      <option value={12}>12 months</option><option value={24}>24 months</option>
    </Select>
  );

  const rev  = data?.revenue_trend    || [];
  const prod = data?.production_trend || [];
  const ord  = data?.order_trend      || [];

  return (
    <VStack spacing={5} align="stretch">
      <Flex justify="flex-end"><HStack>{periodSel}<Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={load} isLoading={loading}>Refresh</Button></HStack></Flex>

      <ChartCard title="Revenue, Cost & Profit Trend" subtitle="Monthly financial performance" {...theme}>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={rev}>
            <defs>
              {[["rev","#38A169"],["cost","#E53E3E"],["profit","#3F51B5"]].map(([k,c]) => (
                <linearGradient key={k} id={`grad_${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={c} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={c} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={tickFmt} />
            <RTooltip formatter={v => [`LKR ${Number(v).toLocaleString()}`, ""]} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#38A169" strokeWidth={2.5} fill="url(#grad_rev)" />
            <Area type="monotone" dataKey="cost"    name="Cost"    stroke="#E53E3E" strokeWidth={2}   fill="url(#grad_cost)" />
            <Area type="monotone" dataKey="profit"  name="Profit"  stroke="#3F51B5" strokeWidth={2.5} fill="url(#grad_profit)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        <ChartCard title="Order Volume by Status" subtitle="Monthly order counts per status" {...theme} minH="220px">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={ord}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} allowDecimals={false} />
              <RTooltip />
              <Legend wrapperStyle={{ fontSize: "10px" }} />
              {Object.entries(ORD_COL).map(([k, c]) => (
                <Bar key={k} dataKey={k} name={k} stackId="a" fill={c} radius={k==="CANCELLED" ? [3,3,0,0] : [0,0,0,0]} maxBarSize={28} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Production Batch Trend" subtitle="Batches started vs completed per month" {...theme} minH="220px">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={prod}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} allowDecimals={false} />
              <RTooltip />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="started"   name="Started"   fill="#3F51B5" radius={[3,3,0,0]} maxBarSize={20} />
              <Bar dataKey="completed" name="Completed" fill="#38A169" radius={[3,3,0,0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </SimpleGrid>
    </VStack>
  );
}

function ForecastAnalysis({ theme }) {
  const [demandData, setDemandData] = useState(null);
  const [supplyData, setSupplyData] = useState(null);
  const [loading, setLoading]       = useState(false);
  const [selProduct, setSelProduct] = useState("__all__");
  const toast = useToast();
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const axisColor = theme.subColor;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dr, sr] = await Promise.all([reportsApi.demandPredictions(), reportsApi.supplyPredictions()]);
      setDemandData(dr.data);
      setSupplyData(sr.data);
    } catch { toast({ title: "Failed to load forecast data", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const products = useMemo(() => {
    if (!demandData?.rows) return [];
    return [...new Set(demandData.rows.map(r => r.product))].sort();
  }, [demandData]);

  const demandChart = useMemo(() => {
    if (!demandData?.rows) return [];
    const rows = selProduct === "__all__" ? demandData.rows : demandData.rows.filter(r => r.product === selProduct);
    const map  = {};
    rows.forEach(r => {
      const key = r.period;
      if (!map[key]) map[key] = { period: key, predicted: 0, actual: null };
      map[key].predicted += r.predicted_qty;
      if (r.actual_qty != null) map[key].actual = (map[key].actual || 0) + r.actual_qty;
    });
    return Object.values(map).sort((a, b) => a.period.localeCompare(b.period));
  }, [demandData, selProduct]);

  const shortfallChart = useMemo(() => {
    if (!supplyData?.rows) return [];
    const map = {};
    supplyData.rows.filter(r => r.shortfall > 0).forEach(r => {
      if (!map[r.material]) map[r.material] = { material: r.material, unit: r.unit, shortfall: 0 };
      map[r.material].shortfall += r.shortfall;
    });
    return Object.values(map).sort((a, b) => b.shortfall - a.shortfall).slice(0, 12);
  }, [supplyData]);

  if (loading && !demandData) return <Center py={16}><Spinner size="lg" /></Center>;

  return (
    <VStack spacing={5} align="stretch">
      <ChartCard title="Demand Prediction vs Actual"
        subtitle="Predicted quantity compared to actual orders recorded"
        controls={[
          <Select key="p" size="sm" w="200px" borderRadius="8px" value={selProduct}
            onChange={e => setSelProduct(e.target.value)}>
            <option value="__all__">All Products (Combined)</option>
            {products.map(p => <option key={p} value={p}>{p}</option>)}
          </Select>,
          <Button key="r" size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={load} isLoading={loading}>Refresh</Button>,
        ]}
        {...theme}>
        {demandChart.length === 0
          ? <Center py={10} color="gray.400"><Text fontSize="sm">No prediction data. Run demand forecast first.</Text></Center>
          : <ResponsiveContainer width="100%" height={240}>
              <ComposedChart data={demandChart}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={tickFmt} />
                <RTooltip formatter={v => [fmtN(v), ""]} />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar     dataKey="predicted" name="Predicted" fill="#3F51B5" radius={[3,3,0,0]} maxBarSize={30} fillOpacity={0.8} />
                <Line   dataKey="actual"    name="Actual"    stroke="#38A169" strokeWidth={2.5} dot={{ r: 4, fill:"#38A169" }} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
        }
      </ChartCard>

      <ChartCard title="Supply Shortfall by Material" subtitle="Total predicted shortfall (top 12 materials)" {...theme}>
        {shortfallChart.length === 0
          ? <Center py={10} color="gray.400"><Text fontSize="sm">No supply shortfalls — all materials sufficiently stocked.</Text></Center>
          : <ResponsiveContainer width="100%" height={Math.max(200, shortfallChart.length * 30)}>
              <BarChart data={shortfallChart} layout="vertical">
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={tickFmt} />
                <YAxis type="category" dataKey="material" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} width={110} />
                <RTooltip formatter={v => [fmtN(v), "Shortfall"]} />
                <Bar dataKey="shortfall" name="Shortfall" fill="#E53E3E" radius={[0,3,3,0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
        }
      </ChartCard>
    </VStack>
  );
}

// ── Visualization sections ────────────────────────────────────────────────────
function useDistribution(months) {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.analyticsDistribution(months); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, reload: load };
}

const RADIAN = Math.PI / 180;
function PieLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }) {
  if (percent < 0.05) return null;
  const r = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={700}>{`${(percent*100).toFixed(0)}%`}</text>;
}

function MiniPie({ title, data, colors, cardBg, borderColor }) {
  return (
    <SectionCard title={title}>
      {data.length === 0
        ? <Center h="160px" color="gray.400"><Text fontSize="sm">No data</Text></Center>
        : <>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%"
                  outerRadius={70} labelLine={false} label={PieLabel}>
                  {data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
                </Pie>
                <RTooltip formatter={(v, n) => [fmtN(v), n]} />
              </PieChart>
            </ResponsiveContainer>
            <VStack spacing={1} mt={2} align="stretch">
              {data.slice(0, 5).map((d, i) => (
                <HStack key={i} justify="space-between" fontSize="11px">
                  <HStack spacing={1.5}>
                    <Box w="8px" h="8px" borderRadius="2px" bg={colors[i % colors.length]} flexShrink={0} />
                    <Text noOfLines={1}>{d.name}</Text>
                  </HStack>
                  <Text fontWeight="600" flexShrink={0}>{typeof d.value === "number" && d.value > 100 ? fmtLKR(d.value) : fmtN(d.value)}</Text>
                </HStack>
              ))}
            </VStack>
          </>
      }
    </SectionCard>
  );
}

function DonutPie({ title, data, colors, cardBg, borderColor }) {
  return (
    <SectionCard title={title}>
      {data.length === 0
        ? <Center h="160px" color="gray.400"><Text fontSize="sm">No data</Text></Center>
        : <>
            <ResponsiveContainer width="100%" height={160}>
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%"
                  innerRadius={42} outerRadius={70} labelLine={false} label={PieLabel}>
                  {data.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
                </Pie>
                <RTooltip formatter={(v, n) => [fmtN(v), n]} />
              </PieChart>
            </ResponsiveContainer>
            <VStack spacing={1} mt={1} align="stretch">
              {data.map((d, i) => (
                <HStack key={i} justify="space-between" fontSize="11px">
                  <HStack spacing={1.5}>
                    <Box w="8px" h="8px" borderRadius="2px" bg={colors[i % colors.length]} flexShrink={0} />
                    <Text>{d.name}</Text>
                  </HStack>
                  <Text fontWeight="600">{fmtN(d.value)}</Text>
                </HStack>
              ))}
            </VStack>
          </>
      }
    </SectionCard>
  );
}

function PieCharts({ theme }) {
  const [months, setMonths] = useState(12);
  const { data, loading, reload } = useDistribution(months);

  return (
    <VStack spacing={5} align="stretch">
      <Flex justify="flex-end">
        <HStack>
          <Select size="sm" w="130px" borderRadius="8px" value={months} onChange={e => setMonths(Number(e.target.value))}>
            <option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option>
          </Select>
          <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={reload} isLoading={loading}>Refresh</Button>
        </HStack>
      </Flex>
      {loading && !data ? <Center py={12}><Spinner /></Center> :
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
          <MiniPie title="Revenue by Category"    data={data?.revenue_by_category || []} colors={PIE_COLORS} {...theme} />
          <DonutPie title="Orders by Status"       data={data?.orders_by_status    || []} colors={["#38A169","#F4A300","#3F51B5","#805AD5","#E53E3E"]} {...theme} />
          <DonutPie title="Materials by Stock Status" data={data?.materials_by_status  || []} colors={["#38A169","#F4A300","#E53E3E"]} {...theme} />
          <DonutPie title="Production by Stage"    data={(data?.production_by_stage || []).map(d => ({...d, color: STAGE_MAP[d.name]}))}
            colors={(data?.production_by_stage || []).map(d => STAGE_MAP[d.name] || "#888")} {...theme} />
        </SimpleGrid>
      }
    </VStack>
  );
}

function BarCharts({ theme }) {
  const [months, setMonths] = useState(12);
  const { data: dist, loading: dLoading, reload: distReload } = useDistribution(months);
  const [trends, setTrends]     = useState(null);
  const [tLoading, setTLoading] = useState(false);
  const toast = useToast();
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const axisColor = theme.subColor;

  const loadTrends = useCallback(async () => {
    setTLoading(true);
    try { const r = await reportsApi.analyticsTrends(months); setTrends(r.data); }
    catch { toast({ title: "Failed to load trends", status: "error", duration: 2000 }); }
    finally { setTLoading(false); }
  }, [months, toast]);
  useEffect(() => { loadTrends(); }, [loadTrends]);

  const reload = () => { distReload(); loadTrends(); };
  const loading = dLoading || tLoading;

  const top10 = dist?.top_products || [];
  const relData = dist?.supplier_reliability || [];
  const revData = trends?.revenue_trend || [];

  return (
    <VStack spacing={5} align="stretch">
      <Flex justify="flex-end">
        <HStack>
          <Select size="sm" w="130px" borderRadius="8px" value={months} onChange={e => setMonths(Number(e.target.value))}>
            <option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option>
          </Select>
          <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={reload} isLoading={loading}>Refresh</Button>
        </HStack>
      </Flex>

      <ChartCard title="Monthly Revenue vs Profit" subtitle="Grouped bar chart of revenue and profit per month" {...theme}>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={revData}>
            <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={tickFmt} />
            <RTooltip formatter={v => [`LKR ${Number(v).toLocaleString()}`, ""]} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Bar dataKey="revenue" name="Revenue" fill="#38A169" radius={[3,3,0,0]} maxBarSize={22} />
            <Bar dataKey="profit"  name="Profit"  fill="#3F51B5" radius={[3,3,0,0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={5}>
        <ChartCard title="Top Products by Revenue" subtitle="Top 10 products — horizontal bar" {...theme} minH="240px">
          <ResponsiveContainer width="100%" height={Math.max(200, top10.length * 26)}>
            <BarChart data={top10} layout="vertical">
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 9, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={tickFmt} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: axisColor }} axisLine={false} tickLine={false} width={100} />
              <RTooltip formatter={v => [fmtLKR(v), "Revenue"]} />
              <Bar dataKey="value" name="Revenue" fill="#DD6B20" radius={[0,3,3,0]} maxBarSize={16}>
                {top10.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Supplier Reliability Scores" subtitle="All suppliers ranked by reliability score" {...theme} minH="240px">
          <ResponsiveContainer width="100%" height={Math.max(200, relData.length * 26)}>
            <BarChart data={relData} layout="vertical">
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" domain={[0, 10]} tick={{ fontSize: 9, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 9, fill: axisColor }} axisLine={false} tickLine={false} width={100} />
              <RTooltip formatter={v => [`${v}/10`, "Reliability"]} />
              <Bar dataKey="value" name="Reliability" radius={[0,3,3,0]} maxBarSize={16}>
                {relData.map((d, i) => (
                  <Cell key={i} fill={d.value >= 7 ? "#38A169" : d.value >= 4 ? "#F4A300" : "#E53E3E"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </SimpleGrid>
    </VStack>
  );
}

function LineCharts({ theme }) {
  const [months, setMonths]   = useState(12);
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const axisColor = theme.subColor;

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.analyticsTrends(months); setData(r.data); }
    catch { toast({ title: "Failed", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const rev = data?.revenue_trend || [];
  const ord = data?.order_trend   || [];

  return (
    <VStack spacing={5} align="stretch">
      <Flex justify="flex-end">
        <HStack>
          <Select size="sm" w="130px" borderRadius="8px" value={months} onChange={e => setMonths(Number(e.target.value))}>
            <option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option>
          </Select>
          <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={load} isLoading={loading}>Refresh</Button>
        </HStack>
      </Flex>

      <ChartCard title="Revenue, Cost & Profit — Line Chart" subtitle="Multi-line trend view of monthly financials" {...theme}>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={rev}>
            <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={tickFmt} />
            <RTooltip formatter={v => [fmtLKR(v), ""]} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#38A169" strokeWidth={2.5} dot={false} />
            <Line type="monotone" dataKey="cost"    name="Cost"    stroke="#E53E3E" strokeWidth={2}   dot={false} strokeDasharray="4 2" />
            <Line type="monotone" dataKey="profit"  name="Profit"  stroke="#3F51B5" strokeWidth={2.5} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Order Status Trends — Line Chart" subtitle="Count of orders by status per month" {...theme}>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={ord}>
            <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} allowDecimals={false} />
            <RTooltip />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            {Object.entries(ORD_COL).map(([k, c]) => (
              <Line key={k} type="monotone" dataKey={k} name={k} stroke={c} strokeWidth={2} dot={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </VStack>
  );
}

function AreaCharts({ theme }) {
  const [months, setMonths]   = useState(12);
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const axisColor = theme.subColor;

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.analyticsTrends(months); setData(r.data); }
    catch { toast({ title: "Failed", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const rev  = data?.revenue_trend || [];
  const prod = data?.production_trend || [];

  const gradients = [
    ["revenue","#38A169"],["cost","#E53E3E"],["profit","#3F51B5"],
    ["started","#3F51B5"],["completed","#38A169"],
  ];

  return (
    <VStack spacing={5} align="stretch">
      <Flex justify="flex-end">
        <HStack>
          <Select size="sm" w="130px" borderRadius="8px" value={months} onChange={e => setMonths(Number(e.target.value))}>
            <option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option>
          </Select>
          <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={load} isLoading={loading}>Refresh</Button>
        </HStack>
      </Flex>

      <ChartCard title="Revenue vs Cost vs Profit — Stacked Area" subtitle="Stacked area chart showing financial composition" {...theme}>
        <ResponsiveContainer width="100%" height={250}>
          <AreaChart data={rev}>
            <defs>
              {gradients.map(([k, c]) => (
                <linearGradient key={k} id={`ag_${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={c} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={c} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} tickFormatter={tickFmt} />
            <RTooltip formatter={v => [fmtLKR(v), ""]} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Area type="monotone" dataKey="cost"    name="Cost"    stroke="#E53E3E" fill="url(#ag_cost)"    strokeWidth={1.5} />
            <Area type="monotone" dataKey="profit"  name="Profit"  stroke="#3F51B5" fill="url(#ag_profit)"  strokeWidth={1.5} />
            <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#38A169" fill="url(#ag_revenue)" strokeWidth={2.5} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Production Activity — Area Chart" subtitle="Batches started vs completed over time" {...theme}>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={prod}>
            <defs>
              <linearGradient id="ag_started"   x1="0" y1="0" x2="0" y2="1"><stop offset="5%"  stopColor="#3F51B5" stopOpacity={0.4} /><stop offset="95%" stopColor="#3F51B5" stopOpacity={0.02} /></linearGradient>
              <linearGradient id="ag_completed" x1="0" y1="0" x2="0" y2="1"><stop offset="5%"  stopColor="#38A169" stopOpacity={0.4} /><stop offset="95%" stopColor="#38A169" stopOpacity={0.02} /></linearGradient>
            </defs>
            <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} allowDecimals={false} />
            <RTooltip />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
            <Area type="monotone" dataKey="started"   name="Started"   stroke="#3F51B5" fill="url(#ag_started)"   strokeWidth={2} />
            <Area type="monotone" dataKey="completed" name="Completed" stroke="#38A169" fill="url(#ag_completed)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>
    </VStack>
  );
}

function HeatMaps({ theme }) {
  const [months, setMonths]   = useState(6);
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const dark = useColorModeValue(false, true);

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.analyticsHeatmap(months); setData(r.data); }
    catch { toast({ title: "Failed to load heatmap", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const s = data?.sales || {};
  const a = data?.availability || {};

  return (
    <VStack spacing={6} align="stretch">
      <Flex justify="flex-end">
        <HStack>
          <Select size="sm" w="130px" borderRadius="8px" value={months} onChange={e => setMonths(Number(e.target.value))}>
            <option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option>
          </Select>
          <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={load} isLoading={loading}>Refresh</Button>
        </HStack>
      </Flex>

      {loading && !data ? <Center py={16}><Spinner size="lg" /></Center> : <>
        <SectionCard title="Product × Month Sales Heatmap" subtitle="Colour intensity = units sold. Hover a cell for exact quantity and revenue.">
          <SalesHeatmap
            months={s.months || []} products={s.products || []} matrix={s.matrix || []}
            revMatrix={s.rev_matrix || []} maxVal={s.max_value || 1} dark={dark} />
        </SectionCard>

        <SectionCard title="Supplier × Material Availability Heatmap" subtitle="Green = in stock, Red = out of stock, Gray = material not listed with that supplier.">
          <AvailabilityHeatmap
            suppliers={a.suppliers || []} materials={a.materials || []} matrix={a.matrix || []} dark={dark} />
        </SectionCard>
      </>}
    </VStack>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const cardBg      = useColorModeValue("white", "#1E293B");
  const borderColor = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg   = useColorModeValue("gray.50", "#0F172A");
  const hoverBg     = useColorModeValue("gray.50", "gray.750");
  const subColor    = useColorModeValue("gray.500", "gray.400");
  const tabBorder   = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");

  const theme = { cardBg, borderColor, subduedBg, hoverBg, subColor };

  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="Analytics"
        description="Business intelligence, KPI dashboards, and data visualization"
      />

      <Tabs isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorder} flexWrap="wrap">
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiBarChart2} mr={2} />Business Intelligence</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiPieChart}  mr={2} />Visualization</Tab>
        </TabList>

        <TabPanels>
          {/* ── Business Intelligence ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab><Icon as={FiZap}        mr={1.5} />KPI Dashboard</Tab>
                <Tab><Icon as={FiTrendingUp} mr={1.5} />Trend Analysis</Tab>
                <Tab><Icon as={FiTarget}     mr={1.5} />Forecast Analysis</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><KPIDashboard    theme={theme} /></TabPanel>
                <TabPanel px={0}><TrendAnalysis   theme={theme} /></TabPanel>
                <TabPanel px={0}><ForecastAnalysis theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Visualization ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab><Icon as={FiPieChart}  mr={1.5} />Pie Charts</Tab>
                <Tab><Icon as={FiBarChart2} mr={1.5} />Bar Charts</Tab>
                <Tab><Icon as={FiActivity}  mr={1.5} />Line Charts</Tab>
                <Tab><Icon as={FiTrendingUp} mr={1.5} />Area Charts</Tab>
                <Tab><Icon as={FiGrid}      mr={1.5} />Heat Maps</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><PieCharts  theme={theme} /></TabPanel>
                <TabPanel px={0}><BarCharts  theme={theme} /></TabPanel>
                <TabPanel px={0}><LineCharts theme={theme} /></TabPanel>
                <TabPanel px={0}><AreaCharts theme={theme} /></TabPanel>
                <TabPanel px={0}><HeatMaps   theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </VStack>
  );
}
