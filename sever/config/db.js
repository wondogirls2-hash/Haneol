const mongoose = require('mongoose');

const LOCAL_MONGODB_URI = 'mongodb://localhost:27017/myapp';

function getMongoUri() {
  const atlasUri = process.env.MONGODB_ATLAS_URL || '';

  const trimmedAtlasUri = atlasUri.trim();
  if (trimmedAtlasUri) {
    return trimmedAtlasUri;
  }

  return LOCAL_MONGODB_URI;
}

const connectDB = async () => {
  const uri = getMongoUri();

  try {
    const conn = await mongoose.connect(uri);
    const { host, port, name } = conn.connection;

    console.log('MongoDB 연결 성공');
    if (uri.startsWith('mongodb+srv://')) {
      console.log(`MongoDB 주소: ${host}/${name} (Atlas)`);
    } else {
      console.log(`MongoDB 주소: mongodb://${host}:${port}/${name}`);
    }
    return conn;
  } catch (error) {
    console.log('MongoDB 연결 실패');
    throw error;
  }
};

module.exports = connectDB;
