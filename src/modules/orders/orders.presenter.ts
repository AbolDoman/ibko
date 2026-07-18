import { formatMoney } from 'src/common/utils/money.util';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';

function mapItem(item: OrderItem) {
  return {
    id: item.id,
    variantId: item.variantId,
    productName: item.productName,
    sku: item.sku,
    quantity: item.quantity,
    unitPrice: formatMoney(item.unitPrice),
    lineTotal: formatMoney(item.lineTotal),
  };
}

export function toOrderDetail(order: Order, currency: string) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    paymentStatus: order.paymentStatus,
    totalAmount: formatMoney(order.totalAmount),
    currency,
    items: (order.items ?? []).map(mapItem),
    createdAt: order.createdAt,
  };
}
