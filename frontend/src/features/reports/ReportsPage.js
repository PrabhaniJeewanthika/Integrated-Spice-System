import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Flex, VStack, HStack, Text, Heading, Button, Select, Badge,
  Icon, Spinner, Center, SimpleGrid, Progress, Divider,
  Table, Thead, Tbody, Tr, Th, Td, TableContainer,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  Menu, MenuButton, MenuList, MenuItem, MenuDivider,
  Stat, StatLabel, StatNumber, StatHelpText, StatArrow,
  useToast, useColorModeValue,
} from "@chakra-ui/react";
import {
  FiDownload, FiFileText, FiGrid, FiRefreshCw, FiChevronDown,
  FiPackage, FiTruck, FiAlertTriangle, FiBarChart2, FiActivity,
  FiTrendingUp, FiDollarSign, FiTarget, FiShoppingCart,
  FiCheckCircle, FiXCircle, FiZap, FiLayers, FiStar,
} from "react-icons/fi";
import {
  ResponsiveContainer, BarChart, Bar, LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid,
  Tooltip as RTooltip, Legend,
} from "recharts";
import { reportsApi } from "../../api/reports";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";

// ── Constants ─────────────────────────────────────────────────────────────────
const COMPANY = "Paradise Spices & Herbs (Pvt) Ltd";
const TODAY   = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const COLORS  = ["#2E7D32","#1E293B","#FF8F00","#E53E3E","#805AD5","#DD6B20","#319795","#2B6CB0","#C05621","#2F855A"];
const STAGE_COLORS = { MIXING: "#3F51B5", PACKAGING: "#2E7D32", QUALITY_CHECK: "#FF8F00", COMPLETED: "#38A169", CANCELLED: "#E53E3E" };

// ── Helpers ────────────────────────────────────────────────────────────────────
const fmtN   = n => Number(n || 0).toLocaleString();
const fmtLKR = n => {
  const v = Number(n || 0);
  if (v >= 1_000_000) return `LKR ${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000)     return `LKR ${(v / 1_000).toFixed(1)}K`;
  return `LKR ${v.toLocaleString()}`;
};
const fmtPct = n => `${Number(n || 0).toFixed(1)}%`;

function exportCSV(filename, headers, rows) {
  const escape = v => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(escape).join(","), ...rows.map(r => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

async function exportPDFTable(title, headers, rows, kpis = []) {
  const { default: jsPDF }     = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();

  doc.setFillColor(0, 43, 107);
  doc.rect(0, 0, W, 26, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14); doc.setFont("helvetica", "bold");
  doc.text(COMPANY, 14, 11);
  doc.setFontSize(10); doc.setFont("helvetica", "normal");
  doc.text(title, 14, 19);
  doc.text(`Generated: ${TODAY}`, W - 14, 19, { align: "right" });

  let y = 34;
  if (kpis.length) {
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(9);
    kpis.forEach((kpi, i) => {
      doc.setFont("helvetica", "bold");
      doc.text(kpi.label + ":", 14 + i * 65, y);
      doc.setFont("helvetica", "normal");
      doc.text(String(kpi.value), 14 + i * 65 + 30, y);
    });
    y += 8;
  }

  autoTable(doc, {
    startY: y,
    head: [headers],
    body: rows,
    theme: "striped",
    headStyles: { fillColor: [0, 43, 107], textColor: 255, fontStyle: "bold", fontSize: 8 },
    styles: { fontSize: 7 },
    margin: { left: 14, right: 14 },
  });

  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(7); doc.setTextColor(148, 163, 184);
    doc.text(`${COMPANY} — Confidential`, 14, 200);
    doc.text(`Page ${i} of ${pages}`, W - 14, 200, { align: "right" });
  }
  doc.save(`${title.replace(/\s+/g, "_")}_${TODAY.replace(/ /g, "_")}.pdf`);
}

async function exportExcelSheets(filename, sheets) {
  const XLSX       = await import("xlsx");
  const { saveAs } = await import("file-saver");
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, headers, rows, title }) => {
    const data = [
      [title || name, `Generated: ${TODAY}`], [],
      headers,
      ...rows,
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws["!cols"] = headers.map(() => ({ wch: 16 }));
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  });
  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  saveAs(new Blob([buf], { type: "application/octet-stream" }), `${filename}_${TODAY.replace(/ /g, "_")}.xlsx`);
}

// ── Shared sub-components ──────────────────────────────────────────────────────
function KpiCard({ label, value, sub, icon: Ic, color, arrow, cardBg, borderColor }) {
  return (
    <Box bg={cardBg} borderRadius="14px" p={4} boxShadow="sm"
      borderLeftWidth={4} borderLeftColor={color}
      borderWidth="1px" borderColor={borderColor}>
      <HStack justify="space-between">
        <Stat>
          <StatLabel color="gray.500" fontSize="xs" fontWeight="700">{label}</StatLabel>
          <StatNumber fontSize="xl" fontWeight="800">{value}</StatNumber>
          {sub && <StatHelpText mb={0} fontSize="xs">{arrow && <StatArrow type={arrow} />}{sub}</StatHelpText>}
        </Stat>
        <Flex w={10} h={10} align="center" justify="center" bg={color + "22"} borderRadius="lg">
          <Icon as={Ic} color={color} boxSize={5} />
        </Flex>
      </HStack>
    </Box>
  );
}

function ExportBar({ onCsv, onPdf, onExcel, loading }) {
  return (
    <Menu>
      <MenuButton as={Button} size="sm" colorScheme="blue" borderRadius="8px"
        leftIcon={<FiDownload />} rightIcon={<FiChevronDown />} isLoading={loading}>
        Export
      </MenuButton>
      <MenuList borderRadius="12px" shadow="xl" py={2} minW="180px">
        <MenuItem icon={<FiFileText />} onClick={onCsv} fontSize="sm">CSV</MenuItem>
        {onPdf   && <MenuItem icon={<FiFileText />} onClick={onPdf}   fontSize="sm" color="red.500">PDF</MenuItem>}
        {onExcel && <MenuItem icon={<FiGrid />}     onClick={onExcel} fontSize="sm" color="green.600">Excel (.xlsx)</MenuItem>}
      </MenuList>
    </Menu>
  );
}

function ReportHeader({ title, desc, children, onRefresh, loading }) {
  const textColor = useColorModeValue("#1E293B", "white");
  const subColor  = useColorModeValue("gray.500", "gray.400");
  return (
    <Flex justify="space-between" align="flex-start" mb={5} wrap="wrap" gap={3}>
      <Box>
        <Text fontWeight="700" fontSize="sm" color={textColor}>{title}</Text>
        <Text fontSize="12px" color={subColor}>{desc}</Text>
      </Box>
      <HStack spacing={2}>
        <Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={onRefresh} isLoading={loading}>
          Refresh
        </Button>
        {children}
      </HStack>
    </Flex>
  );
}

function DataTable({ columns, rows, loading, emptyMsg = "No data", subduedBg, hoverBg, subColor }) {
  return (
    <TableContainer>
      <Table variant="simple" size="sm">
        <Thead>
          <Tr bg={subduedBg}>
            {columns.map(c => <Th key={c.key || c.label}>{c.label}</Th>)}
          </Tr>
        </Thead>
        <Tbody>
          {loading ? (
            <Tr><Td colSpan={columns.length}><Center py={6}><Spinner /></Center></Td></Tr>
          ) : rows.length === 0 ? (
            <Tr><Td colSpan={columns.length}>
              <Center py={8} color="gray.400"><Text fontSize="sm">{emptyMsg}</Text></Center>
            </Td></Tr>
          ) : rows.map((row, i) => (
            <Tr key={i} _hover={{ bg: hoverBg }}>
              {columns.map(c => <Td key={c.key || c.label} fontSize="12px">{c.render ? c.render(row, i) : row[c.key]}</Td>)}
            </Tr>
          ))}
        </Tbody>
      </Table>
    </TableContainer>
  );
}

// ── INVENTORY REPORTS ─────────────────────────────────────────────────────────

function CurrentStockReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.inventoryStatus(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const rows   = data?.raw_materials || [];
  const cols   = [
    { label: "#",            render: (_, i) => i + 1 },
    { label: "Material",     key: "name" },
    { label: "Unit",         key: "unit" },
    { label: "Current Stock",render: r => fmtN(r.current_stock) },
    { label: "Reorder Level",render: r => fmtN(r.reorder_level) },
    { label: "Coverage %",  render: r => <Progress value={Math.min(r.pct, 100)} size="xs" colorScheme={r.status === "OK" ? "green" : r.status === "LOW" ? "orange" : "red"} borderRadius="full" w="80px" /> },
    { label: "Status",      render: r => <Badge colorScheme={r.status === "OK" ? "green" : r.status === "LOW" ? "orange" : "red"}>{r.status}</Badge> },
  ];

  const kpis = [
    { label: "Total Materials", value: data?.total_materials || 0 },
    { label: "Low / Out",       value: data?.low_stock_count || 0 },
    { label: "Products",        value: data?.products?.length || 0 },
  ];

  async function doCsv() {
    exportCSV("CurrentStock", ["Material", "Unit", "Current Stock", "Reorder Level", "Coverage%", "Status"],
      rows.map(r => [r.name, r.unit, r.current_stock, r.reorder_level, r.pct, r.status]));
  }
  async function doPdf() {
    setExporting(true);
    try {
      await exportPDFTable("Current Stock Report",
        ["Material", "Unit", "Current Stock", "Reorder Level", "Status"],
        rows.map(r => [r.name, r.unit, r.current_stock, r.reorder_level, r.status]),
        kpis);
      toast({ title: "PDF exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }
  async function doExcel() {
    setExporting(true);
    try {
      await exportExcelSheets("CurrentStock", [{
        name: "Stock", title: "Current Stock Report",
        headers: ["Material", "Unit", "Current Stock", "Reorder Level", "Coverage%", "Status"],
        rows:    rows.map(r => [r.name, r.unit, r.current_stock, r.reorder_level, r.pct, r.status]),
      }]);
      toast({ title: "Excel exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Current Stock Report" desc="Live raw material inventory levels vs reorder points"
        onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} onPdf={doPdf} onExcel={doExcel} loading={exporting} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4} mb={5}>
        <KpiCard label="Total Materials" value={data?.total_materials || 0} icon={FiPackage} color="#3F51B5" {...theme} />
        <KpiCard label="Low / Out of Stock" value={data?.low_stock_count || 0} icon={FiAlertTriangle} color="#E53E3E" {...theme} />
        <KpiCard label="Total Products" value={data?.products?.length || 0} icon={FiLayers} color="#38A169" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No materials found"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function StockMovementReport({ theme }) {
  const [months, setMonths] = useState(6);
  const [data,   setData]   = useState(null);
  const [loading,setLoading]= useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.stockMovement(months); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Date",          key: "date" },
    { label: "Material",      key: "material" },
    { label: "Unit",          key: "unit" },
    { label: "Ordered Qty",  render: r => fmtN(r.ordered_qty) },
    { label: "Received Qty", render: r => fmtN(r.received_qty) },
    { label: "Unit Price",   render: r => fmtLKR(r.unit_price) },
    { label: "Line Total",   render: r => fmtLKR(r.line_total) },
    { label: "Supplier",      key: "supplier" },
  ];

  async function doCsv() {
    exportCSV("StockMovement", ["Date", "Material", "Unit", "Ordered", "Received", "Unit Price", "Total", "Supplier"],
      rows.map(r => [r.date, r.material, r.unit, r.ordered_qty, r.received_qty, r.unit_price, r.line_total, r.supplier]));
  }
  async function doExcel() {
    setExporting(true);
    try {
      await exportExcelSheets("StockMovement", [{
        name: "Movements", title: "Stock Movement Report",
        headers: ["Date", "Material", "Unit", "Ordered", "Received", "Unit Price", "Total", "Supplier"],
        rows: rows.map(r => [r.date, r.material, r.unit, r.ordered_qty, r.received_qty, r.unit_price, r.line_total, r.supplier]),
      }]);
      toast({ title: "Excel exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Stock Movement Report" desc="Inbound stock from received purchase orders" onRefresh={load} loading={loading}>
        <Select size="sm" w="130px" value={months} borderRadius="8px" onChange={e => setMonths(Number(e.target.value))}>
          <option value={3}>3 months</option><option value={6}>6 months</option>
          <option value={12}>12 months</option><option value={24}>24 months</option>
        </Select>
        <ExportBar onCsv={doCsv} onExcel={doExcel} loading={exporting} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 2 }} spacing={4} mb={5}>
        <KpiCard label="Total Receipts" value={data?.total_items || 0}         icon={FiPackage}    color="#3F51B5" {...theme} />
        <KpiCard label="Total Spend"    value={fmtLKR(data?.total_spend || 0)} icon={FiDollarSign} color="#38A169" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No stock movements found"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function LowStockReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.lowStockReport(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Material",           key: "name" },
    { label: "Unit",               key: "unit" },
    { label: "Current Stock",     render: r => fmtN(r.current_stock) },
    { label: "Reorder Level",     render: r => fmtN(r.reorder_level) },
    { label: "Shortage",          render: r => fmtN(r.shortage) },
    { label: "Status",            render: r => <Badge colorScheme={r.status === "OUT" ? "red" : "orange"}>{r.status}</Badge> },
    { label: "Suggested Supplier", key: "suggested_supplier" },
    { label: "Unit Price",        render: r => r.unit_price ? fmtLKR(r.unit_price) : "—" },
    { label: "Est. Reorder Cost", render: r => r.est_reorder_cost ? fmtLKR(r.est_reorder_cost) : "—" },
  ];

  async function doCsv() {
    exportCSV("LowStockReport", ["Material","Unit","Current","Reorder","Shortage","Status","Supplier","Est Cost"],
      rows.map(r => [r.name, r.unit, r.current_stock, r.reorder_level, r.shortage, r.status, r.suggested_supplier, r.est_reorder_cost]));
  }
  async function doPdf() {
    setExporting(true);
    try {
      await exportPDFTable("Low Stock Report",
        ["Material","Unit","Current","Reorder","Shortage","Status","Supplier","Est Cost"],
        rows.map(r => [r.name,r.unit,r.current_stock,r.reorder_level,r.shortage,r.status,r.suggested_supplier||"—",r.est_reorder_cost||"—"]),
        [{ label: "Out of Stock", value: data?.out_count }, { label: "Low Stock", value: data?.low_count }, { label: "Est Total Cost", value: fmtLKR(data?.total_cost) }]);
      toast({ title: "PDF exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Low Stock Report" desc="Materials at or below reorder level requiring action" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} onPdf={doPdf} loading={exporting} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4} mb={5}>
        <KpiCard label="Out of Stock"   value={data?.out_count || 0}           icon={FiXCircle}     color="#E53E3E" {...theme} />
        <KpiCard label="Low Stock"      value={data?.low_count || 0}           icon={FiAlertTriangle} color="#DD6B20" {...theme} />
        <KpiCard label="Est Reorder Cost" value={fmtLKR(data?.total_cost || 0)} icon={FiDollarSign} color="#38A169" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="All materials are well-stocked!"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function MaterialUsageReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.materialUsage(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const summary = data?.by_material || [];
  const sumCols = [
    { label: "Material",        key: "material" },
    { label: "Unit",            key: "unit" },
    { label: "Total Required", render: r => fmtN(r.required) },
    { label: "Current Stock",  render: r => fmtN(r.current) },
    { label: "Total Shortfall",render: r => <Text color={r.shortfall > 0 ? "red.500" : "green.500"} fontWeight="600">{fmtN(r.shortfall)}</Text> },
    { label: "Prediction Count", key: "count" },
  ];

  async function doCsv() {
    exportCSV("MaterialUsage", ["Material","Unit","Required","Current","Shortfall","Predictions"],
      summary.map(r => [r.material, r.unit, r.required, r.current, r.shortfall, r.count]));
  }

  return (
    <Box>
      <ReportHeader title="Material Usage Report" desc="Planned material requirements derived from supply predictions" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} loading={false} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 2 }} spacing={4} mb={5}>
        <KpiCard label="Total Required"  value={fmtN(data?.total_required || 0)}  icon={FiPackage}    color="#3F51B5" {...theme} />
        <KpiCard label="Total Shortfall" value={fmtN(data?.total_shortfall || 0)} icon={FiAlertTriangle} color="#E53E3E" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={sumCols} rows={summary} loading={loading} emptyMsg="No material usage data (generate predictions first)"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

// ── PRODUCTION REPORTS ────────────────────────────────────────────────────────

function ProductionSummaryReport({ theme }) {
  const [months, setMonths] = useState(6);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.productionSummary(months); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const byProduct = data?.by_product || [];
  const cols = [
    { label: "Product",    key: "product" },
    { label: "Total Batches", key: "total" },
    { label: "Completed",  key: "completed" },
    { label: "Planned Qty", render: r => fmtN(r.planned_qty) },
    { label: "Actual Qty",  render: r => fmtN(r.actual_qty) },
    { label: "Completion Rate", render: r => fmtPct(r.total > 0 ? r.completed / r.total * 100 : 0) },
  ];

  async function doCsv() {
    exportCSV("ProductionSummary", ["Product","Total","Completed","Planned Qty","Actual Qty"],
      byProduct.map(r => [r.product, r.total, r.completed, r.planned_qty, r.actual_qty]));
  }

  const axisColor = theme.subColor;
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");

  return (
    <Box>
      <ReportHeader title="Production Summary" desc="Batch counts and trends across the production pipeline" onRefresh={load} loading={loading}>
        <Select size="sm" w="130px" value={months} borderRadius="8px" onChange={e => setMonths(Number(e.target.value))}>
          <option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option>
        </Select>
        <ExportBar onCsv={doCsv} loading={false} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={5}>
        <KpiCard label="Total Batches"    value={data?.total_batches     || 0} icon={FiActivity}    color="#3F51B5" {...theme} />
        <KpiCard label="Completed"        value={data?.completed_batches || 0} icon={FiCheckCircle} color="#38A169" {...theme} />
        <KpiCard label="Active"           value={data?.active_batches    || 0} icon={FiZap}         color="#DD6B20" {...theme} />
        <KpiCard label="Completion Rate"  value={fmtPct(data?.completion_rate || 0)} icon={FiTrendingUp} color="#805AD5" {...theme} />
      </SimpleGrid>
      {data?.chart_data?.length > 0 && (
        <SectionCard title="Monthly Batch Trend" mb={5}>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={data.chart_data}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} allowDecimals={false} />
              <RTooltip />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="started"   name="Started"   fill="#3F51B5" radius={[3,3,0,0]} maxBarSize={24} />
              <Bar dataKey="completed" name="Completed" fill="#38A169" radius={[3,3,0,0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      )}
      <SectionCard noPadding>
        <DataTable columns={cols} rows={byProduct} loading={loading} emptyMsg="No production data found"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function ProductionEfficiencyReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.productionEfficiency(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Batch #",       key: "batch_id" },
    { label: "Product",       key: "product" },
    { label: "Planned Qty",  render: r => fmtN(r.planned_qty) },
    { label: "Actual Qty",   render: r => fmtN(r.actual_qty) },
    { label: "Efficiency",   render: r => (
        <HStack spacing={2}>
          <Progress value={Math.min(r.efficiency, 100)} size="sm" borderRadius="full" w="60px"
            colorScheme={r.efficiency >= 90 ? "green" : r.efficiency >= 75 ? "yellow" : "red"} />
          <Text fontSize="11px" fontWeight="600">{fmtPct(r.efficiency)}</Text>
        </HStack>
      )},
    { label: "Yield Loss",   render: r => fmtN(r.yield_loss) },
    { label: "Completed",     key: "completed_at" },
  ];

  async function doCsv() {
    exportCSV("ProductionEfficiency", ["Batch#","Product","Planned","Actual","Efficiency%","Yield Loss","Completed"],
      rows.map(r => [r.batch_id, r.product, r.planned_qty, r.actual_qty, r.efficiency, r.yield_loss, r.completed_at]));
  }
  async function doPdf() {
    setExporting(true);
    try {
      await exportPDFTable("Production Efficiency Report",
        ["Batch#","Product","Planned","Actual","Efficiency%","Yield Loss","Completed"],
        rows.map(r => [r.batch_id, r.product, r.planned_qty, r.actual_qty, `${r.efficiency}%`, r.yield_loss, r.completed_at || "—"]),
        [{ label: "Avg Efficiency", value: fmtPct(data?.avg_efficiency) }, { label: "Yield Loss", value: fmtN(data?.total_yield_loss) }]);
      toast({ title: "PDF exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Production Efficiency Report" desc="Planned vs actual quantity for completed batches" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} onPdf={doPdf} loading={exporting} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={5}>
        <KpiCard label="Avg Efficiency"  value={fmtPct(data?.avg_efficiency || 0)}  icon={FiActivity}    color="#3F51B5" {...theme} />
        <KpiCard label="Best Batch"      value={fmtPct(data?.best_efficiency || 0)}  icon={FiCheckCircle} color="#38A169" {...theme} />
        <KpiCard label="Worst Batch"     value={fmtPct(data?.worst_efficiency || 0)} icon={FiXCircle}     color="#E53E3E" {...theme} />
        <KpiCard label="Total Yield Loss" value={fmtN(data?.total_yield_loss || 0)}  icon={FiAlertTriangle} color="#DD6B20" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No completed batches with actual quantity recorded"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function BatchReport({ theme }) {
  const [stageFilter, setStageFilter] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.batchReport(stageFilter); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [stageFilter, toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Batch #",       key: "id" },
    { label: "Product",       key: "product" },
    { label: "Stage",         render: r => <Badge style={{ background: STAGE_COLORS[r.stage] + "20", color: STAGE_COLORS[r.stage] }}>{r.stage}</Badge> },
    { label: "Planned Qty",  render: r => fmtN(r.planned_qty) },
    { label: "Actual Qty",   render: r => r.actual_qty ? fmtN(r.actual_qty) : "—" },
    { label: "Scheduled",     key: "schedule_date" },
    { label: "Started",       key: "started_at" },
    { label: "Completed",     render: r => r.completed_at || "—" },
  ];

  async function doCsv() {
    exportCSV("BatchReport", ["Batch#","Product","Stage","Planned","Actual","Scheduled","Started","Completed"],
      rows.map(r => [r.id, r.product, r.stage, r.planned_qty, r.actual_qty||"", r.schedule_date||"", r.started_at, r.completed_at||""]));
  }

  return (
    <Box>
      <ReportHeader title="Batch Report" desc="Complete production batch list with stage and quantity details" onRefresh={load} loading={loading}>
        <Select size="sm" w="160px" value={stageFilter} borderRadius="8px" onChange={e => setStageFilter(e.target.value)}>
          <option value="">All Stages</option>
          {["MIXING","PACKAGING","QUALITY_CHECK","COMPLETED","CANCELLED"].map(s => <option key={s} value={s}>{s}</option>)}
        </Select>
        <ExportBar onCsv={doCsv} loading={false} />
      </ReportHeader>
      <Box mb={3}>
        <Text fontSize="12px" color={theme.subColor}>{data?.total || 0} batches total</Text>
      </Box>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No batches found"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

// ── SUPPLIER REPORTS ──────────────────────────────────────────────────────────

function SupplierPerformanceReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.supplierPerformance(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.suppliers || [];
  const cols = [
    { label: "Supplier",         key: "name" },
    { label: "Reliability",      render: r => (
        <HStack spacing={2}>
          <Progress value={r.reliability_score * 10} size="sm" borderRadius="full" w="50px"
            colorScheme={r.reliability_score >= 7 ? "green" : r.reliability_score >= 4 ? "yellow" : "red"} />
          <Text fontSize="11px">{r.reliability_score}/10</Text>
        </HStack>
      )},
    { label: "Avg Price",         render: r => fmtLKR(r.avg_price_lkr) },
    { label: "Materials",         key: "materials_supplied" },
    { label: "In Stock",          key: "in_stock_count" },
    { label: "Availability",     render: r => fmtPct(r.availability_pct) },
    { label: "Contact",           key: "email" },
  ];

  async function doCsv() {
    exportCSV("SupplierPerformance", ["Supplier","Reliability","Avg Price","Materials","In-Stock%","Email"],
      rows.map(r => [r.name, r.reliability_score, r.avg_price_lkr, r.materials_supplied, r.availability_pct, r.email]));
  }
  async function doPdf() {
    setExporting(true);
    try {
      await exportPDFTable("Supplier Performance Report",
        ["Supplier","Reliability","Avg Price","Materials","In-Stock%","Email"],
        rows.map(r => [r.name, `${r.reliability_score}/10`, fmtLKR(r.avg_price_lkr), r.materials_supplied, `${r.availability_pct}%`, r.email]));
      toast({ title: "PDF exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Supplier Performance Report" desc="Reliability scores, pricing and availability per supplier" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} onPdf={doPdf} loading={exporting} />
      </ReportHeader>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No suppliers found"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function SupplierRankingReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.supplierRanking(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Rank",             render: r => <Badge colorScheme={r.rank === 1 ? "yellow" : r.rank <= 3 ? "green" : "gray"}>#{r.rank}</Badge> },
    { label: "Supplier",         key: "name" },
    { label: "Composite Score", render: r => `${r.composite_score}/10` },
    { label: "Reliability",     render: r => `${r.reliability_score}/10` },
    { label: "Availability",    render: r => fmtPct(r.availability_pct) },
    { label: "Avg Price",        render: r => fmtLKR(r.avg_price_lkr) },
    { label: "Materials",        key: "materials_supplied" },
    { label: "Active",           render: r => r.is_active ? <Badge colorScheme="green">Yes</Badge> : <Badge colorScheme="red">No</Badge> },
  ];

  async function doCsv() {
    exportCSV("SupplierRanking", ["Rank","Supplier","Composite","Reliability","Availability%","Avg Price","Materials"],
      rows.map(r => [r.rank, r.name, r.composite_score, r.reliability_score, r.availability_pct, r.avg_price_lkr, r.materials_supplied]));
  }
  async function doPdf() {
    setExporting(true);
    try {
      await exportPDFTable("Supplier Ranking Report",
        ["Rank","Supplier","Composite","Reliability","Availability%","Avg Price","Materials"],
        rows.map(r => [r.rank, r.name, r.composite_score, `${r.reliability_score}/10`, `${r.availability_pct}%`, fmtLKR(r.avg_price_lkr), r.materials_supplied]),
        [{ label: "Total Suppliers", value: data?.total }, { label: "Avg Reliability", value: data?.avg_reliability }]);
      toast({ title: "PDF exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Supplier Ranking Report" desc="Composite ranking by reliability × availability score" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} onPdf={doPdf} loading={exporting} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 2 }} spacing={4} mb={5}>
        <KpiCard label="Total Suppliers"    value={data?.total || 0}             icon={FiTruck} color="#3F51B5" {...theme} />
        <KpiCard label="Avg Reliability"    value={`${data?.avg_reliability || 0}/10`} icon={FiStar}  color="#FF8F00" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No suppliers found"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

// ── PREDICTION REPORTS ────────────────────────────────────────────────────────

function DemandPredictionReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.demandPredictions(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Product",       key: "product" },
    { label: "Period",        key: "period" },
    { label: "Predicted Qty", render: r => fmtN(r.predicted_qty) },
    { label: "Actual Qty",   render: r => r.actual_qty ? fmtN(r.actual_qty) : "—" },
    { label: "MAPE",         render: r => r.mape != null ? `${r.mape}%` : "—" },
    { label: "Confidence",   render: r => (
        <HStack spacing={1}>
          <Progress value={r.confidence} size="sm" borderRadius="full" w="50px"
            colorScheme={r.confidence >= 70 ? "green" : r.confidence >= 40 ? "yellow" : "red"} />
          <Text fontSize="11px">{r.confidence}%</Text>
        </HStack>
      )},
    { label: "Status",       render: r => r.is_future
        ? <Badge colorScheme="blue">Future</Badge>
        : <Badge colorScheme="gray">Past</Badge> },
    { label: "Model",         key: "model_used" },
  ];

  async function doCsv() {
    exportCSV("DemandPredictions", ["Product","Period","Predicted","Actual","MAPE%","Confidence%","Model"],
      rows.map(r => [r.product, r.period, r.predicted_qty, r.actual_qty || "", r.mape || "", r.confidence, r.model_used]));
  }

  return (
    <Box>
      <ReportHeader title="Demand Prediction Report" desc="AI-generated demand forecasts per product per month" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} loading={false} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4} mb={5}>
        <KpiCard label="Total Predictions" value={data?.total || 0}                  icon={FiTarget}     color="#3F51B5" {...theme} />
        <KpiCard label="Future Periods"    value={data?.future_count || 0}           icon={FiTrendingUp} color="#38A169" {...theme} />
        <KpiCard label="Avg Confidence"    value={fmtPct(data?.avg_confidence || 0)} icon={FiBarChart2}  color="#805AD5" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No predictions yet. Run demand forecast first."
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function SupplyPredictionReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.supplyPredictions(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Material",     key: "material" },
    { label: "Unit",         key: "unit" },
    { label: "Period",       key: "period" },
    { label: "Product",      key: "product" },
    { label: "Required",    render: r => fmtN(r.required_qty) },
    { label: "Current Stock",render: r => fmtN(r.current_stock) },
    { label: "Shortfall",   render: r => <Text color={r.has_shortfall ? "red.500" : "green.500"} fontWeight="600">{fmtN(r.shortfall)}</Text> },
    { label: "Supplier",     render: r => r.recommended_supplier || "—" },
  ];

  async function doCsv() {
    exportCSV("SupplyPredictions", ["Material","Unit","Period","Product","Required","Current Stock","Shortfall","Supplier"],
      rows.map(r => [r.material, r.unit, r.period, r.product, r.required_qty, r.current_stock, r.shortfall, r.recommended_supplier || ""]));
  }

  return (
    <Box>
      <ReportHeader title="Supply Prediction Report" desc="Raw material supply requirements and shortfalls from demand forecasts" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} loading={false} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4} mb={5}>
        <KpiCard label="Total Items"      value={data?.total || 0}                   icon={FiPackage}     color="#3F51B5" {...theme} />
        <KpiCard label="Critical Shortfalls" value={data?.critical_count || 0}       icon={FiAlertTriangle} color="#E53E3E" {...theme} />
        <KpiCard label="Total Shortfall"  value={fmtN(data?.total_shortfall || 0)}   icon={FiXCircle}     color="#DD6B20" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No supply predictions yet."
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function PredictionAccuracyReport({ theme }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.predictionAccuracy(); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "Product",   key: "product" },
    { label: "Period",    key: "label" },
    { label: "Predicted", render: r => fmtN(r.predicted) },
    { label: "Actual",    render: r => fmtN(r.actual) },
    { label: "MAPE",     render: r => r.mape != null
        ? <Text color={r.mape < 10 ? "green.500" : r.mape < 25 ? "orange.500" : "red.500"}>{r.mape}%</Text>
        : "—" },
    { label: "Accuracy", render: r => r.mape != null ? fmtPct(Math.max(0, 100 - r.mape)) : "—" },
  ];

  async function doCsv() {
    exportCSV("PredictionAccuracy", ["Product","Period","Predicted","Actual","MAPE%"],
      rows.map(r => [r.product, r.label, r.predicted, r.actual, r.mape ?? ""]));
  }

  return (
    <Box>
      <ReportHeader title="Prediction Accuracy Report" desc="Predicted vs actual demand where actuals have been recorded" onRefresh={load} loading={loading}>
        <ExportBar onCsv={doCsv} loading={false} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4} mb={5}>
        <KpiCard label="Total Records"   value={data?.count || 0}                               icon={FiBarChart2}  color="#3F51B5" {...theme} />
        <KpiCard label="Overall MAPE"   value={data?.overall_mape != null ? fmtPct(data.overall_mape) : "—"} icon={FiTarget}     color="#DD6B20" {...theme} />
        <KpiCard label="Avg Accuracy"   value={data?.overall_mape != null ? fmtPct(Math.max(0, 100 - data.overall_mape)) : "—"} icon={FiCheckCircle} color="#38A169" {...theme} />
      </SimpleGrid>
      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No actual data recorded yet."
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

// ── SALES REPORTS ─────────────────────────────────────────────────────────────

function ProductSalesReport({ theme }) {
  const [months, setMonths] = useState(12);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.productSales(months); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const rows = data?.rows || [];
  const cols = [
    { label: "#",             render: (r, i) => i + 1 },
    { label: "Product",       key: "product" },
    { label: "Category",      key: "category" },
    { label: "Orders",        key: "total_orders" },
    { label: "Total Qty",    render: r => fmtN(r.total_qty) },
    { label: "Revenue",       render: r => fmtLKR(r.total_revenue) },
    { label: "Cost",          render: r => fmtLKR(r.total_cost) },
    { label: "Profit",        render: r => <Text color="green.500" fontWeight="600">{fmtLKR(r.profit)}</Text> },
    { label: "Margin %",     render: r => fmtPct(r.margin_pct) },
    { label: "Avg Order Val", render: r => fmtLKR(r.avg_order_val) },
  ];

  const axisColor = theme.subColor;
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");
  const top8 = rows.slice(0, 8).map(r => ({ name: r.product.length > 14 ? r.product.slice(0, 14) + "…" : r.product, revenue: r.total_revenue, profit: r.profit }));

  async function doCsv() {
    exportCSV("ProductSales", ["Product","Category","Orders","Qty","Revenue","Cost","Profit","Margin%"],
      rows.map(r => [r.product, r.category, r.total_orders, r.total_qty, r.total_revenue, r.total_cost, r.profit, r.margin_pct]));
  }
  async function doPdf() {
    setExporting(true);
    try {
      await exportPDFTable("Product Sales Report",
        ["Product","Category","Orders","Qty","Revenue","Profit","Margin%"],
        rows.map(r => [r.product, r.category, r.total_orders, r.total_qty, fmtLKR(r.total_revenue), fmtLKR(r.profit), `${r.margin_pct}%`]),
        [{ label: "Total Revenue", value: fmtLKR(data?.total_revenue) }, { label: "Total Profit", value: fmtLKR(data?.total_profit) }]);
      toast({ title: "PDF exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }
  async function doExcel() {
    setExporting(true);
    try {
      await exportExcelSheets("ProductSales", [{
        name: "Product Sales", title: "Product Sales Report",
        headers: ["Product","Category","Orders","Qty","Revenue","Cost","Profit","Margin%"],
        rows: rows.map(r => [r.product, r.category, r.total_orders, r.total_qty, r.total_revenue, r.total_cost, r.profit, r.margin_pct]),
      }]);
      toast({ title: "Excel exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Product Sales Report" desc="Revenue, profit and margin breakdown by product" onRefresh={load} loading={loading}>
        <Select size="sm" w="130px" value={months} borderRadius="8px" onChange={e => setMonths(Number(e.target.value))}>
          <option value={3}>3 months</option><option value={6}>6 months</option>
          <option value={12}>12 months</option><option value={24}>24 months</option>
        </Select>
        <ExportBar onCsv={doCsv} onPdf={doPdf} onExcel={doExcel} loading={exporting} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={5}>
        <KpiCard label="Total Revenue" value={fmtLKR(data?.total_revenue || 0)} icon={FiDollarSign}   color="#38A169" {...theme} />
        <KpiCard label="Total Profit"  value={fmtLKR(data?.total_profit  || 0)} icon={FiTrendingUp}   color="#3F51B5" {...theme} />
        <KpiCard label="Total Orders"  value={fmtN(data?.total_orders    || 0)} icon={FiShoppingCart} color="#DD6B20" {...theme} />
        <KpiCard label="Total Qty"     value={fmtN(data?.total_qty       || 0)} icon={FiPackage}      color="#805AD5" {...theme} />
      </SimpleGrid>

      {top8.length > 0 && (
        <SectionCard title="Top Products by Revenue" mb={5}>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={top8} layout="vertical">
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false}
                tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}K` : v} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: axisColor }} axisLine={false} tickLine={false} width={100} />
              <RTooltip formatter={v => [`LKR ${v.toLocaleString()}`, "Revenue"]} />
              <Bar dataKey="revenue" name="Revenue" radius={[0, 3, 3, 0]} maxBarSize={16}>
                {top8.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </SectionCard>
      )}

      <SectionCard noPadding>
        <DataTable columns={cols} rows={rows} loading={loading} emptyMsg="No fulfilled orders in this period"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

function MonthlySalesReport({ theme }) {
  const [months, setMonths] = useState(12);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await reportsApi.revenueTrend(months); setData(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [months, toast]);
  useEffect(() => { load(); }, [load]);

  const chartData = data?.chart_data || [];
  const axisColor = theme.subColor;
  const gridColor = useColorModeValue("#E2E8F0", "#1E293B");

  const cols = [
    { label: "Month",        key: "month" },
    { label: "Revenue",     render: r => fmtLKR(r.revenue) },
    { label: "Cost",         render: r => fmtLKR(r.cost) },
    { label: "Profit",      render: r => <Text color="green.500" fontWeight="600">{fmtLKR(r.profit)}</Text> },
    { label: "Margin %",    render: r => fmtPct(r.margin) },
    { label: "Orders",       key: "orders" },
    { label: "Units",        render: r => fmtN(r.units) },
  ];

  async function doCsv() {
    exportCSV("MonthlySales", ["Month","Revenue","Cost","Profit","Margin%","Orders","Units"],
      chartData.map(r => [r.month, r.revenue, r.cost, r.profit, r.margin, r.orders, r.units]));
  }
  async function doPdf() {
    setExporting(true);
    try {
      await exportPDFTable("Monthly Sales Report",
        ["Month","Revenue","Cost","Profit","Margin%","Orders","Units"],
        chartData.map(r => [r.month, fmtLKR(r.revenue), fmtLKR(r.cost), fmtLKR(r.profit), `${r.margin}%`, r.orders, r.units]),
        [{ label: "Total Revenue", value: fmtLKR(data?.total_revenue) }, { label: "Net Profit", value: fmtLKR(data?.total_profit) }, { label: "Orders", value: fmtN(data?.total_orders) }]);
      toast({ title: "PDF exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }
  async function doExcel() {
    setExporting(true);
    try {
      await exportExcelSheets("MonthlySales", [{
        name: "Monthly Sales", title: "Monthly Sales Report",
        headers: ["Month","Revenue","Cost","Profit","Margin%","Orders","Units"],
        rows: chartData.map(r => [r.month, r.revenue, r.cost, r.profit, r.margin, r.orders, r.units]),
      }, {
        name: "By Category",
        headers: ["Category","Revenue","Units"],
        rows: (data?.by_category || []).map(c => [c.category, c.revenue, c.units]),
      }]);
      toast({ title: "Excel exported", status: "success", duration: 2000 });
    } finally { setExporting(false); }
  }

  return (
    <Box>
      <ReportHeader title="Monthly Sales Report" desc="Revenue, cost and profit trend across selected period" onRefresh={load} loading={loading}>
        <Select size="sm" w="130px" value={months} borderRadius="8px" onChange={e => setMonths(Number(e.target.value))}>
          <option value={3}>3 months</option><option value={6}>6 months</option>
          <option value={12}>12 months</option><option value={24}>24 months</option>
        </Select>
        <ExportBar onCsv={doCsv} onPdf={doPdf} onExcel={doExcel} loading={exporting} />
      </ReportHeader>
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={5}>
        <KpiCard label="Total Revenue" value={fmtLKR(data?.total_revenue || 0)} icon={FiDollarSign}   color="#38A169" {...theme} />
        <KpiCard label="Net Profit"    value={fmtLKR(data?.total_profit  || 0)} icon={FiTrendingUp}   color="#3F51B5" {...theme} />
        <KpiCard label="Total Orders"  value={fmtN(data?.total_orders    || 0)} icon={FiShoppingCart} color="#DD6B20" {...theme} />
        <KpiCard label="Best Month"    value={data?.best_month || "—"}           icon={FiStar}         color="#FF8F00" {...theme} />
      </SimpleGrid>

      {chartData.length > 0 && (
        <SectionCard title="Revenue vs Profit Trend" mb={5}>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#38A169" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#38A169" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#3F51B5" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3F51B5" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: axisColor }} axisLine={false} tickLine={false}
                tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}K` : v} />
              <RTooltip formatter={v => `LKR ${v.toLocaleString()}`} />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#38A169" strokeWidth={2.5} fill="url(#revGrad)" />
              <Area type="monotone" dataKey="profit"  name="Profit"  stroke="#3F51B5" strokeWidth={2.5} fill="url(#profitGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </SectionCard>
      )}

      <SectionCard noPadding>
        <DataTable columns={cols} rows={chartData} loading={loading} emptyMsg="No fulfilled orders in this period"
          subduedBg={theme.subduedBg} hoverBg={theme.hoverBg} subColor={theme.subColor} />
      </SectionCard>
    </Box>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function ReportsPage() {
  const cardBg      = useColorModeValue("white", "#1E293B");
  const borderColor = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg   = useColorModeValue("gray.50", "#0F172A");
  const hoverBg     = useColorModeValue("gray.50", "gray.750");
  const subColor    = useColorModeValue("gray.500", "gray.400");
  const tabBorder   = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");
  const textColor   = useColorModeValue("#1E293B", "white");

  const theme = { cardBg, borderColor, subduedBg, hoverBg, subColor };

  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="Reports"
        description="Operational reports covering inventory, production, suppliers, and sales"
      />

      <Tabs isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorder} flexWrap="wrap">
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiPackage}     mr={2} />Inventory</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiActivity}    mr={2} />Production</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiTruck}       mr={2} />Suppliers</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiTarget}      mr={2} />Predictions</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiShoppingCart} mr={2} />Sales</Tab>
        </TabList>

        <TabPanels>
          {/* ── Inventory ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab>Current Stock</Tab>
                <Tab>Stock Movement</Tab>
                <Tab>Low Stock</Tab>
                <Tab>Material Usage</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><CurrentStockReport   theme={theme} /></TabPanel>
                <TabPanel px={0}><StockMovementReport  theme={theme} /></TabPanel>
                <TabPanel px={0}><LowStockReport       theme={theme} /></TabPanel>
                <TabPanel px={0}><MaterialUsageReport  theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Production ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab>Production Summary</Tab>
                <Tab>Efficiency Report</Tab>
                <Tab>Batch Report</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><ProductionSummaryReport    theme={theme} /></TabPanel>
                <TabPanel px={0}><ProductionEfficiencyReport theme={theme} /></TabPanel>
                <TabPanel px={0}><BatchReport               theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Suppliers ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab>Performance Report</Tab>
                <Tab>Ranking Report</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><SupplierPerformanceReport theme={theme} /></TabPanel>
                <TabPanel px={0}><SupplierRankingReport     theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Predictions ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab>Demand Prediction</Tab>
                <Tab>Supply Prediction</Tab>
                <Tab>Accuracy Report</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><DemandPredictionReport   theme={theme} /></TabPanel>
                <TabPanel px={0}><SupplyPredictionReport   theme={theme} /></TabPanel>
                <TabPanel px={0}><PredictionAccuracyReport theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Sales ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab>Product Sales</Tab>
                <Tab>Monthly Sales</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><ProductSalesReport  theme={theme} /></TabPanel>
                <TabPanel px={0}><MonthlySalesReport  theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </VStack>
  );
}
