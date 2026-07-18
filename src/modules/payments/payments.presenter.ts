import { formatMoney } from 'src/common/utils/money.util';
import { Order } from 'src/modules/orders/entities/order.entity';
import { Payment } from './entities/payment.entity';

export function toPaymentDetail(payment: Payment, order: Order, currency: string) {
  return {
    id: payment.id,
    transactionId: payment.transactionId,
    status: payment.status,
    amount: formatMoney(payment.amount),
    currency,
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
    },
    createdAt: payment.createdAt,
  };
}
