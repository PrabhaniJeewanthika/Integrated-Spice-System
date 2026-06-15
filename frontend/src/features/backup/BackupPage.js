import { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Flex, VStack, HStack, Text, Heading, Button, Select, Input,
  Textarea, Switch, FormLabel, FormControl, Badge, Icon, Spinner,
  Center, SimpleGrid, Progress, Divider, Tag,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  Modal, ModalOverlay, ModalContent, ModalHeader, ModalBody, ModalFooter,
  Alert, AlertIcon, AlertTitle, AlertDescription,
  Stat, StatLabel, StatNumber, StatHelpText,
  useToast, useColorModeValue, useDisclosure,
} from "@chakra-ui/react";
import {
  FiHardDrive, FiCloud, FiDownload, FiRefreshCw, FiTrash2,
  FiCheckCircle, FiXCircle, FiAlertTriangle, FiClock, FiUpload,
  FiDatabase, FiSettings, FiPlay, FiRotateCcw, FiShield, FiServer,
} from "react-icons/fi";
import { backupApi } from "../../api/backup";
import PageHeader from "../../components/PageHeader";
import SectionCard from "../../components/SectionCard";
import ConfirmDialog from "../../components/ConfirmDialog";

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtBytes = b => {
  if (!b) return "—";
  if (b >= 1073741824) return `${(b / 1073741824).toFixed(2)} GB`;
  if (b >= 1048576)    return `${(b / 1048576).toFixed(2)} MB`;
  if (b >= 1024)       return `${(b / 1024).toFixed(1)} KB`;
  return `${b} B`;
};
const fmtDate = d => d ? new Date(d).toLocaleString("en-GB") : "—";
const fmtSecs = s => s < 60 ? `${s}s` : `${(s / 60).toFixed(1)}m`;

// ── Sub-components ────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const map = { SUCCESS: "green", FAILED: "red", RUNNING: "blue", PENDING: "yellow" };
  return <Badge colorScheme={map[status] || "gray"} fontSize="10px">{status}</Badge>;
}

function StorageTag({ type }) {
  const map = { LOCAL: "gray", CLOUD: "blue", BOTH: "purple" };
  return <Tag size="sm" colorScheme={map[type] || "gray"}>{type}</Tag>;
}

function KpiCard({ label, value, icon: Ic, color, sub, cardBg, borderColor }) {
  return (
    <Box bg={cardBg} borderRadius="14px" p={4} boxShadow="sm"
      borderLeftWidth={4} borderLeftColor={color} borderWidth="1px" borderColor={borderColor}>
      <HStack justify="space-between">
        <Stat>
          <StatLabel color="gray.500" fontSize="xs" fontWeight="700">{label}</StatLabel>
          <StatNumber fontSize="xl" fontWeight="800">{value}</StatNumber>
          {sub && <StatHelpText mb={0} fontSize="xs">{sub}</StatHelpText>}
        </Stat>
        <Flex w={10} h={10} align="center" justify="center" bg={color + "22"} borderRadius="lg">
          <Icon as={Ic} color={color} boxSize={5} />
        </Flex>
      </HStack>
    </Box>
  );
}

// ── Backup history table ──────────────────────────────────────────────────────
function BackupTable({ rows, loading, onRestore, onDownload, onDelete, cardBg, borderColor, subduedBg }) {
  if (loading) return <Center py={8}><Spinner /></Center>;
  if (!rows.length) return (
    <Center py={10} color="gray.400"><Text fontSize="sm">No backup records found.</Text></Center>
  );
  return (
    <Box overflowX="auto">
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: subduedBg }}>
            {["#", "Type", "Status", "Storage", "Size", "Tables", "Duration", "Created", "Notes", "Actions"].map(h => (
              <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontSize: "11px", fontWeight: 700, color: "gray", whiteSpace: "nowrap" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.id} style={{ borderBottom: `1px solid ${borderColor}` }}>
              <td style={{ padding: "8px 12px", fontSize: "12px", color: "gray" }}>#{r.id}</td>
              <td style={{ padding: "8px 12px", fontSize: "12px" }}>
                <Badge colorScheme={r.backup_type === "MANUAL" ? "purple" : r.backup_type === "DAILY" ? "blue" : "teal"} fontSize="10px">
                  {r.backup_type}
                </Badge>
              </td>
              <td style={{ padding: "8px 12px" }}><StatusBadge status={r.status} /></td>
              <td style={{ padding: "8px 12px" }}><StorageTag type={r.storage_type} /></td>
              <td style={{ padding: "8px 12px", fontSize: "12px" }}>{r.file_size_kb}</td>
              <td style={{ padding: "8px 12px", fontSize: "12px" }}>{r.tables_count || "—"}</td>
              <td style={{ padding: "8px 12px", fontSize: "12px" }}>{r.duration_secs ? fmtSecs(r.duration_secs) : "—"}</td>
              <td style={{ padding: "8px 12px", fontSize: "11px", whiteSpace: "nowrap" }}>{fmtDate(r.created_at)}</td>
              <td style={{ padding: "8px 12px", fontSize: "11px", color: "gray", maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                title={r.notes}>{r.notes || "—"}</td>
              <td style={{ padding: "8px 12px" }}>
                <HStack spacing={1}>
                  {r.status === "SUCCESS" && r.file_available && (
                    <Button size="xs" leftIcon={<FiDownload />} colorScheme="blue" variant="ghost"
                      onClick={() => onDownload(r)}>DL</Button>
                  )}
                  {r.status === "SUCCESS" && (
                    <Button size="xs" leftIcon={<FiRotateCcw />} colorScheme="green" variant="ghost"
                      onClick={() => onRestore(r)}>Restore</Button>
                  )}
                  <Button size="xs" leftIcon={<FiTrash2 />} colorScheme="red" variant="ghost"
                    onClick={() => onDelete(r)}>Del</Button>
                </HStack>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
  );
}

// ── Restore confirmation modal ────────────────────────────────────────────────
function RestoreModal({ record, isOpen, onClose, onConfirm, loading }) {
  const [flush, setFlush] = useState(false);
  return (
    <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
      <ModalOverlay />
      <ModalContent borderRadius="16px">
        <ModalHeader fontSize="md">Restore Backup #{record?.id}</ModalHeader>
        <ModalBody>
          <Alert status="warning" borderRadius="10px" mb={4}>
            <AlertIcon />
            <Box>
              <AlertTitle fontSize="sm">This will overwrite current data</AlertTitle>
              <AlertDescription fontSize="xs">
                Restoring will load all records from the backup. Existing data may be overwritten.
              </AlertDescription>
            </Box>
          </Alert>
          <Box bg="gray.50" borderRadius="10px" p={3} mb={4} fontSize="12px">
            <Text><b>File:</b> {record?.filename}</Text>
            <Text><b>Created:</b> {fmtDate(record?.created_at)}</Text>
            <Text><b>Size:</b> {record?.file_size_kb}</Text>
            <Text><b>Tables:</b> {record?.tables_count}</Text>
          </Box>
          <FormControl display="flex" alignItems="center" gap={3}>
            <Switch id="flush-sw" colorScheme="red" isChecked={flush} onChange={e => setFlush(e.target.checked)} />
            <FormLabel htmlFor="flush-sw" mb={0} fontSize="sm" color="red.500">
              Flush database before restore <Text as="span" fontSize="xs" color="gray.500">(deletes ALL current rows first)</Text>
            </FormLabel>
          </FormControl>
        </ModalBody>
        <ModalFooter gap={2}>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button colorScheme="green" onClick={() => onConfirm(flush)} isLoading={loading}>
            Confirm Restore
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

// ── Shared hook for backup list ───────────────────────────────────────────────
function useBackups(type) {
  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await backupApi.list(type ? { type } : {});
      setRows(r.data);
    } catch { toast({ title: "Failed to load backups", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [type, toast]);

  useEffect(() => { load(); }, [load]);
  return { rows, loading, reload: load, setRows };
}

// ── BACKUP TABS ───────────────────────────────────────────────────────────────

function ScheduleSubTab({ type, theme }) {
  const [sched, setSched]     = useState(null);
  const [saving, setSaving]   = useState(false);
  const [running, setRunning] = useState(false);
  const { rows, loading, reload } = useBackups(type);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const [selRecord, setSelRecord] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const toast = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }

  const loadSched = useCallback(async () => {
    try { const r = await backupApi.getSchedule(); setSched(r.data); }
    catch { toast({ title: "Failed to load schedule", status: "error", duration: 2000 }); }
  }, [toast]);
  useEffect(() => { loadSched(); }, [loadSched]);

  const isDaily   = type === "DAILY";
  const label     = isDaily ? "Daily" : "Weekly";
  const enableKey = isDaily ? "daily_enabled" : "weekly_enabled";
  const timeKey   = isDaily ? "daily_time"    : "weekly_time";

  async function saveSched(patch) {
    setSaving(true);
    try {
      const r = await backupApi.updateSchedule({ ...sched, ...patch });
      setSched(r.data);
      toast({ title: "Schedule saved", status: "success", duration: 2000 });
    } catch { toast({ title: "Save failed", status: "error", duration: 2000 }); }
    finally { setSaving(false); }
  }

  async function runNow() {
    setRunning(true);
    try {
      await backupApi.create({ backup_type: type, storage_type: sched?.cloud_enabled ? "BOTH" : "LOCAL" });
      toast({ title: `${label} backup started`, status: "success", duration: 3000 });
      await reload();
    } catch { toast({ title: "Backup failed", status: "error", duration: 2000 }); }
    finally { setRunning(false); }
  }

  async function handleRestore(flush) {
    if (!selRecord) return;
    setRestoring(true);
    try {
      const r = await backupApi.restore(selRecord.id, { flush_first: flush });
      toast({ title: "Restore complete", description: r.data.logs?.join("\n"), status: "success", duration: 5000 });
      onClose();
    } catch (e) {
      toast({ title: "Restore failed", description: e.response?.data?.error, status: "error", duration: 5000 });
    } finally { setRestoring(false); }
  }

  async function handleDelete(r) {
    askConfirm(
      "Delete Backup",
      `Permanently delete backup #${r.id}? This cannot be undone.`,
      async () => {
        try { await backupApi.remove(r.id); await reload(); toast({ title: "Deleted", status: "info", duration: 2000 }); }
        catch { toast({ title: "Delete failed", status: "error", duration: 2000 }); }
      },
      "Delete",
      "red"
    );
  }

  return (
    <VStack spacing={5} align="stretch">
      {/* Schedule config card */}
      <SectionCard title={`${label} Backup Schedule`} action={
        <Button size="sm" leftIcon={<FiPlay />} colorScheme="green" isLoading={running}
          onClick={() => askConfirm(`Run ${label} Backup`, `Run a ${label.toLowerCase()} backup now?`, runNow, `Run ${label} Backup`, "green")}>
          Run {label} Backup Now
        </Button>
      }>
        {!sched ? <Center py={4}><Spinner /></Center> : (
          <VStack spacing={4} align="stretch">
            <FormControl display="flex" alignItems="center" gap={3}>
              <Switch colorScheme="green" isChecked={sched[enableKey]}
                onChange={e => saveSched({ [enableKey]: e.target.checked })} isDisabled={saving} />
              <FormLabel mb={0} fontSize="sm">Enable automatic {label.toLowerCase()} backup</FormLabel>
              {saving && <Spinner size="xs" />}
            </FormControl>

            <SimpleGrid columns={{ base: 1, md: isDaily ? 2 : 3 }} spacing={4}>
              <FormControl>
                <FormLabel fontSize="xs" fontWeight="700" color="gray.500">Backup Time</FormLabel>
                <Input type="time" size="sm" value={sched[timeKey] || "02:00"} borderRadius="8px"
                  onChange={e => setSched(s => ({ ...s, [timeKey]: e.target.value }))}
                  onBlur={() => saveSched({ [timeKey]: sched[timeKey] })} />
              </FormControl>

              {!isDaily && (
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="700" color="gray.500">Day of Week</FormLabel>
                  <Select size="sm" value={sched.weekly_day} borderRadius="8px"
                    onChange={e => saveSched({ weekly_day: e.target.value })}>
                    {["monday","tuesday","wednesday","thursday","friday","saturday","sunday"].map(d => (
                      <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                    ))}
                  </Select>
                </FormControl>
              )}

              <FormControl>
                <FormLabel fontSize="xs" fontWeight="700" color="gray.500">Retention (days)</FormLabel>
                <Input type="number" size="sm" value={sched.local_retention} borderRadius="8px" min={1} max={365}
                  onChange={e => setSched(s => ({ ...s, local_retention: Number(e.target.value) }))}
                  onBlur={() => saveSched({ local_retention: sched.local_retention })} />
              </FormControl>
            </SimpleGrid>

            <HStack>
              <FormControl display="flex" alignItems="center" gap={3}>
                <Switch colorScheme="blue" size="sm" isChecked={sched.include_media}
                  onChange={e => saveSched({ include_media: e.target.checked })} />
                <FormLabel mb={0} fontSize="sm">Include media files</FormLabel>
              </FormControl>
            </HStack>

            {sched[enableKey] && (
              <Alert status="info" borderRadius="10px" py={2} fontSize="12px">
                <AlertIcon boxSize={4} />
                Next {label.toLowerCase()} backup runs at <b>{sched[timeKey]}</b>
                {!isDaily && ` every ${sched.weekly_day}`}. Retention: {sched.local_retention} days.
              </Alert>
            )}
          </VStack>
        )}
      </SectionCard>

      {/* History */}
      <SectionCard title={`${label} Backup History`} action={<Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={reload} isLoading={loading}>Refresh</Button>} noPadding>
        <BackupTable rows={rows} loading={loading}
          onRestore={r => { setSelRecord(r); onOpen(); }}
          onDownload={r => backupApi.download(r.id, r.filename)}
          onDelete={handleDelete}
          {...theme} />
      </SectionCard>

      <RestoreModal record={selRecord} isOpen={isOpen} onClose={onClose}
        onConfirm={handleRestore} loading={restoring} />
      <ConfirmDialog
        isOpen={confirmDisc.isOpen}
        onClose={confirmDisc.onClose}
        onConfirm={runConfirm}
        title={confirmState?.title}
        body={confirmState?.body}
        confirmLabel={confirmState?.label}
        colorScheme={confirmState?.scheme}
        isLoading={running}
      />
    </VStack>
  );
}

function ManualBackupTab({ theme }) {
  const [form, setForm] = useState({ storage_type: "LOCAL", notes: "" });
  const [creating, setCreating] = useState(false);
  const { rows, loading, reload } = useBackups("MANUAL");
  const { isOpen, onOpen, onClose } = useDisclosure();
  const confirmDisc = useDisclosure();
  const [confirmState, setConfirmState] = useState(null);
  const [selRecord, setSelRecord] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const toast = useToast();

  function askConfirm(title, body, action, label = "Confirm", scheme = "green") {
    setConfirmState({ title, body, action, label, scheme });
    confirmDisc.onOpen();
  }
  function runConfirm() { confirmDisc.onClose(); confirmState?.action(); }

  async function handleCreate() {
    setCreating(true);
    try {
      await backupApi.create({ backup_type: "MANUAL", ...form });
      toast({ title: "Backup created successfully", status: "success", duration: 3000 });
      setForm(f => ({ ...f, notes: "" }));
      await reload();
    } catch { toast({ title: "Backup failed", status: "error", duration: 2000 }); }
    finally { setCreating(false); }
  }

  async function handleRestore(flush) {
    if (!selRecord) return;
    setRestoring(true);
    try {
      const r = await backupApi.restore(selRecord.id, { flush_first: flush });
      toast({ title: "Restore complete", description: r.data.logs?.join(" "), status: "success", duration: 5000 });
      onClose();
    } catch (e) {
      toast({ title: "Restore failed", description: e.response?.data?.error, status: "error", duration: 5000 });
    } finally { setRestoring(false); }
  }

  async function handleDelete(r) {
    askConfirm(
      "Delete Backup",
      `Permanently delete backup #${r.id}? This cannot be undone.`,
      async () => {
        try { await backupApi.remove(r.id); await reload(); toast({ title: "Deleted", status: "info", duration: 2000 }); }
        catch { toast({ title: "Delete failed", status: "error", duration: 2000 }); }
      },
      "Delete",
      "red"
    );
  }

  return (
    <VStack spacing={5} align="stretch">
      <SectionCard title="Create Manual Backup">
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4} mb={4}>
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="700" color="gray.500">Storage</FormLabel>
            <Select size="sm" borderRadius="8px" value={form.storage_type}
              onChange={e => setForm(f => ({ ...f, storage_type: e.target.value }))}>
              <option value="LOCAL">Local Only</option>
              <option value="CLOUD">Cloud Only</option>
              <option value="BOTH">Local + Cloud</option>
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="700" color="gray.500">Notes (optional)</FormLabel>
            <Input size="sm" borderRadius="8px" placeholder="e.g. before major update…"
              value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
          </FormControl>
        </SimpleGrid>
        <Alert status="info" borderRadius="10px" mb={4} py={2} fontSize="12px">
          <AlertIcon boxSize={4} />
          Backup includes: full database (JSON fixture) + media files. Average time: 5–30 seconds.
        </Alert>
        <Button colorScheme="blue" leftIcon={<FiDatabase />} isLoading={creating}
          onClick={() => askConfirm("Create Backup", `Create a manual ${form.storage_type.toLowerCase()} backup now?`, handleCreate, "Create Backup", "blue")}>
          Create Backup Now
        </Button>
      </SectionCard>

      <SectionCard title="Manual Backup History" action={<Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={reload} isLoading={loading}>Refresh</Button>} noPadding>
        <BackupTable rows={rows} loading={loading}
          onRestore={r => { setSelRecord(r); onOpen(); }}
          onDownload={r => backupApi.download(r.id, r.filename)}
          onDelete={handleDelete}
          {...theme} />
      </SectionCard>

      <RestoreModal record={selRecord} isOpen={isOpen} onClose={onClose}
        onConfirm={handleRestore} loading={restoring} />
      <ConfirmDialog
        isOpen={confirmDisc.isOpen}
        onClose={confirmDisc.onClose}
        onConfirm={runConfirm}
        title={confirmState?.title}
        body={confirmState?.body}
        confirmLabel={confirmState?.label}
        colorScheme={confirmState?.scheme}
        isLoading={creating}
      />
    </VStack>
  );
}

// ── RECOVERY TABS ─────────────────────────────────────────────────────────────

function RestoreTab({ theme }) {
  const [typeFilter, setTypeFilter] = useState("");
  const { rows, loading, reload } = useBackups(typeFilter || undefined);
  const { isOpen, onOpen, onClose } = useDisclosure();
  const [selRecord, setSelRecord] = useState(null);
  const [restoring, setRestoring] = useState(false);
  const [logs, setLogs] = useState([]);
  const toast = useToast();

  async function handleRestore(flush) {
    if (!selRecord) return;
    setRestoring(true);
    setLogs([]);
    try {
      const r = await backupApi.restore(selRecord.id, { flush_first: flush });
      setLogs(r.data.logs || []);
      toast({ title: "Restore successful", status: "success", duration: 5000 });
      onClose();
    } catch (e) {
      const msg = e.response?.data?.error || String(e);
      setLogs([`ERROR: ${msg}`]);
      toast({ title: "Restore failed", description: msg, status: "error", duration: 6000 });
    } finally { setRestoring(false); }
  }

  const successRows = rows.filter(r => r.status === "SUCCESS");

  return (
    <VStack spacing={5} align="stretch">
      <SectionCard title="Select a Backup to Restore" action={<HStack><Select size="sm" w="160px" borderRadius="8px" value={typeFilter} onChange={e => setTypeFilter(e.target.value)}><option value="">All Types</option><option value="MANUAL">Manual</option><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option></Select><Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={reload} isLoading={loading}>Refresh</Button></HStack>} noPadding>
        <BackupTable rows={successRows} loading={loading}
          onRestore={r => { setSelRecord(r); setLogs([]); onOpen(); }}
          onDownload={r => backupApi.download(r.id, r.filename)}
          onDelete={async r => {
            if (window.confirm(`Delete backup #${r.id}?`)) { await backupApi.remove(r.id); reload(); }
          }}
          {...theme} />
      </SectionCard>

      {logs.length > 0 && (
        <SectionCard title="Restore Log">
          <Box fontFamily="mono" fontSize="12px">
            {logs.map((l, i) => <Text key={i} color={l.startsWith("ERROR") ? "red.500" : undefined}>{l}</Text>)}
          </Box>
        </SectionCard>
      )}

      <RestoreModal record={selRecord} isOpen={isOpen} onClose={onClose}
        onConfirm={handleRestore} loading={restoring} />
    </VStack>
  );
}

function DisasterRecoveryTab({ theme }) {
  const [file, setFile]       = useState(null);
  const [flush, setFlush]     = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [logs, setLogs]       = useState([]);
  const [confirmed, setConfirmed] = useState(false);
  const fileRef = useRef(null);
  const toast   = useToast();

  async function handleRestore() {
    if (!file) { toast({ title: "Select a backup file first", status: "warning", duration: 2000 }); return; }
    if (!confirmed) { toast({ title: "Check the confirmation checkbox first", status: "warning", duration: 2000 }); return; }
    setRestoring(true);
    setLogs([]);
    try {
      const fd = new FormData();
      fd.append("backup_file", file);
      fd.append("flush_first", flush ? "true" : "false");
      const r = await backupApi.disasterRecover(fd);
      setLogs(r.data.logs || ["Restore completed."]);
      toast({ title: "Disaster recovery successful", status: "success", duration: 5000 });
    } catch (e) {
      const msg = e.response?.data?.error || String(e);
      setLogs([`ERROR: ${msg}`]);
      toast({ title: "Recovery failed", description: msg, status: "error", duration: 6000 });
    } finally { setRestoring(false); setConfirmed(false); }
  }

  return (
    <VStack spacing={5} align="stretch">
      <Alert status="error" borderRadius="14px">
        <AlertIcon />
        <Box>
          <AlertTitle fontSize="sm">Emergency Use Only</AlertTitle>
          <AlertDescription fontSize="xs">
            Disaster recovery overwrites the live database from an uploaded backup file.
            Use this only when the system database is lost or severely corrupted.
          </AlertDescription>
        </Box>
      </Alert>

      <SectionCard title="Upload Backup File">
        <VStack spacing={4} align="stretch">
          <Box border="2px dashed" borderColor="gray.300" borderRadius="12px" p={8} textAlign="center" cursor="pointer"
            onClick={() => fileRef.current?.click()}
            _hover={{ borderColor: "blue.400", bg: "blue.50" }} transition="all 0.2s">
            <Icon as={FiUpload} boxSize={8} color="gray.400" mb={2} />
            <Text fontSize="sm" color="gray.600">
              {file ? file.name : "Click to select backup file (.zip or .json)"}
            </Text>
            {file && <Text fontSize="11px" color="gray.400" mt={1}>{fmtBytes(file.size)}</Text>}
            <input ref={fileRef} type="file" accept=".zip,.json" hidden
              onChange={e => { setFile(e.target.files[0]); setLogs([]); }} />
          </Box>

          <FormControl display="flex" alignItems="center" gap={3}>
            <Switch id="flush-dr" colorScheme="red" isChecked={flush} onChange={e => setFlush(e.target.checked)} />
            <FormLabel htmlFor="flush-dr" mb={0} fontSize="sm" color="red.500">
              Flush database before restore <Text as="span" color="gray.500" fontSize="xs">(all current data deleted)</Text>
            </FormLabel>
          </FormControl>

          <FormControl display="flex" alignItems="center" gap={3}>
            <Switch id="confirm-dr" colorScheme="orange" isChecked={confirmed} onChange={e => setConfirmed(e.target.checked)} />
            <FormLabel htmlFor="confirm-dr" mb={0} fontSize="sm">
              I understand this will permanently modify the database
            </FormLabel>
          </FormControl>

          <Button colorScheme="red" leftIcon={<FiShield />}
            onClick={handleRestore} isLoading={restoring}
            isDisabled={!file || !confirmed}>
            Execute Disaster Recovery
          </Button>
        </VStack>
      </SectionCard>

      {logs.length > 0 && (
        <SectionCard title="Recovery Log">
          <Box fontFamily="mono" fontSize="12px">
            {logs.map((l, i) => <Text key={i} color={l.startsWith("ERROR") ? "red.500" : "green.500"}>{l}</Text>)}
          </Box>
        </SectionCard>
      )}
    </VStack>
  );
}

// ── STORAGE TABS ──────────────────────────────────────────────────────────────

function LocalStorageTab({ theme }) {
  const [stats, setStats]     = useState(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await backupApi.storageStats(); setStats(r.data); }
    catch { toast({ title: "Failed to load storage stats", status: "error", duration: 2000 }); }
    finally { setLoading(false); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const files = stats?.local_files || [];
  const usedPct = stats ? Math.min((stats.total_size / (stats.total_size + stats.disk_free)) * 100, 100) : 0;

  return (
    <VStack spacing={5} align="stretch">
      <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
        <KpiCard label="Local Backups"  value={stats?.local_count ?? "—"} icon={FiHardDrive}  color="#3F51B5" {...theme} />
        <KpiCard label="Total Used"     value={fmtBytes(stats?.total_size)} icon={FiDatabase}  color="#38A169" {...theme} />
        <KpiCard label="Disk Free"      value={fmtBytes(stats?.disk_free)}  icon={FiServer}    color="#38A169" {...theme} />
        <KpiCard label="Backup Dir"     value="Local" sub={stats?.backup_dir?.split("\\").pop() || "backups"}
          icon={FiHardDrive} color="#DD6B20" {...theme} />
      </SimpleGrid>

      <SectionCard title="Storage Usage" action={<Button size="sm" leftIcon={<FiRefreshCw />} variant="ghost" onClick={load} isLoading={loading}>Refresh</Button>}>
        <Text fontSize="xs" color="gray.500" mb={2}>Backup directory disk usage</Text>
        <Progress value={usedPct} colorScheme={usedPct > 80 ? "red" : usedPct > 60 ? "orange" : "green"}
          borderRadius="full" size="sm" mb={1} />
        <Text fontSize="11px" color="gray.500">{fmtBytes(stats?.total_size)} used of {fmtBytes((stats?.total_size || 0) + (stats?.disk_free || 0))}</Text>
        <Text fontSize="11px" color="gray.500" mt={0.5}>Directory: {stats?.backup_dir}</Text>
      </SectionCard>

      <SectionCard title={`Local Backup Files (${files.length})`} noPadding>
        {loading && !stats ? <Center py={8}><Spinner /></Center> : files.length === 0
          ? <Center py={10} color="gray.400"><Text fontSize="sm">No local backup files found.</Text></Center>
          : <Box overflowX="auto">
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: theme.subduedBg }}>
                    {["Filename", "Size", "Last Modified"].map(h => (
                      <th key={h} style={{ padding: "8px 12px", textAlign: "left", fontSize: "11px", fontWeight: 700 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {files.map(f => (
                    <tr key={f.filename} style={{ borderBottom: `1px solid ${theme.borderColor}` }}>
                      <td style={{ padding: "8px 12px", fontSize: "12px", fontFamily: "monospace" }}>{f.filename}</td>
                      <td style={{ padding: "8px 12px", fontSize: "12px" }}>{fmtBytes(f.size)}</td>
                      <td style={{ padding: "8px 12px", fontSize: "12px" }}>{fmtDate(f.modified)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
        }
      </SectionCard>
    </VStack>
  );
}

function CloudBackupTab({ theme }) {
  const [sched, setSched]     = useState(null);
  const [saving, setSaving]   = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const toast = useToast();

  const load = useCallback(async () => {
    try { const r = await backupApi.getSchedule(); setSched(r.data); }
    catch { toast({ title: "Failed to load", status: "error", duration: 2000 }); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  async function save(patch) {
    setSaving(true);
    try {
      const r = await backupApi.updateSchedule({ ...sched, ...patch });
      setSched(r.data);
      toast({ title: "Cloud settings saved", status: "success", duration: 2000 });
    } catch { toast({ title: "Save failed", status: "error", duration: 2000 }); }
    finally { setSaving(false); }
  }

  async function testConn() {
    setTesting(true);
    setTestResult(null);
    try {
      const r = await backupApi.cloudTest();
      setTestResult({ ok: r.data.ok, msg: r.data.msg });
    } catch (e) {
      setTestResult({ ok: false, msg: e.response?.data?.msg || "Connection failed" });
    } finally { setTesting(false); }
  }

  return (
    <VStack spacing={5} align="stretch">
      <SectionCard title="Cloud Storage Configuration" action={saving ? <Spinner size="sm" /> : undefined}>

        {!sched ? <Center py={4}><Spinner /></Center> : (
          <VStack spacing={4} align="stretch">
            <FormControl display="flex" alignItems="center" gap={3}>
              <Switch colorScheme="blue" isChecked={sched.cloud_enabled}
                onChange={e => save({ cloud_enabled: e.target.checked })} />
              <FormLabel mb={0} fontSize="sm">Enable cloud backup</FormLabel>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="xs" fontWeight="700" color="gray.500">Cloud Provider</FormLabel>
              <Select size="sm" borderRadius="8px" value={sched.cloud_provider}
                onChange={e => save({ cloud_provider: e.target.value })}>
                <option value="s3">Amazon S3</option>
                <option value="gdrive">Google Drive</option>
              </Select>
            </FormControl>

            <Divider />
            <Text fontWeight="600" fontSize="sm">AWS S3 Configuration</Text>
            <Alert status="info" borderRadius="10px" fontSize="12px" py={2}>
              <AlertIcon boxSize={4} />
              Set AWS credentials in your <b>.env</b> file:
              AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_STORAGE_BUCKET, AWS_S3_REGION.
              Then run <code>pip install boto3</code>.
            </Alert>

            <SimpleGrid columns={2} spacing={4}>
              <Box bg={theme.subduedBg} borderRadius="10px" p={3} fontSize="12px" fontFamily="mono">
                <Text fontWeight="700" mb={1}>Required .env keys:</Text>
                <Text>AWS_ACCESS_KEY_ID=&lt;key&gt;</Text>
                <Text>AWS_SECRET_ACCESS_KEY=&lt;secret&gt;</Text>
                <Text>AWS_STORAGE_BUCKET=&lt;bucket-name&gt;</Text>
                <Text>AWS_S3_REGION=ap-south-1</Text>
              </Box>
              <VStack justify="center" spacing={3}>
                <Button w="full" colorScheme="blue" variant="outline" leftIcon={<FiCloud />}
                  onClick={testConn} isLoading={testing}>
                  Test Cloud Connection
                </Button>
                {testResult && (
                  <Alert status={testResult.ok ? "success" : "error"} borderRadius="10px" py={2} fontSize="12px">
                    <AlertIcon boxSize={4} />
                    {testResult.msg}
                  </Alert>
                )}
              </VStack>
            </SimpleGrid>
          </VStack>
        )}
      </SectionCard>

      <SectionCard title="How Cloud Backup Works">
        <VStack align="stretch" spacing={2} fontSize="13px" color="gray.600">
          {[
            "1. Enable cloud backup above and select your provider (AWS S3).",
            "2. Set AWS credentials in backend/.env and restart the Django server.",
            "3. When creating a backup, choose 'Cloud Only' or 'Local + Cloud' storage.",
            "4. The backup ZIP is uploaded to your S3 bucket under the key: paradise-spices-backups/backup_*.zip",
            "5. Cloud backups are not deleted by the local retention policy — manage them in your S3 console.",
          ].map((t, i) => <Text key={i}>{t}</Text>)}
        </VStack>
      </SectionCard>
    </VStack>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function BackupPage() {
  const cardBg      = useColorModeValue("white", "#1E293B");
  const borderColor = useColorModeValue("rgba(0,0,0,0.06)", "rgba(255,255,255,0.05)");
  const subduedBg   = useColorModeValue("gray.50",  "#0F172A");
  const hoverBg     = useColorModeValue("gray.50",  "gray.750");
  const subColor    = useColorModeValue("gray.500", "gray.400");
  const tabBorder   = useColorModeValue("rgba(0,0,0,0.08)", "rgba(255,255,255,0.06)");

  const theme = { cardBg, borderColor, subduedBg, hoverBg, subColor };

  return (
    <VStack align="stretch" spacing={6}>
      <PageHeader
        title="Backup"
        description="Manage database snapshots, scheduled backups, and disaster recovery"
      />

      <Tabs isLazy variant="enclosed" colorScheme="blue">
        <TabList borderColor={tabBorder} flexWrap="wrap">
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiDatabase} mr={2} />Backup</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiRotateCcw} mr={2} />Recovery</Tab>
          <Tab fontWeight="600" fontSize="sm"><Icon as={FiHardDrive} mr={2} />Storage</Tab>
        </TabList>

        <TabPanels>
          {/* ── Backup ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab><Icon as={FiClock}    mr={1.5} />Daily Backup</Tab>
                <Tab><Icon as={FiSettings} mr={1.5} />Weekly Backup</Tab>
                <Tab><Icon as={FiPlay}     mr={1.5} />Manual Backup</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><ScheduleSubTab type="DAILY"  theme={theme} /></TabPanel>
                <TabPanel px={0}><ScheduleSubTab type="WEEKLY" theme={theme} /></TabPanel>
                <TabPanel px={0}><ManualBackupTab             theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Recovery ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab><Icon as={FiRotateCcw} mr={1.5} />Restore Backup</Tab>
                <Tab><Icon as={FiShield}    mr={1.5} />Disaster Recovery</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><RestoreTab         theme={theme} /></TabPanel>
                <TabPanel px={0}><DisasterRecoveryTab theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>

          {/* ── Storage ── */}
          <TabPanel px={0} pt={5}>
            <Tabs isLazy variant="soft-rounded" colorScheme="blue" size="sm">
              <TabList mb={5} flexWrap="wrap" gap={2}>
                <Tab><Icon as={FiHardDrive} mr={1.5} />Local Backup</Tab>
                <Tab><Icon as={FiCloud}     mr={1.5} />Cloud Backup</Tab>
              </TabList>
              <TabPanels>
                <TabPanel px={0}><LocalStorageTab theme={theme} /></TabPanel>
                <TabPanel px={0}><CloudBackupTab  theme={theme} /></TabPanel>
              </TabPanels>
            </Tabs>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </VStack>
  );
}
