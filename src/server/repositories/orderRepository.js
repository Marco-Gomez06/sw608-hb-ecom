const Order = require('../models/Order');

module.exports = {
  create: (data) => Order.create(data).then((doc) => doc.toObject()),
  findByNumber: (number) => Order.findOne({ number }).lean(),
  existsNumber: (number) => Order.exists({ number }),
};
