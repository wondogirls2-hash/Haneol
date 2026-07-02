require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api', routes);

const start = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`서버 실행 중 - 포트: ${PORT}`);
      console.log(`http://localhost:${PORT}`);
      console.log(`상품 API: GET/POST http://localhost:${PORT}/api/products`);
      console.log(`전체 상품: GET http://localhost:${PORT}/api/products?all=true`);
      console.log(`관리자 상품: GET http://localhost:${PORT}/api/admin/products`);
    });
  } catch (error) {
    console.error(`서버 시작 실패: ${error.message}`);
    process.exit(1);
  }
};

start();
