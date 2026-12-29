import { useEffect, useRef, useState } from "react";
import {
  CalendarDays, ChartColumn, Check, ChefHat, ChevronDown, CircleAlert,
  CircleCheck, CirclePlus, CircleX, ClipboardList, Clock3, History,
  PackageCheck, Plus, RefreshCw, X,
} from "lucide-react";
import {
  changeOrderQuantity, confirmOrder, createOrder, deliverOrder,
  fetchDailyReport, fetchHealth, fetchMenuItems, fetchOrders,
} from "./api/ordersApi";
import { formatDate, money, orderNumber, statusLabels } from "./orderFormat";
import OrderDialog from "./OrderDialog";

const statuses = [
  { key: "", label: "Tất cả đơn", icon: ClipboardList },
  { key: "PENDING", label: statusLabels.PENDING, icon: Clock3 },
  { key: "CONFIRMED", label: statusLabels.CONFIRMED, icon: CircleCheck },
  { key: "DELIVERED", label: statusLabels.DELIVERED, icon: PackageCheck },
  { key: "CANCELLED", label: statusLabels.CANCELLED, icon: CircleX },
];

function countOrders(orders) {
  const counts = { "": orders.length };
  for (const order of orders) {
    counts[order.status] = (counts[order.status] || 0) + 1;
  }
  return counts;
}

function DateFilter({ value, onChange, required = false }) {
  return (
    <div className="date-filter">
      <label className="date-picker">
        <CalendarDays />
        {value ? formatDate(value) : "Ngày giao"}
        <ChevronDown size={15} />
        <input type="date" aria-label={required ? "Ngày báo cáo" : "Lọc theo ngày giao"}
          required={required} value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
      {value && !required && (
        <button className="icon-button" aria-label="Xoá lọc ngày" onClick={() => onChange("")}><X /></button>
      )}
    </div>
  );
}

function StatusFilters({ counts, active, onChange }) {
  return (
    <div className="status-filters" role="group" aria-label="Lọc theo trạng thái">
      {statuses.map(({ key, label, icon: Icon }) => (
        <button key={key} aria-pressed={key === active} onClick={() => onChange(key)}>
          <span className="filter-label"><Icon />{label}</span>
          <strong>{counts ? counts[key] ?? 0 : "—"}</strong>
        </button>
      ))}
    </div>
  );
}

function DailyReport({ report }) {
  return (
    <dl className="report-metrics" aria-label="Tổng hợp theo ngày giao">
      <div><dt>Đơn đã giao</dt><dd>{report.deliveredOrders}</dd></div>
      <div><dt>Suất đã giao</dt><dd>{report.deliveredBoxes} <span>/ {report.totalDailyLimit}</span></dd></div>
      <div><dt>Tỷ lệ lấp đầy</dt><dd>{report.occupancyRate}%</dd></div>
      <div><dt>Doanh thu</dt><dd>{money(report.revenue)}</dd></div>
    </dl>
  );
}

function OrderTable({ orders, reporting, busy, onAction, onConfirm }) {
  return (
    <table className="orders" aria-label={reporting ? "Đơn đã giao" : "Danh sách đơn hàng"}>
      <thead>
        <tr>
          <th>Mã đơn</th><th>Công ty / Món ăn</th><th>Ngày giao</th>
          <th className="boxes">Số suất</th><th className="amount">Số tiền</th>
          <th>Trạng thái</th><th className="actions">Thao tác</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => {
          const pending = order.status === "PENDING";
          const confirmed = order.status === "CONFIRMED";
          const delivered = order.status === "DELIVERED";
          const code = orderNumber(order.id);
          const showDetails = () => onAction("details", order);
          return (
            <tr key={order.id}>
              <td className="order-id">
                <button onClick={showDetails} aria-label={"Chi tiết đơn " + code}>{code}</button>
              </td>
              <td className="company">
                <button onClick={showDetails}>{order.companyName}</button>
                <small>{order.menuItem?.name}</small>
              </td>
              <td className="delivery" data-label="Ngày giao">{formatDate(order.deliveryDate)}</td>
              <td className="boxes" data-label="Số suất">
                {order.quantity}
                {order.modifyCount > 0 && <small>Tăng {order.modifyCount}/2</small>}
              </td>
              <td className="amount" data-label={delivered ? "Tổng tiền" : "Tạm tính"}>
                <button title={delivered ? "Xem chi tiết thanh toán" : "Xem tạm tính"} onClick={showDetails}>
                  {money(delivered ? order.totalAmount : order.baseAmount + order.addedAmount)}
                </button>
              </td>
              <td className="order-status">
                <span className={"status " + order.status}>{statusLabels[order.status]}</span>
              </td>
              <td className="actions">
                <div>
                  {pending && (
                    <button className="row-action" disabled={busy} onClick={() => onConfirm(order)}>Xác nhận</button>
                  )}
                  {confirmed && (
                    <button className="row-action" onClick={() => onAction("deliver", order)}>Giao đơn</button>
                  )}
                  {(pending || confirmed) && (
                    <button className="icon-button increase" title="Tăng suất" aria-label={"Tăng suất đơn " + code}
                      onClick={() => onAction("quantity", order)}>
                      <CirclePlus /><span>Tăng suất</span>
                    </button>
                  )}
                  <button className="icon-button" title="Chi tiết và lịch sử" aria-label={"Lịch sử đơn " + code}
                    onClick={showDetails}>
                    <History /><span>Lịch sử</span>
                  </button>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function App() {
  const [today, setToday] = useState("");
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [counts, setCounts] = useState(null);
  const countedDate = useRef(null);
  const [reporting, setReporting] = useState(false);
  const [reportDate, setReportDate] = useState("");
  const [report, setReport] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const selectedDate = reporting ? reportDate : date;

  function reload() {
    countedDate.current = null;
    setRevision((value) => value + 1);
  }

  useEffect(() => {
    let current = true;
    Promise.all([fetchHealth(), fetchMenuItems()])
      .then(([health, menu]) => {
        if (!current) return;
        setToday(health.today);
        setReportDate((prev) => prev || health.today);
        setMenuItems(menu.menuItems);
      })
      .catch((error) => {
        if (current) setNotice({ error: true, text: error.message });
      });
    return () => { current = false; };
  }, [revision]);

  useEffect(() => {
    if (reporting && !selectedDate) return;
    let current = true;
    setLoading(true);
    // A status-filtered response alone cannot supply counts for the other cards.
    if (!reporting && countedDate.current !== selectedDate) {
      countedDate.current = null;
      setCounts(null);
    }
    const needCounts = !reporting && status && countedDate.current === null;
    Promise.all([
      fetchOrders({ date: selectedDate, status: reporting ? "DELIVERED" : status }),
      needCounts ? fetchOrders({ date: selectedDate }) : null,
      reporting ? fetchDailyReport(selectedDate) : null,
    ]).then(([data, allStatuses, summary]) => {
      if (!current) return;
      if (!reporting && (!status || allStatuses)) {
        setCounts(countOrders((allStatuses || data).orders));
        countedDate.current = selectedDate;
      }
      setOrders(data.orders);
      setReport(summary);
    }).catch((error) => {
      if (!current) return;
      setOrders([]);
      setReport(null);
      setNotice({ error: true, text: error.message });
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [selectedDate, status, reporting, revision]);

  useEffect(() => {
    if (!notice || notice.error) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  function openDialog(type, order) {
    setNotice(null);
    setDialog({ type, order });
  }

  async function saveOrder(action, order, value) {
    if (busy) return;
    setBusy(true);
    try {
      let text;
      if (action === "create") {
        const data = await createOrder(value);
        text = "Đã tạo đơn " + orderNumber(data.order.id);
      } else if (action === "confirm") {
        await confirmOrder(order.id);
        text = "Đã xác nhận đơn " + orderNumber(order.id);
      } else if (action === "quantity") {
        const data = await changeOrderQuantity(order.id, value);
        text = `Đơn ${orderNumber(order.id)} đã tăng lên ${data.order.quantity} suất · Phí ${money(data.fee)}`;
      } else if (action === "deliver") {
        const { order: updated } = await deliverOrder(order.id, value);
        text = `Đã giao ${orderNumber(order.id)} · Phí dịch vụ ${money(updated.serviceFee)} · VAT ${money(updated.vatAmount)} · Tổng ${money(updated.totalAmount)}`;
      }
      setDialog(null);
      setNotice({ text });
      reload();
    } catch (error) {
      setNotice({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="container topbar">
          <div className="brand"><span><ChefHat /></span>CateringBox</div>
          <nav aria-label="Điều hướng chính">
            <button aria-current={!reporting ? "page" : undefined} onClick={() => setReporting(false)}>
              <ClipboardList />Đơn hàng
            </button>
            <button aria-current={reporting ? "page" : undefined} onClick={() => setReporting(true)}>
              <ChartColumn />Báo cáo
            </button>
          </nav>
          <div className="system-date" title="Ngày hệ thống"><CalendarDays />{formatDate(today)}</div>
        </div>
      </header>

      <main className="container">
        <div className="page-heading">
          <h1>{reporting ? "Báo cáo ngày" : "Quản lý đơn hàng"}</h1>
          {reporting ? (
            <DateFilter required value={reportDate} onChange={(value) => setReportDate(value || today)} />
          ) : (
            <button className="primary" onClick={() => openDialog("create")}><Plus />Tạo đơn mới</button>
          )}
        </div>

        {!reporting && (
          <StatusFilters counts={counts} active={status} onChange={setStatus} />
        )}
        {reporting && report && !loading && <DailyReport report={report} />}

        <section className="order-panel" aria-label="Đơn hàng" aria-busy={loading}>
          <div className="toolbar">
            <h2>{reporting ? "Đơn đã giao" : "Danh sách đơn"}</h2>
            {!reporting && <DateFilter value={date} onChange={setDate} />}
            <button className="refresh" title="Làm mới" aria-label="Làm mới" disabled={loading}
              onClick={() => { setNotice(null); reload(); }}><RefreshCw /></button>
          </div>
          {loading && !orders.length ? (
            <p role="status" className="empty">Đang tải dữ liệu…</p>
          ) : orders.length ? (
            <OrderTable orders={orders} reporting={reporting} busy={busy || loading} onAction={openDialog}
              onConfirm={(order) => saveOrder("confirm", order)} />
          ) : (
            <div className="empty">
              <ClipboardList />
              <p>{reporting ? "Chưa có đơn nào được giao trong ngày này." : "Không có đơn hàng phù hợp."}</p>
              {!reporting && (status || date) && (
                <button className="secondary" onClick={() => { setDate(""); setStatus(""); }}>
                  Xoá bộ lọc
                </button>
              )}
            </div>
          )}
        </section>
      </main>

      {dialog && (
        <OrderDialog {...dialog} today={today} menuItems={menuItems} busy={busy}
          error={notice?.error && notice.text}
          onClose={() => { setDialog(null); setNotice(null); }} onSave={saveOrder} />
      )}
      {!dialog && notice && (
        <div className={"notice" + (notice.error ? " error" : "")} role={notice.error ? "alert" : "status"}>
          {notice.error ? <CircleAlert /> : <Check />}
          {notice.text}
          <button className="icon-button" aria-label="Đóng thông báo" onClick={() => setNotice(null)}><X /></button>
        </div>
      )}
    </>
  );
}
