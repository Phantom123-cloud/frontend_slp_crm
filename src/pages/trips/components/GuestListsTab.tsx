import React, { useState, useRef, useCallback } from "react";
import {
  Button,
  Modal,
  Select,
  Upload,
  Table,
  Tabs,
  Tag,
  Space,
  Typography,
  Alert,
  Statistic,
  Row,
  Col,
  Divider,
  message,
  Tooltip,
  Dropdown,
  Popconfirm,
} from "antd";
import {
  UploadOutlined,
  ImportOutlined,
  DeleteOutlined,
  DownloadOutlined,
  HistoryOutlined,
  ArrowRightOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { guestListsApi } from "../../../api/guestLists";
import { useAnyPermission, usePermission } from "../../../hooks/usePermission";
import dayjs from "dayjs";
import { venueLabel } from "../../../utils/venueLabel";

const { Text } = Typography;
const { Option } = Select;

// ────────────────────────────────────────────────────────────────────────────
// Вспомогательные функции
// ────────────────────────────────────────────────────────────────────────────

/** Скачивает строку как текстовый файл */
function downloadTextFile(content: string, filename: string) {
  const blob = new Blob(["\uFEFF" + content], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Заголовки и маппинг полей гостя */
const GUEST_HEADERS = [
  "ФИО",
  "№ купона",
  "Телефон",
  "Тел. 2",
  "Тел. 3",
  "Гости",
  "Пары",
  "Паспорт",
  "Возраст",
  "Вместо",
  "ФИО Гостя",
  "Тел. Гостя",
  "Статус",
  "Причина",
  "Заметки",
  "През. №",
  "Время",
];
function guestToRow(g: any): (string | number)[] {
  return [
    g.fullName ?? "",
    g.couponNumber ?? "",
    g.phone ?? "",
    g.phone2 ?? "",
    g.phone3 ?? "",
    g.guestsCount ?? "",
    g.pairsCount ?? "",
    g.passportCount ?? "",
    g.age ?? "",
    g.insteadOf ?? "",
    g.guestFullName ?? "",
    g.guestPhone ?? "",
    g.leftStatus ?? "",
    g.leftReason ?? "",
    g.notes ?? "",
    g.presentationNumber ?? "",
    g.time ?? "",
  ];
}

/** Скачивает гостей как Excel .xlsx */
function downloadExcel(guests: any[], baseName: string) {
  const data = [GUEST_HEADERS, ...guests.map(guestToRow)];
  const ws = XLSX.utils.aoa_to_sheet(data);
  // Ширина колонок
  ws["!cols"] = [
    20, 12, 14, 12, 12, 7, 7, 8, 7, 10, 20, 14, 10, 16, 20, 8, 8,
  ].map((w) => ({ wch: w }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Гости");
  XLSX.writeFile(wb, `${baseName}.xlsx`);
}

/** Форматирует заголовок списка: адрес + дата + имя файла */
function formatListTitle(gl: any): string {
  const datePresentations: any[] = gl.datePresentations ?? [];
  const venue = datePresentations[0]?.venue;
  const dateStr = dayjs(gl.date).format("DD.MM.YYYY");
  const parts: string[] = [];
  if (venue?.address) parts.push(venue.address);
  if (venue?.venueName) parts.push(venue.venueName);
  parts.push(dateStr);
  parts.push(gl.fileName);
  return parts.join(" • ");
}

// ────────────────────────────────────────────────────────────────────────────
// Основной компонент
// ────────────────────────────────────────────────────────────────────────────

interface Props {
  tripId: string;
}

const GuestListsTab: React.FC<Props> = ({ tripId }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const canCreate = usePermission("guest_lists.create");
  const canDelete = usePermission("guest_lists.delete");
  const canViewHistory = useAnyPermission([
    "guest_lists.view-all",
    "guest_lists.view-person",
  ]);

  // ── Состояние ────────────────────────────────────────────────────────────
  const [activeSubTab, setActiveSubTab] = useState("all");
  const [guestLists, setGuestLists] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Удаление по файлу из таблицы списков
  const deleteByFileRef = useRef<HTMLInputElement>(null);
  const [deleteByFileRowId, setDeleteByFileRowId] = useState<string | null>(
    null,
  );
  const [deleteByFileLoading, setDeleteByFileLoading] = useState(false);

  // Внести из файла из таблицы списков
  const updateFromFileRef = useRef<HTMLInputElement>(null);
  const [updateFromFileRowId, setUpdateFromFileRowId] = useState<string | null>(
    null,
  );
  const [updateFromFileLoading, setUpdateFromFileLoading] = useState(false);

  const downloadUpdateSample = () => {
    const header =
      "ФИО;№купона;Телефон;Тел.2;Тел.3;Гости;Пары;Паспорт;Возраст;Вместо;ФИО Гостя;Тел.Гостя;Статус;Причина;Смс;Заметки;Презентация№;Время";
    const row = "Иванов Иван Иванович;;+380991234567;;;2;1;0;35;;;;;;; ;;";
    downloadTextFile([header, row].join("\n"), "пример_внести_файлом.csv");
  };

  const handleUpdateFromFileRow = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file || !updateFromFileRowId) return;
    setUpdateFromFileLoading(true);
    try {
      const result = await guestListsApi.updateFromFile(
        updateFromFileRowId,
        file,
      );
      const parts: string[] = [];
      if (result.updated > 0) parts.push(`обновлено ${result.updated}`);
      if (result.created > 0) parts.push(`добавлено ${result.created}`);
      const summary = parts.length > 0 ? parts.join(", ") : "изменений нет";
      message.success(`Файл обработан: ${summary} (всего в файле: ${result.totalInFile})`);
      loadAll();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Ошибка при обновлении по файлу";
      message.error(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setUpdateFromFileLoading(false);
      setUpdateFromFileRowId(null);
      if (updateFromFileRef.current) updateFromFileRef.current.value = "";
    }
  };

  const handleDeleteByFileRow = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file || !deleteByFileRowId) return;
    setDeleteByFileLoading(true);
    try {
      const result = await guestListsApi.deleteByFile(deleteByFileRowId, file);
      message.success(
        `Удалено ${result.deletedCount} из ${result.totalInFile} номеров`,
      );
      loadAll();
    } catch {
      message.error("Ошибка при удалении по файлу");
    } finally {
      setDeleteByFileLoading(false);
      setDeleteByFileRowId(null);
      if (deleteByFileRef.current) deleteByFileRef.current.value = "";
    }
  };

  // Импорт
  const [importOpen, setImportOpen] = useState(false);
  const [importDate, setImportDate] = useState<string | undefined>();
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [availableDates, setAvailableDates] = useState<any[]>([]);
  const [datesLoading, setDatesLoading] = useState(false);

  // ── Загрузка ─────────────────────────────────────────────────────────────
  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lists, logsData] = await Promise.all([
        guestListsApi.getAll(tripId),
        guestListsApi.getLogs(tripId),
      ]);
      setGuestLists(lists);
      setLogs(logsData);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadDates = useCallback(async () => {
    setDatesLoading(true);
    try {
      const dates = await guestListsApi.getDates(tripId);
      setAvailableDates(dates);
    } finally {
      setDatesLoading(false);
    }
  }, [tripId]);

  // ── Импорт ───────────────────────────────────────────────────────────────
  const openImportModal = () => {
    setImportOpen(true);
    loadDates();
  };

  const handleImport = async () => {
    if (!importFile) {
      message.warning("Выберите CSV файл");
      return;
    }
    if (!importDate) {
      message.warning("Выберите дату");
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      const result = await guestListsApi.import(tripId, importFile, importDate);
      setImportResult(result);
      const dupMsg =
        result.duplicatesCount > 0 ? `, дублей: ${result.duplicatesCount}` : "";
      message.success(
        `Импортировано: ${result.importedCount}, отклонено: ${result.failedCount}${dupMsg}`,
      );
      loadAll();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "Ошибка импорта");
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadErrors = () => {
    if (!importResult?.errorCsv) return;
    const base = importFile?.name?.replace(/\.csv$/i, "") || "import";
    downloadTextFile(importResult.errorCsv, `${base}_errors.csv`);
  };

  const resetImport = () => {
    setImportOpen(false);
    setImportDate(undefined);
    setImportFile(null);
    setImportResult(null);
  };

  // ── Скачивание данных списка ─────────────────────────────────────────────
  const getBaseName = (r: any) => {
    const datePresentations: any[] = r.datePresentations ?? [];
    const venue = datePresentations[0]?.venue;
    const venuePart = venue?.venueName || venue?.address || "список";
    const dateStr = dayjs(r.date).format("DD.MM.YYYY");
    return `${venuePart}_${dateStr}`;
  };

  const handleDownloadCsv = async (r: any) => {
    try {
      const detail = await guestListsApi.getById(r.id);
      const guests: any[] = detail.guests ?? [];
      const rows = guests.map((g: any) =>
        guestToRow(g)
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(";"),
      );
      const csv = [GUEST_HEADERS.join(";"), ...rows].join("\n");
      downloadTextFile(csv, `${getBaseName(r)}.csv`);
    } catch {
      message.error("Ошибка скачивания");
    }
  };

  const handleDownloadXlsx = async (r: any) => {
    try {
      const detail = await guestListsApi.getById(r.id);
      downloadExcel(detail.guests ?? [], getBaseName(r));
    } catch {
      message.error("Ошибка скачивания");
    }
  };

  // ── Колонки таблицы списков ───────────────────────────────────────────────
  const listsColumns = [
    {
      title: "Список",
      key: "title",
      render: (_: any, r: any) => {
        const datePresentations: any[] = r.datePresentations ?? [];
        const venue = datePresentations[0]?.venue;
        const dateStr = dayjs(r.date).format("DD.MM.YYYY");
        // Город • название площадки (или адрес)
        const venuePart = venueLabel(venue);
        // Все времена презентаций
        const times = datePresentations
          .map((p: any) => p.time)
          .filter(Boolean)
          .join(", ");

        return (
          <div>
            <div style={{ fontWeight: 500 }}>
              {[venuePart, dateStr, times].filter(Boolean).join(" • ")}
            </div>
          </div>
        );
      },
    },
    {
      title: "Дата импорта",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 130,
      render: (v: string) => dayjs(v).format("DD.MM.YY HH:mm"),
    },
    {
      title: "Кто",
      key: "createdBy",
      width: 120,
      render: (_: any, r: any) =>
        r.createdBy ? `${r.createdBy.lastName} ${r.createdBy.firstName}` : "—",
    },
    {
      title: "",
      key: "actions",
      width: 280,
      render: (_: any, r: any) => (
        <Space size={4}>
          <Dropdown
            menu={{
              items: [
                {
                  key: "csv",
                  icon: <DownloadOutlined />,
                  label: "Скачать CSV",
                  onClick: () => handleDownloadCsv(r),
                },
                {
                  key: "xlsx",
                  icon: <DownloadOutlined />,
                  label: "Скачать Excel",
                  onClick: () => handleDownloadXlsx(r),
                },
              ],
            }}
            trigger={["click"]}
          >
            <Button size="small" icon={<DownloadOutlined />} />
          </Dropdown>
          {canCreate && (
            <Popconfirm
              title="Внести данные из файла"
              description={
                <span>
                  Загрузите CSV с данными гостей.{" "}
                  <Typography.Link onClick={downloadUpdateSample}>
                    Скачать пример
                  </Typography.Link>
                </span>
              }
              okText="Выбрать файл"
              cancelText="Отмена"
              onConfirm={() => {
                setUpdateFromFileRowId(r.id);
                updateFromFileRef.current?.click();
              }}
            >
              <Button
                size="small"
                icon={<UploadOutlined />}
                loading={updateFromFileLoading && updateFromFileRowId === r.id}
              >
                Внести файлом
              </Button>
            </Popconfirm>
          )}
          {canDelete && (
            <Popconfirm
              title="Удаление по файлу"
              description="Загрузите файл с номерами телефонов — найденные записи будут удалены из списка."
              okText="Выбрать файл"
              cancelText="Отмена"
              onConfirm={() => {
                setDeleteByFileRowId(r.id);
                deleteByFileRef.current?.click();
              }}
            >
              <Button
                size="small"
                icon={<DeleteOutlined />}
                danger
                loading={deleteByFileLoading && deleteByFileRowId === r.id}
              >
                Удалить файлом
              </Button>
            </Popconfirm>
          )}
          <Button
            size="small"
            icon={<ArrowRightOutlined />}
            type="primary"
            ghost
            onClick={() => navigate(`/trips/${tripId}/guest-lists/${r.id}`)}
          >
            Открыть
          </Button>
        </Space>
      ),
    },
  ];

  // ── Колонки истории ───────────────────────────────────────────────────────
  const logsColumns = [
    {
      title: "Дата",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 130,
      render: (v: string) => dayjs(v).format("DD.MM.YY HH:mm"),
    },
    {
      title: "Действие",
      dataIndex: "action",
      key: "action",
      width: 140,
      render: (v: string) => (
        <Tag
          color={
            v === "IMPORT"
              ? "blue"
              : v === "UPDATE_FROM_FILE"
                ? "green"
                : "orange"
          }
        >
          {v === "IMPORT"
            ? "Импорт"
            : v === "UPDATE_FROM_FILE"
              ? "Обновление по файлу"
              : "Удаление по файлу"}
        </Tag>
      ),
    },
    {
      title: "Файл",
      dataIndex: "fileName",
      key: "fileName",
    },
    {
      title: "Всего",
      dataIndex: "totalCount",
      key: "totalCount",
      width: 70,
    },
    {
      title: "Успешно",
      dataIndex: "importedCount",
      key: "importedCount",
      width: 80,
      render: (v: number) => <Text style={{ color: "#52c41a" }}>{v}</Text>,
    },
    {
      title: "Откл.",
      dataIndex: "failedCount",
      key: "failedCount",
      width: 70,
      render: (v: number) => (
        <Text style={{ color: v ? "#ff4d4f" : undefined }}>{v}</Text>
      ),
    },
    {
      title: "Дубл.",
      dataIndex: "duplicatesCount",
      key: "duplicatesCount",
      width: 70,
      render: (v: number) => (
        <Text style={{ color: v ? "#faad14" : undefined }}>{v || 0}</Text>
      ),
    },
    {
      title: "Список",
      key: "guestList",
      render: (_: any, r: any) =>
        r.guestList ? (
          <Button
            type="link"
            style={{ padding: 0 }}
            onClick={() =>
              navigate(`/trips/${tripId}/guest-lists/${r.guestList.id}`)
            }
          >
            {r.guestList.fileName}
          </Button>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Кто",
      key: "createdBy",
      width: 120,
      render: (_: any, r: any) =>
        r.createdBy ? `${r.createdBy.lastName} ${r.createdBy.firstName}` : "—",
    },
  ];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* Скрытые inputs для файловых операций */}
      <input
        ref={deleteByFileRef}
        type="file"
        accept=".txt,.csv"
        style={{ display: "none" }}
        onChange={handleDeleteByFileRow}
      />
      <input
        ref={updateFromFileRef}
        type="file"
        accept=".csv"
        style={{ display: "none" }}
        onChange={handleUpdateFromFileRow}
      />
      <Tabs
        activeKey={activeSubTab}
        onChange={setActiveSubTab}
        tabBarExtraContent={
          activeSubTab !== "history" &&
          canCreate && (
            <Button
              type="primary"
              icon={<ImportOutlined />}
              onClick={openImportModal}
            >
              Создать список
            </Button>
          )
        }
        items={
          [
            {
              key: "all",
              label: "Списки",
              children: (
                <Table
                  scroll={{ x: "max-content" }}
                  columns={listsColumns}
                  dataSource={guestLists}
                  rowKey="id"
                  loading={loading}
                  size="small"
                  pagination={{ pageSize: 20, showSizeChanger: false }}
                  locale={{ emptyText: "Нет списков гостей" }}
                />
              ),
            },
            canViewHistory && {
              key: "history",
              label: (
                <Space>
                  <HistoryOutlined />
                  История
                </Space>
              ),
              children: (
                <Table
                  scroll={{ x: "max-content" }}
                  columns={logsColumns}
                  dataSource={logs}
                  rowKey="id"
                  loading={loading}
                  size="small"
                  pagination={{ pageSize: 20, showSizeChanger: false }}
                  locale={{ emptyText: "История пуста" }}
                />
              ),
            },
          ].filter(Boolean) as any[]
        }
      />

      {/* ── Модалка импорта ─────────────────────────────────────────────── */}
      <Modal
        open={importOpen}
        title="Импорт списка гостей"
        onCancel={resetImport}
        footer={
          importResult ? (
            <Space>
              {importResult.errorCsv && (
                <Button
                  icon={<DownloadOutlined />}
                  onClick={handleDownloadErrors}
                >
                  Скачать ошибки ({importResult.failedCount})
                </Button>
              )}
              <Button type="primary" onClick={resetImport}>
                Закрыть
              </Button>
            </Space>
          ) : (
            <Space>
              <Button onClick={resetImport}>Отмена</Button>
              <Button
                type="primary"
                icon={<ImportOutlined />}
                loading={importing}
                onClick={handleImport}
                disabled={!importFile || !importDate}
              >
                Импортировать
              </Button>
            </Space>
          )
        }
        width={520}
      >
        {importResult ? (
          // ── Результат импорта ──────────────────────────────────────────
          <>
            <Row gutter={16} style={{ marginBottom: 16 }}>
              <Col span={6}>
                <Statistic
                  title="Всего строк"
                  value={importResult.totalCount}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="Импортировано"
                  value={importResult.importedCount}
                  valueStyle={{ color: "#52c41a" }}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="Отклонено"
                  value={importResult.failedCount}
                  valueStyle={{
                    color: importResult.failedCount ? "#ff4d4f" : undefined,
                  }}
                />
              </Col>
              <Col span={6}>
                <Statistic
                  title="Дублей"
                  value={importResult.duplicatesCount ?? 0}
                  valueStyle={{
                    color:
                      (importResult.duplicatesCount ?? 0) > 0
                        ? "#faad14"
                        : undefined,
                  }}
                />
              </Col>
            </Row>
            {importResult.duplicatesCount > 0 && (
              <Alert
                type="warning"
                message={`${importResult.duplicatesCount} дублирующихся номеров пропущены`}
                style={{ marginBottom: 8 }}
                showIcon
              />
            )}
            {importResult.errorCsv && (
              <Alert
                type="warning"
                message={`${importResult.failedCount} строк не прошли валидацию. Скачайте файл с ошибками.`}
                showIcon
              />
            )}
          </>
        ) : (
          // ── Форма импорта ──────────────────────────────────────────────
          <>
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 6, fontWeight: 500 }}>
                Дата презентации *
              </div>
              <Select
                placeholder="Выберите дату"
                style={{ width: "100%" }}
                loading={datesLoading}
                value={importDate}
                onChange={setImportDate}
              >
                {[...availableDates]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((d: any) => {
                    const presNums = d.presentations
                      .sort((a: any, b: any) => a.number - b.number)
                      .map((p: any) => `#${p.number} ${p.time}`)
                      .join(", ");
                    return (
                      <Option key={d.date} value={d.date}>
                        {dayjs(d.date).format("DD.MM.YYYY")}
                        {presNums ? ` — ${presNums}` : ""}
                      </Option>
                    );
                  })}
              </Select>
              <Text type="secondary" style={{ fontSize: 12 }}>
                В файле должны быть только строки с этой датой и временем
                существующих презентаций
              </Text>
            </div>

            <div
              style={{
                marginBottom: 8,
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <span style={{ fontWeight: 500 }}>CSV файл *</span>
              <Button
                type="link"
                size="small"
                icon={<DownloadOutlined />}
                style={{ padding: 0 }}
                onClick={() => {
                  downloadTextFile(
                    "ФИО;Телефон;Дата;Время",
                    "пример_импорта.csv",
                  );
                }}
              >
                Скачать пример
              </Button>
              <Button
                type="link"
                size="small"
                icon={<DownloadOutlined />}
                style={{ padding: 0 }}
                onClick={() => {
                  downloadTextFile(
                    GUEST_HEADERS.join(";"),
                    "полная_шапка_импорта.csv",
                  );
                }}
              >
                В Скачать полную шапку
              </Button>
            </div>
            <Upload
              beforeUpload={(file) => {
                setImportFile(file);
                return false;
              }}
              onRemove={() => setImportFile(null)}
              accept=".csv"
              maxCount={1}
              fileList={
                importFile
                  ? [{ uid: "1", name: importFile.name, status: "done" }]
                  : []
              }
            >
              <Button icon={<UploadOutlined />}>Выбрать файл (.csv)</Button>
            </Upload>

            <div style={{ marginTop: 12 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Формат: ФИО, Телефон, Дата, Время (или полный формат с 18
                колонками)
                <br />
                Лимит: 2000 строк · Дубли по телефону пропускаются автоматически
              </Text>
            </div>
          </>
        )}
      </Modal>
    </>
  );
};

export default GuestListsTab;
