import { useEffect, useState } from "react";
import {
  changeOrderQuantity,
  confirmOrder,
  createOrder,
  deliverOrder,
  fetchDailyReport,
  fetchHealth,
  fetchMenuItems,
  fetchOrderDetail,
  fetchOrders,
} from "./api/ordersApi";

const INITIAL_FORM = {
  menuItemId: "",
  companyName: "",
  deliveryDate: "2026-12-18",
  quantity: "10",
};

const STATUS_LABELS = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã huỷ",
};

const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} VND`;

export default function App() {
  const [today, setToday] = useState("...");
  const [menuItems, setMenuItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [filters, setFilters] = useState({ status: "", date: "" });
  const [banner, setBanner] = useState(null);
  const [quantityTarget, setQuantityTarget] = useState(null);
  const [newQuantityInput, setNewQuantityInput] = useState("");
  const [historyPanel, setHistoryPanel] = useState(null);
  const [deliverTarget, setDeliverTarget] = useState(null);
  const [lateMinutesInput, setLateMinutesInput] = useState("0");
  const [reportDate, setReportDate] = useState("");
  const [report, setReport] = useState(null);

  async function refreshList(nextFilters = filters) {
    try {
      const [healthData, ordersData] = await Promise.all([fetchHealth(), fetchOrders(nextFilters)]);
      setToday(healthData.today);
      setReportDate((prev) => prev || healthData.today);
      setOrders(ordersData.orders);
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  useEffect(() => {
    refreshList();
    fetchMenuItems()
      .then((data) => {
        setMenuItems(data.menuItems);
        if (data.menuItems.length > 0) {
          setForm((prev) => {
            const exists = data.menuItems.some((item) => String(item.id) === String(prev.menuItemId));
            return exists ? prev : { ...prev, menuItemId: String(data.menuItems[0].id) };
          });
        }
      })
      .catch((err) => setBanner({ type: "err", text: err.message }));
  }, []);

  async function handleCreate(event) {
    event.preventDefault();
    try {
      const data = await createOrder({ ...form, menuItemId: Number(form.menuItemId), quantity: Number(form.quantity) });
      setBanner({ type: "ok", text: `Đã tạo đơn #${data.order.id}` });
      setForm((prev) => ({
        ...INITIAL_FORM,
        menuItemId: menuItems.length > 0 ? String(menuItems[0].id) : prev.menuItemId,
      }));
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleConfirm(orderId) {
    try {
      await confirmOrder(orderId);
      setBanner({ type: "ok", text: `Đã xác nhận đơn #${orderId}` });
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function openQuantityForm(order) {
    setQuantityTarget(order);
    setNewQuantityInput(String(order.quantity + 1));
  }

  async function handleChangeQuantity(event) {
    event.preventDefault();
    if (!quantityTarget) return;
    try {
      const parsed = newQuantityInput.trim() === "" ? null : Number(newQuantityInput);
      const data = await changeOrderQuantity(quantityTarget.id, parsed);
      setBanner({
        type: "ok",
        text: `Đã tăng suất đơn #${quantityTarget.id} lên ${data.order.quantity} suất. Phí lần này: ${money(data.fee)}`,
      });
      if (historyPanel && historyPanel.order.id === quantityTarget.id) {
        setHistoryPanel({ order: data.order, history: data.history });
      }
      setQuantityTarget(null);
      setNewQuantityInput("");
      await refreshList();
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleViewHistory(orderId) {
    try {
      const data = await fetchOrderDetail(orderId);
      setHistoryPanel({ order: data.order, history: data.history });
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  function openDeliverForm(order) {
    setDeliverTarget(order);
    setLateMinutesInput("0");
  }

  async function handleDeliver(event) {
    event.preventDefault();
    if (!deliverTarget) return;
    try {
      const trimmed = lateMinutesInput.trim();
      const parsed = trimmed === "" ? 0 : Number(trimmed);
      const data = await deliverOrder(deliverTarget.id, parsed);
      const updated = data.order;
      setBanner({
        type: "ok",
        text: `Đã giao đơn #${updated.id}. Phí DV: ${money(updated.serviceFee)}, VAT: ${money(updated.vatAmount)}, Tổng tiền: ${money(updated.totalAmount)}`,
      });
      setDeliverTarget(null);
      setLateMinutesInput("0");
      await refreshList();
      if (report && report.date === updated.deliveryDate) {
        const refreshedReport = await fetchDailyReport(report.date);
        setReport(refreshedReport);
      }
    } catch (err) {
      setBanner({ type: "err", text: err.message });
    }
  }

  async function handleLoadReport(event) {
    if (event) event.preventDefault();
    try {
      const data = await fetchDailyReport(reportDate);
      setReport(data);
    } catch (err) {
      setReport(null);
      setBanner({ type: "err", text: err.message });
    }
  }

  function changeFilter(field, value) {
    const next = { ...filters, [field]: value };
    setFilters(next);
    refreshList(next);
  }

  return (
    <div>
      <h1>CateringBox</h1>
      <div className="meta">Đặt suất ăn cho công ty · Ngày hệ thống: {today}</div>

      {banner && <div className={`banner ${banner.type}`}>{banner.text}</div>}

      <div className="card">
        <h3>Tạo đơn suất ăn</h3>
        <form className="form-grid" onSubmit={handleCreate}>
          <select value={form.menuItemId} onChange={(e) => setForm({ ...form, menuItemId: e.target.value })}>
            {menuItems.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({money(item.unitPrice)}/suất, {item.dailyLimit} suất/ngày)
              </option>
            ))}
          </select>
          <input
            placeholder="Tên công ty"
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
          />
          <span />
          <label>
            Ngày giao <input type="date" value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} />
          </label>
          <label>
            Số suất <input type="number" min="5" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
          </label>
          <button type="submit">Tạo đơn</button>
        </form>
      </div>

      <div className="card">
        <div className="filter-row">
          <select value={filters.status} onChange={(e) => changeFilter("status", e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Lọc theo ngày giao"
            value={filters.date}
            onChange={(e) => changeFilter("date", e.target.value)}
          />
          {filters.date && (
            <button type="button" className="secondary" onClick={() => changeFilter("date", "")}>
              Xoá lọc ngày
            </button>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th><th>Món</th><th>Công ty</th><th>Ngày giao</th><th>Số suất</th><th>Lần tăng</th><th>Tạm tính</th><th>Phí DV</th><th>VAT</th><th>Tổng tiền</th><th>Trạng thái</th><th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td>{order.id}</td>
                  <td>{order.menuItem?.name}</td>
                  <td>{order.companyName}</td>
                  <td>{order.deliveryDate}</td>
                  <td>{order.quantity}</td>
                  <td>{order.modifyCount}/2</td>
                  <td>{money(order.baseAmount + order.addedAmount)}</td>
                  <td>{order.status === "DELIVERED" ? money(order.serviceFee) : "-"}</td>
                  <td>{order.status === "DELIVERED" ? money(order.vatAmount) : "-"}</td>
                  <td>{order.status === "DELIVERED" ? money(order.totalAmount) : "-"}</td>
                  <td>
                    {STATUS_LABELS[order.status] || order.status}
                    {order.status === "DELIVERED" && (
                      <div className="sub-meta">
                        Trễ {order.lateMinutes} phút · {order.deliveredDate}
                      </div>
                    )}
                  </td>
                  <td className="actions-cell">
                    {order.status === "PENDING" && (
                      <button type="button" onClick={() => handleConfirm(order.id)}>
                        Xác nhận
                      </button>
                    )}
                    {order.status === "CONFIRMED" && (
                      <button type="button" onClick={() => openDeliverForm(order)}>
                        Giao đơn
                      </button>
                    )}
                    {(order.status === "PENDING" || order.status === "CONFIRMED") && (
                      <button type="button" className="secondary" onClick={() => openQuantityForm(order)}>
                        Tăng suất
                      </button>
                    )}
                    <button type="button" className="secondary" onClick={() => handleViewHistory(order.id)}>
                      Lịch sử
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {deliverTarget && (
        <div className="card">
          <h3>Giao đơn #{deliverTarget.id} ({deliverTarget.companyName})</h3>
          <div className="meta">
            Ngày giao: {deliverTarget.deliveryDate} · Tạm tính: {money(deliverTarget.baseAmount + deliverTarget.addedAmount)} (trễ từ 30 phút miễn phí dịch vụ)
          </div>
          <form className="inline-form" onSubmit={handleDeliver}>
            <label>
              Số phút trễ{" "}
              <input
                type="number"
                value={lateMinutesInput}
                onChange={(e) => setLateMinutesInput(e.target.value)}
              />
            </label>
            <button type="submit">Xác nhận giao</button>
            <button type="button" className="secondary" onClick={() => setDeliverTarget(null)}>
              Huỷ
            </button>
          </form>
        </div>
      )}

      {quantityTarget && (
        <div className="card">
          <h3>Tăng suất đơn #{quantityTarget.id} ({quantityTarget.companyName})</h3>
          <div className="meta">
            Hiện tại: {quantityTarget.quantity} suất · Ngày giao: {quantityTarget.deliveryDate} · Đã tăng: {quantityTarget.modifyCount}/2 lần
          </div>
          <form className="inline-form" onSubmit={handleChangeQuantity}>
            <label>
              Số suất mới{" "}
              <input
                type="number"
                value={newQuantityInput}
                onChange={(e) => setNewQuantityInput(e.target.value)}
              />
            </label>
            <button type="submit">Lưu tăng suất</button>
            <button type="button" className="secondary" onClick={() => setQuantityTarget(null)}>
              Huỷ
            </button>
          </form>
        </div>
      )}

      {historyPanel && (
        <div className="card">
          <div className="panel-header">
            <h3>Lịch sử tăng suất đơn #{historyPanel.order.id} ({historyPanel.order.companyName})</h3>
            <button type="button" className="secondary" onClick={() => setHistoryPanel(null)}>
              Đóng
            </button>
          </div>
          {historyPanel.history.length === 0 ? (
            <div className="meta">Chưa có bản ghi lịch sử tăng suất nào trong MySQL cho đơn này.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Số suất cũ</th><th>Số suất mới</th><th>Suất thêm</th><th>Phí lần này</th><th>Ngày thực hiện</th>
                </tr>
              </thead>
              <tbody>
                {historyPanel.history.map((log) => (
                  <tr key={log.id}>
                    <td>{log.id}</td>
                    <td>{log.oldQuantity}</td>
                    <td>{log.newQuantity}</td>
                    <td>{log.addedBoxes}</td>
                    <td>{money(log.fee)}</td>
                    <td>{log.changedDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div className="card">
        <h3>Báo cáo theo ngày giao</h3>
        <form className="inline-form" onSubmit={handleLoadReport}>
          <label>
            Ngày giao{" "}
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
            />
          </label>
          <button type="submit">Xem báo cáo</button>
        </form>
        {report && (
          <div className="report-grid">
            <div className="report-item">
              <div className="report-label">Ngày báo cáo</div>
              <div className="report-value">{report.date}</div>
            </div>
            <div className="report-item">
              <div className="report-label">Số đơn đã giao</div>
              <div className="report-value">{report.deliveredOrders}</div>
            </div>
            <div className="report-item">
              <div className="report-label">Tổng suất đã giao</div>
              <div className="report-value">{report.deliveredBoxes} / {report.totalDailyLimit}</div>
            </div>
            <div className="report-item">
              <div className="report-label">Tỷ lệ lấp đầy</div>
              <div className="report-value">{report.occupancyRate}%</div>
            </div>
            <div className="report-item">
              <div className="report-label">Doanh thu</div>
              <div className="report-value">{money(report.revenue)}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
