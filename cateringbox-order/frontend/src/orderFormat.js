const numberFormat = new Intl.NumberFormat("vi-VN");

export function money(value) {
  return numberFormat.format(value) + " ₫";
}

export function formatDate(isoDate) {
  return isoDate ? isoDate.split("-").reverse().join("/") : "—";
}

export function orderNumber(id) {
  return "#" + String(id).padStart(4, "0");
}

export const statusLabels = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã huỷ",
};
