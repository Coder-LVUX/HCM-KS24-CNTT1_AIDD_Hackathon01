import { useEffect, useRef, useState } from "react";
import { History, X } from "lucide-react";
import { fetchOrderDetail } from "./api/ordersApi";
import { formatDate, money, orderNumber, statusLabels } from "./orderFormat";

const titles = {
  create: "Tạo đơn mới",
  deliver: "Giao đơn",
  quantity: "Tăng suất",
  details: "Chi tiết đơn",
};

const submitLabels = {
  create: "Tạo đơn",
  deliver: "Xác nhận giao",
  quantity: "Lưu tăng suất",
};

function OrderDetails({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    fetchOrderDetail(id)
      .then((value) => { if (current) setData(value); })
      .catch((err) => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [id]);

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Đang tải chi tiết…</p>;
  const { order, history } = data;
  const delivered = order.status === "DELIVERED";

  return (
    <>
      <div className="detail-heading">
        <div>
          <h3>{order.companyName}</h3>
          <p>{order.menuItem?.name} · {order.quantity} suất</p>
        </div>
        <span className={"status " + order.status}>{statusLabels[order.status]}</span>
      </div>
      <dl className="breakdown">
        <div><dt>Ngày giao</dt><dd>{formatDate(order.deliveryDate)}</dd></div>
        {delivered && (
          <div><dt>Giao thực tế</dt><dd>{formatDate(order.deliveredDate)} · {order.lateMinutes ? "Trễ " + order.lateMinutes + " phút" : "Đúng giờ"}</dd></div>
        )}
        <div><dt>Đơn giá</dt><dd>{money(order.unitPrice)}</dd></div>
        <div><dt>Tiền suất ban đầu</dt><dd>{money(order.baseAmount)}</dd></div>
        <div><dt>Tiền tăng suất</dt><dd>{money(order.addedAmount)}</dd></div>
        <div><dt>Tạm tính</dt><dd>{money(order.baseAmount + order.addedAmount)}</dd></div>
        {delivered && (
          <>
            <div><dt>Phí dịch vụ</dt><dd>{money(order.serviceFee)}</dd></div>
            <div><dt>VAT</dt><dd>{money(order.vatAmount)}</dd></div>
            <div className="total"><dt>Tổng tiền</dt><dd>{money(order.totalAmount)}</dd></div>
          </>
        )}
      </dl>
      <h3 className="history-heading"><History />Lịch sử tăng suất ({order.modifyCount}/2)</h3>
      {history.length === 0 && <p>Chưa có bản ghi chi tiết.</p>}
      {history.map((log) => (
        <div className="history-entry" key={log.id}>
          <div>
            {log.oldQuantity} → {log.newQuantity} suất (+{log.addedBoxes})
            <small>{formatDate(log.changedDate)}</small>
          </div>
          <strong>{money(log.fee)}</strong>
        </div>
      ))}
    </>
  );
}

function CreateFields({ menuItems, today }) {
  const [menuId, setMenuId] = useState("");
  const item = menuItems.find((option) => String(option.id) === menuId) || menuItems[0];

  return (
    <>
      <label>Tên công ty
        <input name="companyName" placeholder="Nhập tên công ty" required maxLength={100} pattern=".*\S.*" />
      </label>
      <label>Món ăn
        <select name="menuItemId" required value={item?.id ?? ""} onChange={(e) => setMenuId(e.target.value)}>
          {menuItems.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </select>
        {item && <small>{money(item.unitPrice)}/suất · Tối đa {item.dailyLimit} suất/ngày</small>}
      </label>
      <div className="field-row">
        <label>Ngày giao
          <input name="deliveryDate" type="date" min={today} required />
          <small>Sau ngày {formatDate(today)}</small>
        </label>
        <label>Số suất
          <input name="quantity" type="number" min="5" defaultValue="10" required />
          <small>Tối thiểu 5 suất</small>
        </label>
      </div>
    </>
  );
}

export default function OrderDialog({ type, order, today, menuItems, busy, error, onClose, onSave }) {
  const ref = useRef(null);
  const increasing = type === "quantity";
  const title = titles[type] + (order ? " " + orderNumber(order.id) : "");

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (type === "create") {
      onSave(type, null, {
        companyName: fields.get("companyName").trim(),
        menuItemId: Number(fields.get("menuItemId")),
        deliveryDate: fields.get("deliveryDate"),
        quantity: Number(fields.get("quantity")),
      });
    } else {
      onSave(type, order, Number(fields.get(increasing ? "newQuantity" : "lateMinutes")));
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="dialog-title"
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" aria-label="Đóng" disabled={busy} onClick={onClose}><X /></button>
        </div>
        {type === "details" ? <OrderDetails id={order.id} /> : (
          <form onSubmit={handleSubmit}>
            {type === "create" ? <CreateFields menuItems={menuItems} today={today} /> : (
              <>
                <div className="order-summary">
                  <h3>{order.companyName}</h3>
                  <p>{order.menuItem?.name} · {order.quantity} suất</p>
                  <p>Ngày giao {formatDate(order.deliveryDate)}</p>
                  <p>{increasing ? `Đã tăng ${order.modifyCount}/2 lần` : "Tạm tính " + money(order.baseAmount + order.addedAmount)}</p>
                </div>
                {increasing ? (
                  <label>Số suất mới
                    <input name="newQuantity" type="number" min={order.quantity + 1} max={order.quantity + 30}
                      defaultValue={order.quantity + 1} required />
                    <small>Mỗi lần thêm tối đa 30 suất. Từ suất thêm thứ 11, áp dụng 90% đơn giá.</small>
                  </label>
                ) : (
                  <label>Số phút giao trễ
                    <input name="lateMinutes" type="number" min="0" defaultValue="0" />
                    <small>Giao trễ từ 30 phút được miễn phí dịch vụ.</small>
                  </label>
                )}
              </>
            )}
            {error && <p role="alert" className="form-error">{error}</p>}
            <div className="dialog-actions">
              <button type="button" className="secondary" disabled={busy} onClick={onClose}>Huỷ</button>
              <button type="submit" className="primary" disabled={busy}>
                {busy ? "Đang lưu…" : submitLabels[type]}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
