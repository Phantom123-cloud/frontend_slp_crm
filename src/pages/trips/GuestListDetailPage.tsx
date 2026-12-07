import React, { useState, useCallback, useRef, useMemo } from "react";
import {
  Button,
  Table,
  Typography,
  Space,
  Input,
  Select,
  Form,
  Modal,
  InputNumber,
  Popconfirm,
  message,
  Tag,
  Tooltip,
  Row,
  Col,
  theme,
} from "antd";
import {
  ArrowLeftOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  PlusOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { useParams, useNavigate } from "react-router-dom";
import { guestListsApi } from "../../api/guestLists";
import { usePermission } from "../../hooks/usePermission";
import dayjs from "dayjs";

const { Text, Title } = Typography;
const { Option } = Select;

// ────────────────────────────────────────────────────────────────────────────
// Справочники
// ────────────────────────────────────────────────────────────────────────────

const LEFT_STATUS_OPTIONS = ["не пустили", "ушел"];

const LEFT_REASON_OPTIONS = [
  "Пьяные",
  "Агрессивные",
  "Молодые/Старые",
  "Заболевшие",
  "Очень опоздали",
  "Нет места",
  "Нет времени",
  "Не интересно",
  "С ребенком",
  "Уже был",
  "Нет причины",
  "Др причины",
  "Бомж",
  "Был 3+ раза",
  "Пришел за подарком",
];

// ────────────────────────────────────────────────────────────────────────────
// Модалка редактирования гостя
// ────────────────────────────────────────────────────────────────────────────

interface EditModalProps {
  record: any;       // пустой объект {} при создании
  isNew?: boolean;   // true — режим ручного добавления
  datePresentations: any[];
  onSave: (values: any) => Promise<void>;
  onClose: () => void;
}

const EditModal: React.FC<EditModalProps> = ({ record, isNew, datePresentations, onSave, onClose }) => {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [presNumber, setPresNumber] = useState<number | null>(record.presentationNumber ?? null);

  const handlePresNumberChange = (val: number | null) => {
    setPresNumber(val);
    // Автоматически проставляем время из презентации
    if (val) {
      const pres = datePresentations.find((p: any) => p.number === val);
      if (pres) {
        form.setFieldValue("time", pres.time);
      }
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await onSave(values);
    } catch {
      // ошибка валидации формы
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={isNew ? "Внести гостя вручную" : `Редактировать: ${record.fullName || record.phone}`}
      onCancel={onClose}
      width={700}
      footer={
        <Space>
          <Button onClick={onClose}>Отмена</Button>
          <Button type="primary" loading={saving} onClick={handleSave}>
            Сохранить
          </Button>
        </Space>
      }
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          fullName: record.fullName || "",
          couponNumber: record.couponNumber || "",
          phone: record.phone || "",
          phone2: record.phone2 || "",
          phone3: record.phone3 || "",
          guestsCount: record.guestsCount ?? null,
          pairsCount: record.pairsCount ?? null,
          passportCount: record.passportCount ?? null,
          age: record.age ?? null,
          insteadOf: record.insteadOf || "",
          guestFullName: record.guestFullName || "",
          guestPhone: record.guestPhone || "",
          leftStatus: record.leftStatus || null,
          leftReason: record.leftReason || null,
          notes: record.notes || "",
          presentationNumber: record.presentationNumber ?? null,
          time: record.time || "",
        }}
      >
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="ФИО" name="fullName">
              <Input placeholder="ФИО гостя" />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item label="№ купона" name="couponNumber">
              <Input placeholder="1в, 2т..." />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item label="Возраст" name="age">
              <InputNumber style={{ width: "100%" }} min={0} max={150} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col span={8}>
            <Form.Item label="Телефон" name="phone">
              <Input placeholder="Телефон 1" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item label="Телефон 2" name="phone2">
              <Input placeholder="Телефон 2" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item label="Телефон 3" name="phone3">
              <Input placeholder="Телефон 3" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col span={6}>
            <Form.Item label="Гости" name="guestsCount">
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item label="Пары" name="pairsCount">
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item label="Паспорт" name="passportCount">
              <InputNumber style={{ width: "100%" }} min={0} />
            </Form.Item>
          </Col>
          <Col span={6}>
            <Form.Item label="Вместо" name="insteadOf">
              <Input placeholder="Вместо" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item label="ФИО Гостя" name="guestFullName">
              <Input placeholder="ФИО сопровождающего" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Телефон Гостя" name="guestPhone">
              <Input placeholder="Телефон сопровождающего" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col span={8}>
            <Form.Item label="Ушедшие/Невпущенные" name="leftStatus">
              <Select allowClear placeholder="Выберите статус">
                {LEFT_STATUS_OPTIONS.map((s) => (
                  <Option key={s} value={s}>{s}</Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col span={16}>
            <Form.Item label="Причина" name="leftReason">
              <Select allowClear placeholder="Причина">
                {LEFT_REASON_OPTIONS.map((r) => (
                  <Option key={r} value={r}>{r}</Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          label="Заметки"
          name="notes"
          rules={[{ max: 150, message: "Максимум 150 символов" }]}
        >
          <Input.TextArea rows={2} maxLength={150} showCount placeholder="Заметки" />
        </Form.Item>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              label="Презентация №"
              name="presentationNumber"
              rules={[{ required: true, message: "Выберите презентацию" }]}
            >
              <Select
                placeholder="Номер презентации"
                onChange={handlePresNumberChange}
              >
                {datePresentations.map((p: any) => (
                  <Option key={p.number} value={p.number}>
                    №{p.number} — {p.time} ({p.name})
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item label="Время" name="time">
              <Input placeholder="HH:MM" />
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Modal>
  );
};


// ────────────────────────────────────────────────────────────────────────────
// Основная страница
// ────────────────────────────────────────────────────────────────────────────

const GuestListDetailPage: React.FC = () => {
  const { tripId, glId } = useParams<{ tripId: string; glId: string }>();
  const navigate = useNavigate();
  const { token } = theme.useToken();

  // ── Стили статистической таблицы (зависят от темы) ───────────────────────
  const thStyle: React.CSSProperties = {
    padding: "4px 10px",
    border: `1px solid ${token.colorBorderSecondary}`,
    background: token.colorFillAlter,
    fontWeight: 600,
    textAlign: "center",
    whiteSpace: "nowrap",
  };
  const tdStyle: React.CSSProperties = {
    padding: "4px 10px",
    border: `1px solid ${token.colorBorderSecondary}`,
    textAlign: "center",
    whiteSpace: "nowrap",
  };
  const tdLabelStyle: React.CSSProperties = {
    padding: "4px 12px",
    border: `1px solid ${token.colorBorderSecondary}`,
    color: "#fff",
    fontWeight: 600,
    whiteSpace: "nowrap",
  };

  const [guestList, setGuestList] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editRecord, setEditRecord] = useState<any | null>(null);
  const [addManualOpen, setAddManualOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const deleteFileRef = useRef<HTMLInputElement>(null);
  const [deleteByFileLoading, setDeleteByFileLoading] = useState(false);
  const updateFileRef = useRef<HTMLInputElement>(null);
  const [updateFromFileLoading, setUpdateFromFileLoading] = useState(false);
  const [notFoundRecords, setNotFoundRecords] = useState<{ phone: string; fullName: string }[]>([]);
  const [notFoundModalOpen, setNotFoundModalOpen] = useState(false);

  const load = useCallback(async () => {
    if (!glId) return;
    setLoading(true);
    try {
      const data = await guestListsApi.getById(glId);
      setGuestList(data);
    } finally {
      setLoading(false);
    }
  }, [glId]);

  React.useEffect(() => { load(); }, [load]);

  // ── Поиск по ФИО / телефону ──────────────────────────────────────────────
  const filteredGuests = useMemo(() => {
    if (!guestList?.guests) return [];
    const q = searchText.toLowerCase().trim();
    if (!q) return guestList.guests;
    return guestList.guests.filter((g: any) =>
      (g.fullName || "").toLowerCase().includes(q) ||
      (g.phone || "").includes(q) ||
      (g.couponNumber || "").toLowerCase().includes(q),
    );
  }, [guestList, searchText]);

  // ── Редактирование ───────────────────────────────────────────────────────
  const handleSaveRecord = async (values: any) => {
    try {
      await guestListsApi.updateRecord(glId!, editRecord.id, values);
      message.success("Сохранено");
      setEditRecord(null);
      load();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "Ошибка сохранения");
      throw e;
    }
  };

  // ── Ручное добавление гостя ──────────────────────────────────────────────
  const handleCreateRecord = async (values: any) => {
    try {
      await guestListsApi.createRecord(glId!, values);
      message.success("Гость добавлен");
      setAddManualOpen(false);
      load();
    } catch (e: any) {
      message.error(e?.response?.data?.message || "Ошибка при добавлении");
      throw e;
    }
  };

  // ── Удаление одной записи ────────────────────────────────────────────────
  const handleDeleteRecord = async (recordId: string) => {
    try {
      await guestListsApi.deleteRecord(glId!, recordId);
      message.success("Запись удалена");
      load();
    } catch {
      message.error("Ошибка удаления");
    }
  };

  // ── Удаление по файлу ────────────────────────────────────────────────────
  const handleDeleteByFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDeleteByFileLoading(true);
    try {
      const result = await guestListsApi.deleteByFile(glId!, file);
      message.success(`Удалено ${result.deletedCount} из ${result.totalInFile} номеров`);
      load();
    } catch {
      message.error("Ошибка при удалении по файлу");
    } finally {
      setDeleteByFileLoading(false);
      if (deleteFileRef.current) deleteFileRef.current.value = "";
    }
  };

  const handleUpdateFromFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpdateFromFileLoading(true);
    try {
      const result = await guestListsApi.updateFromFile(glId!, file);
      if (result.notFound?.length > 0) {
        setNotFoundRecords(result.notFound);
        setNotFoundModalOpen(true);
        message.warning(`Обновлено ${result.updated} из ${result.totalInFile}. Не найдено: ${result.notFound.length}`);
      } else {
        message.success(`Обновлено ${result.updated} из ${result.totalInFile} записей`);
      }
      load();
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Ошибка при обновлении по файлу";
      message.error(typeof msg === "string" ? msg : JSON.stringify(msg));
    } finally {
      setUpdateFromFileLoading(false);
      if (updateFileRef.current) updateFileRef.current.value = "";
    }
  };

  const downloadUpdateSample = () => {
    const header = "ФИО;№купона;Телефон;Тел.2;Тел.3;Гости;Пары;Паспорт;Возраст;Вместо;ФИО Гостя;Тел.Гостя;Статус;Причина;Смс;Заметки;Презентация№;Время";
    const row = "Иванов Иван Иванович;;+380991234567;;;2;1;0;35;;;;;;; ;;";
    const content = [header, row].join("\n");
    const blob = new Blob(["﻿" + content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "пример_внести_файлом.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── Заголовок списка ─────────────────────────────────────────────────────
  const listTitle = useMemo(() => {
    if (!guestList) return "Список гостей";
    const datePresentations: any[] = guestList.datePresentations ?? [];
    const venue = datePresentations[0]?.venue;
    const dateStr = dayjs(guestList.date).format("DD.MM.YYYY");
    // Все времена презентаций через запятую
    const times = datePresentations
      .map((p: any) => p.time)
      .filter(Boolean)
      .join(", ");
    const parts: string[] = [];
    // Приоритет: venueName > address
    if (venue?.venueName) parts.push(venue.venueName);
    else if (venue?.address) parts.push(venue.address);
    parts.push(dateStr);
    if (times) parts.push(times);
    return parts.join(" • ");
  }, [guestList]);

  // ── Статистика по презентациям ───────────────────────────────────────────
  const presStats = useMemo(() => {
    if (!guestList?.guests || !guestList?.datePresentations) return [];

    const guests: any[] = guestList.guests;
    const presColors: Record<number, string> = { 1: "#c0392b", 2: "#b7791f", 3: "#276749" };

    // Гости = к-во записей (каждая запись = 1 приглашение) + сумма guestsCount (доп. люди)
    // guestsCount=0 → пришёл один, guestsCount=1 → пришёл с одним и т.д.
    const calcGuests = (recs: any[]) =>
      recs.length + recs.reduce((s: number, g: any) => s + (Number(g.guestsCount) || 0), 0);
    const calcPairs = (recs: any[]) =>
      recs.reduce((s: number, g: any) => s + (Number(g.pairsCount) || 0), 0);

    const rows = guestList.datePresentations.map((pres: any) => {
      // Группируем по presentationId — он есть у каждого гостя независимо от presentationNumber
      const records = guests.filter((g) => g.presentationId === pres.id);
      const totalInvited = records.length;

      // Обработанные = у кого заполнен guestsCount (оператор проставил отметку)
      const processed = records.filter(
        (g: any) => g.guestsCount !== null && g.guestsCount !== undefined,
      );
      const notLetIn   = processed.filter((g: any) => g.leftStatus === "не пустили");
      const leftRecs   = processed.filter((g: any) => g.leftStatus === "ушел");
      const inHallRecs = processed.filter((g: any) => !g.leftStatus);

      // Приход = ВСЕ пришедшие физически (в т.ч. «не пустили» — они же показались у двери)
      const arrivedGuests = calcGuests(processed);
      const arrivedPairs  = calcPairs(processed);
      const leftGuests    = calcGuests(leftRecs);
      const leftPairs     = calcPairs(leftRecs);
      const notGuests     = calcGuests(notLetIn);
      const notPairs      = calcPairs(notLetIn);
      const inHallGuests  = calcGuests(inHallRecs);
      const inHallPairs   = calcPairs(inHallRecs);

      // % = пришедшие люди / всего приглашённых записей
      const pct = totalInvited > 0
        ? Math.round((arrivedGuests / totalInvited) * 100)
        : 0;

      return {
        key: pres.number,
        number: pres.number,
        name: pres.name,
        time: pres.time,
        color: presColors[pres.number] ?? "#595959",
        totalInvited,
        arrivedGuests,
        arrivedPairs,
        arrivedCount: processed.length,
        pct,
        leftGuests,
        leftPairs,
        notGuests,
        notPairs,
        inHallGuests,
        inHallPairs,
      };
    });

    return rows;
  }, [guestList]);

  const canFill = usePermission("guest_lists.fill");
  const canDelete = usePermission("guest_lists.delete");

  // Проверяем, есть ли вручную заполненные данные (тогда удаление запрещено)
  const hasFilledData = (r: any) =>
    !!(r.leftStatus || r.leftReason ||
       r.guestsCount !== null || r.pairsCount !== null ||
       r.passportCount !== null || r.age !== null ||
       r.insteadOf || r.guestFullName || r.guestPhone || r.notes ||
       r.phone2 || r.phone3);

  // ── Колонки таблицы ──────────────────────────────────────────────────────
  const columns = [
    {
      title: "",
      key: "fill",
      width: 110,
      render: (_: any, r: any) => {
        const filled = hasFilledData(r);
        return (
          <Space size={4}>
            {canFill && (
              <Button
                size="small"
                icon={<EditOutlined />}
                onClick={() => setEditRecord(r)}
              >
                Запол.
              </Button>
            )}
            {canDelete && (
              <Tooltip title={filled ? "Нельзя удалить: есть заполненные данные" : "Удалить"}>
                <span>
                  <Popconfirm
                    title="Удалить запись?"
                    onConfirm={() => handleDeleteRecord(r.id)}
                    okText="Да"
                    cancelText="Нет"
                    disabled={filled}
                  >
                    <Button
                      size="small"
                      icon={<DeleteOutlined />}
                      danger={!filled}
                      type="text"
                      disabled={filled}
                    />
                  </Popconfirm>
                </span>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
    {
      title: "ФИО",
      dataIndex: "fullName",
      key: "fullName",
      width: 160,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "№ купона",
      dataIndex: "couponNumber",
      key: "couponNumber",
      width: 90,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "Телефон",
      dataIndex: "phone",
      key: "phone",
      width: 120,
    },
    {
      title: "Тел. 2",
      dataIndex: "phone2",
      key: "phone2",
      width: 110,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "Тел. 3",
      dataIndex: "phone3",
      key: "phone3",
      width: 110,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "Гости",
      dataIndex: "guestsCount",
      key: "guestsCount",
      width: 70,
      render: (v: number | null) => v ?? <Text type="secondary">—</Text>,
    },
    {
      title: "Пары",
      dataIndex: "pairsCount",
      key: "pairsCount",
      width: 60,
      render: (v: number | null) => v ?? <Text type="secondary">—</Text>,
    },
    {
      title: "Паспорт",
      dataIndex: "passportCount",
      key: "passportCount",
      width: 80,
      render: (v: number | null) => v ?? <Text type="secondary">—</Text>,
    },
    {
      title: "Возраст",
      dataIndex: "age",
      key: "age",
      width: 75,
      render: (v: number | null) => v ?? <Text type="secondary">—</Text>,
    },
    {
      title: "Вместо",
      dataIndex: "insteadOf",
      key: "insteadOf",
      width: 100,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "ФИО Гостя",
      dataIndex: "guestFullName",
      key: "guestFullName",
      width: 140,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "Тел. Гостя",
      dataIndex: "guestPhone",
      key: "guestPhone",
      width: 110,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "Ушедшие/Невп.",
      dataIndex: "leftStatus",
      key: "leftStatus",
      width: 130,
      render: (v: string) =>
        v ? (
          <Tag color={v === "не пустили" ? "red" : "orange"}>{v}</Tag>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Причина",
      dataIndex: "leftReason",
      key: "leftReason",
      width: 140,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
    {
      title: "Заметки",
      dataIndex: "notes",
      key: "notes",
      width: 160,
      render: (v: string) =>
        v ? (
          <Tooltip title={v}>
            <Text ellipsis style={{ maxWidth: 150 }}>{v}</Text>
          </Tooltip>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "През. №",
      dataIndex: "presentationNumber",
      key: "presentationNumber",
      width: 80,
      sorter: (a: any, b: any) => (a.presentationNumber ?? 99) - (b.presentationNumber ?? 99),
      defaultSortOrder: "ascend" as const,
      render: (v: number | null) =>
        v ? <Tag color="blue">№{v}</Tag> : <Text type="secondary">—</Text>,
    },
    {
      title: "Время",
      dataIndex: "time",
      key: "time",
      width: 75,
      render: (v: string) => v || <Text type="secondary">—</Text>,
    },
  ];

  if (!guestList && !loading) {
    return (
      <div style={{ padding: 24 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
          Назад
        </Button>
        <div style={{ marginTop: 24 }}>Список не найден</div>
      </div>
    );
  }

  return (
    <div style={{ padding: "0 0 24px" }}>
      {/* ── Шапка ────────────────────────────────────────────────────────── */}
      <div style={{ marginBottom: 16 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          type="text"
          onClick={() => navigate(`/trips/${tripId}?tab=guestLists`)}
          style={{ marginBottom: 8 }}
        >
          К выезду
        </Button>
        <Title level={4} style={{ margin: 0 }}>
          {listTitle}
        </Title>
      </div>

      {/* ── Статистика по презентациям ───────────────────────────────────── */}
      {guestList && presStats.length > 0 && (
        <div style={{ marginBottom: 16, overflowX: "auto" }}>
          <table style={{ borderCollapse: "collapse", fontSize: 13, minWidth: 560 }}>
            <thead>
              <tr>
                <th style={thStyle}>Презентация</th>
                <th style={thStyle}>Пригл.</th>
                <th style={thStyle}>Приход</th>
                <th style={thStyle}>Пары</th>
                <th style={thStyle}>%.пр.</th>
                <th style={thStyle}>у/Пар</th>
                <th style={thStyle}>н/Пар</th>
                <th style={thStyle}>В зале г/п</th>
              </tr>
            </thead>
            <tbody>
              {presStats.map((row) => (
                <tr key={row.key}>
                  <td style={{ ...tdLabelStyle, background: row.color }}>
                    {row.number ? `Презентация №${row.number}` : "Без презентации"}
                    {row.time ? ` (${row.time})` : ""}
                  </td>
                  <td style={{ ...tdStyle, fontWeight: 600 }}>{row.totalInvited}</td>
                  <td style={tdStyle}>{row.arrivedGuests}</td>
                  <td style={tdStyle}>{row.arrivedPairs}</td>
                  <td style={tdStyle}>{row.pct}%</td>
                  <td style={{ ...tdStyle, color: row.leftGuests ? "#ff4d4f" : undefined }}>
                    {row.leftGuests}/{row.leftPairs}
                  </td>
                  <td style={{ ...tdStyle, color: row.notGuests ? "#fa8c16" : undefined }}>
                    {row.notGuests}/{row.notPairs}
                  </td>
                  <td style={{ ...tdStyle, fontWeight: 600, color: "#52c41a" }}>
                    {row.inHallGuests}/{row.inHallPairs}
                  </td>
                </tr>
              ))}
              {/* Строка итогов */}
              {presStats.length > 1 && (() => {
                const tot = presStats.reduce(
                  (acc, r) => ({
                    totalInvited:  acc.totalInvited  + r.totalInvited,
                    arrivedGuests: acc.arrivedGuests + r.arrivedGuests,
                    arrivedPairs:  acc.arrivedPairs  + r.arrivedPairs,
                    arrivedCount:  acc.arrivedCount  + r.arrivedCount,
                    leftGuests:    acc.leftGuests    + r.leftGuests,
                    leftPairs:     acc.leftPairs     + r.leftPairs,
                    notGuests:     acc.notGuests     + r.notGuests,
                    notPairs:      acc.notPairs      + r.notPairs,
                    inHallGuests:  acc.inHallGuests  + r.inHallGuests,
                    inHallPairs:   acc.inHallPairs   + r.inHallPairs,
                  }),
                  { totalInvited:0, arrivedGuests:0, arrivedPairs:0, arrivedCount:0,
                    leftGuests:0, leftPairs:0, notGuests:0, notPairs:0,
                    inHallGuests:0, inHallPairs:0 }
                );
                const totPct = tot.totalInvited > 0
                  ? Math.round((tot.arrivedCount / tot.totalInvited) * 100)
                  : 0;
                return (
                  <tr>
                    <td style={{ ...tdLabelStyle, background: "#434343" }}>Итого</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{tot.totalInvited}</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{tot.arrivedGuests}</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{tot.arrivedPairs}</td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{totPct}%</td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: tot.leftGuests ? "#ff4d4f" : undefined }}>
                      {tot.leftGuests}/{tot.leftPairs}
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: tot.notGuests ? "#fa8c16" : undefined }}>
                      {tot.notGuests}/{tot.notPairs}
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 700, color: "#52c41a" }}>
                      {tot.inHallGuests}/{tot.inHallPairs}
                    </td>
                  </tr>
                );
              })()}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Тулбар ───────────────────────────────────────────────────────── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <Input
          prefix={<SearchOutlined />}
          placeholder="Поиск по ФИО, телефону, купону..."
          value={searchText}
          onChange={(e) => { setSearchText(e.target.value); setPage(1); }}
          allowClear
          style={{ width: 300 }}
        />
        {canFill && (
          <>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => setAddManualOpen(true)}
            >
              Внести вручную
            </Button>
            <Space.Compact direction="vertical" style={{ gap: 0 }}>
              <Button
                icon={<UploadOutlined />}
                loading={updateFromFileLoading}
                onClick={() => updateFileRef.current?.click()}
              >
                Внести файлом
              </Button>
              <Typography.Link
                onClick={downloadUpdateSample}
                style={{ fontSize: 12, textAlign: "center" }}
              >
                ↓ Скачать пример
              </Typography.Link>
            </Space.Compact>
            <input
              ref={updateFileRef}
              type="file"
              accept=".csv"
              style={{ display: "none" }}
              onChange={handleUpdateFromFile}
            />
          </>
        )}
        {canDelete && (
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <Popconfirm
              title="Удаление по файлу"
              description="Загрузите файл с номерами телефонов — найденные записи будут удалены из списка."
              okText="Выбрать файл"
              cancelText="Отмена"
              onConfirm={() => deleteFileRef.current?.click()}
            >
              <Button
                icon={<DeleteOutlined />}
                loading={deleteByFileLoading}
                danger
              >
                Удалить файлом
              </Button>
            </Popconfirm>
            <input
              ref={deleteFileRef}
              type="file"
              accept=".txt,.csv"
              style={{ display: "none" }}
              onChange={handleDeleteByFile}
            />
          </div>
        )}
      </div>

      {/* ── Таблица гостей ───────────────────────────────────────────────── */}
      <Table
        columns={columns}
        dataSource={filteredGuests}
        rowKey="id"
        loading={loading}
        size="small"
        scroll={{ x: 1800 }}
        pagination={{
          current: page,
          pageSize,
          pageSizeOptions: [50, 100, 500],
          showSizeChanger: true,
          showTotal: (total) => `Всего: ${total}`,
          onChange: (p, ps) => { setPage(p); setPageSize(ps); },
        }}
        sticky
        locale={{ emptyText: "Нет записей" }}
      />

      {/* ── Модалка редактирования ───────────────────────────────────────── */}
      {editRecord && (
        <EditModal
          record={editRecord}
          datePresentations={guestList?.datePresentations ?? []}
          onSave={handleSaveRecord}
          onClose={() => setEditRecord(null)}
        />
      )}

      {/* ── Модалка ручного добавления ────────────────────────────────────── */}
      {addManualOpen && (
        <EditModal
          record={{}}
          isNew
          datePresentations={guestList?.datePresentations ?? []}
          onSave={handleCreateRecord}
          onClose={() => setAddManualOpen(false)}
        />
      )}

      {/* ── Модалка ненайденных по файлу ─────────────────────────────────── */}
      <Modal
        title={`Не найдено в списке: ${notFoundRecords.length} записей`}
        open={notFoundModalOpen}
        onCancel={() => setNotFoundModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setNotFoundModalOpen(false)}>
            Закрыть
          </Button>,
        ]}
        width={520}
      >
        <Typography.Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
          Следующие номера из файла не найдены в этом списке гостей:
        </Typography.Text>
        <div style={{ maxHeight: 400, overflowY: "auto" }}>
          <Table
            size="small"
            pagination={false}
            dataSource={notFoundRecords.map((r, i) => ({ ...r, key: i }))}
            columns={[
              { title: "ФИО", dataIndex: "fullName", ellipsis: true },
              { title: "Телефон", dataIndex: "phone", width: 160 },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
};

export default GuestListDetailPage;
