import { useState, useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  Tag,
  Radio,
  Typography,
  message,
  Button,
  Tooltip,
  Space,
  Grid,
} from "antd";
import { EyeOutlined, CalendarOutlined, TeamOutlined } from "@ant-design/icons";
import { useTranslation } from "react-i18next";
import { presentationsApi } from "../../api/trips";
import { useTableFilters } from "../../utils/tableFilters";
import { useAnyPermission } from "../../hooks/usePermission";
import dayjs from "dayjs";

interface GuestStats {
  guestListId: string;
  invited: number;
  arrived: number;
  arrivedPairs: number;
  pct: number;
  leftGuests: number;
  leftPairs: number;
  notGuests: number;
  notPairs: number;
  inHallGuests: number;
  inHallPairs: number;
}

/** Ячейка сводки: «—», если у презентации нет списка гостей */
const statCell = (
  r: any,
  pick: (s: GuestStats) => ReactNode,
  bold = false,
) => {
  const s: GuestStats | null | undefined = r.guestStats;
  if (!s) return "—";
  return bold ? <b>{pick(s)}</b> : pick(s);
};

const { Title } = Typography;

const PRES_STATUS_COLORS: Record<string, string> = {
  PLANNED: "blue",
  ACTIVE: "green",
  COMPLETED: "default",
  CANCELLED: "red",
};

const getEffectivePresStatus = (pres: any): string => {
  if (pres.status === "CANCELLED") return "CANCELLED";
  const today = dayjs().startOf("day");
  const presDate = dayjs(pres.date).startOf("day");
  if (presDate.isSame(today)) return "ACTIVE";
  if (presDate.isBefore(today)) return "COMPLETED";
  return "PLANNED";
};

export default function PresentationsListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { colSearch, colEnum } = useTableFilters();
  const screens = Grid.useBreakpoint();
  // те же права, что открывают страницу списка гостей (App.tsx)
  const canOpenGuestList = useAnyPermission([
    "guest_lists.view-all",
    "guest_lists.view-person",
    "guest_lists.create",
    "guest_lists.fill",
    "guest_lists.delete",
  ]);

  const [presentations, setPresentations] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState("all");
  const [tablePage, setTablePage] = useState(1);

  const loadPresentations = async () => {
    setLoading(true);
    try {
      const { data } = await presentationsApi.listAll(
        filter === "all" ? undefined : filter,
      );
      setPresentations(data);
    } catch (e: any) {
      message.error(t(e.response?.data?.message || "common.error"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPresentations();
    setTablePage(1);
  }, [filter]);

  const columns = [
    {
      title: "#",
      dataIndex: "number",
      key: "number",
      width: 50,
    },
    {
      title: t("trips.presentationName"),
      key: "name",
      ...colSearch((r: any) => r.name || ""),
      render: (_: any, r: any) => (
        <a onClick={() => navigate(`/presentations/${r.id}`)}>{r.name}</a>
      ),
    },
    {
      title: t("trips.tripName"),
      key: "trip",
      ...colSearch((r: any) => r.trip?.name || ""),
      render: (_: any, r: any) =>
        r.trip ? (
          <a onClick={() => navigate(`/trips/${r.trip.id}`)}>{r.trip.name}</a>
        ) : (
          "—"
        ),
    },
    {
      title: t("trips.presentationDate"),
      key: "date",
      ...colSearch((r: any) => dayjs(r.date).format("DD.MM.YYYY")),
      render: (_: any, r: any) => dayjs(r.date).format("DD.MM.YYYY"),
    },
    { title: t("trips.presentationTime"), dataIndex: "time", key: "time" },
    {
      title: t("trips.presentationType"),
      key: "type",
      ...colSearch((r: any) => r.type?.name || ""),
      render: (_: any, r: any) => r.type?.name || "—",
    },
    {
      title: t("trips.venue"),
      key: "venue",
      ...colSearch((r: any) =>
        r.venue ? `${r.venue.city} / ${r.venue.venueName}` : "",
      ),
      render: (_: any, r: any) =>
        r.venue ? `${r.venue.city} / ${r.venue.venueName}` : "—",
    },
    {
      title: t("trips.status"),
      key: "status",
      ...colEnum(
        [
          { text: t("trips.presStatus_PLANNED"), value: "PLANNED" },
          { text: t("trips.presStatus_ACTIVE"), value: "ACTIVE" },
          { text: t("trips.presStatus_COMPLETED"), value: "COMPLETED" },
          { text: t("trips.presStatus_CANCELLED"), value: "CANCELLED" },
        ],
        (v, r: any) => getEffectivePresStatus(r) === v,
      ),
      render: (_: any, r: any) => {
        const eff = getEffectivePresStatus(r);
        return (
          <Space size={4} wrap>
            <Tag color={PRES_STATUS_COLORS[eff]} style={{ marginInlineEnd: 0 }}>
              {t(`trips.presStatus_${eff}`)}
            </Tag>
            {r.notCounted && (
              <Tooltip title={t("trips.notCountedHint")}>
                <Tag color="orange" style={{ marginInlineEnd: 0 }}>
                  {t("trips.notCounted")}
                </Tag>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
    {
      title: t("trips.crewCount"),
      key: "crew",
      render: (_: any, r: any) => r.crew?.length ?? 0,
    },
    // ── Сводка из списка гостей (как таблица внутри списка) ────────────────
    {
      title: t("trips.statInvited"),
      key: "statInvited",
      align: "center" as const,
      render: (_: any, r: any) => statCell(r, (s) => s.invited, true),
    },
    {
      title: t("trips.statArrived"),
      key: "statArrived",
      align: "center" as const,
      render: (_: any, r: any) => statCell(r, (s) => s.arrived),
    },
    {
      title: t("trips.statPairs"),
      key: "statPairs",
      align: "center" as const,
      render: (_: any, r: any) => statCell(r, (s) => s.arrivedPairs),
    },
    {
      title: t("trips.statPct"),
      key: "statPct",
      align: "center" as const,
      render: (_: any, r: any) => statCell(r, (s) => `${s.pct}%`),
    },
    ...(screens.md
      ? [
          {
            title: <Tooltip title={t("trips.statLeftHint")}>{t("trips.statLeft")}</Tooltip>,
            key: "statLeft",
            align: "center" as const,
            render: (_: any, r: any) =>
              statCell(r, (s) => `${s.leftGuests}/${s.leftPairs}`),
          },
          {
            title: <Tooltip title={t("trips.statNotLetInHint")}>{t("trips.statNotLetIn")}</Tooltip>,
            key: "statNotLetIn",
            align: "center" as const,
            render: (_: any, r: any) =>
              statCell(r, (s) => `${s.notGuests}/${s.notPairs}`),
          },
          {
            title: <Tooltip title={t("trips.statInHallHint")}>{t("trips.statInHall")}</Tooltip>,
            key: "statInHall",
            align: "center" as const,
            render: (_: any, r: any) =>
              statCell(
                r,
                (s) => (
                  <span style={{ color: "#52c41a", fontWeight: 600 }}>
                    {s.inHallGuests}/{s.inHallPairs}
                  </span>
                ),
              ),
          },
        ]
      : []),
    {
      title: t("users.actions"),
      key: "actions",
      width: canOpenGuestList ? 90 : 60,
      render: (_: any, r: any) => (
        <Space size={0}>
          <Tooltip title={t("trips.view")}>
            <Button
              type="text"
              icon={<EyeOutlined />}
              size="small"
              onClick={() => navigate(`/presentations/${r.id}`)}
            />
          </Tooltip>
          {canOpenGuestList && r.guestStats?.guestListId && r.trip?.id && (
            <Tooltip title={t("trips.openGuestList")}>
              <Button
                type="text"
                icon={<TeamOutlined />}
                size="small"
                onClick={() =>
                  navigate(
                    `/trips/${r.trip.id}/guest-lists/${r.guestStats.guestListId}`,
                  )
                }
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <Title level={3} style={{ margin: 0 }}>
          <CalendarOutlined style={{ marginRight: 8 }} />
          {t("menu.presentations")}
        </Title>
      </div>

      <Radio.Group
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        style={{ marginBottom: 16 }}
      >
        <Radio.Button value="all">{t("trips.presFilter_all")}</Radio.Button>
        <Radio.Button value="active">{t("trips.presFilter_active")}</Radio.Button>
        <Radio.Button value="planned">{t("trips.presFilter_planned")}</Radio.Button>
        <Radio.Button value="completed">{t("trips.presFilter_completed")}</Radio.Button>
        <Radio.Button value="cancelled">{t("trips.presFilter_cancelled")}</Radio.Button>
        <Radio.Button value="notHeld">{t("trips.presFilter_notHeld")}</Radio.Button>
      </Radio.Group>

      <Table
        scroll={{ x: "max-content" }}
        dataSource={presentations}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{
          defaultPageSize: 20,
          pageSizeOptions: [20, 50, 100, 500],
          current: tablePage,
        }}
        onChange={(pg, _filters, _sorter, extra) => {
          // смена фильтра возвращает на первую страницу, листание и размер — нет
          setTablePage(extra.action === "filter" ? 1 : (pg.current ?? 1));
        }}
        size="small"
      />
    </div>
  );
}
