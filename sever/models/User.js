const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email은 필수입니다'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    name: {
      type: String,
      required: [true, '성명은 필수입니다'],
      trim: true,
    },
    password: {
      type: String,
      minlength: [6, 'password는 6자 이상이어야 합니다'],
      select: false,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    provider: {
      type: String,
      enum: ['local', 'naver', 'kakao'],
      default: 'local',
    },
    providerId: {
      type: String,
      trim: true,
    },
    user_type: {
      type: String,
      enum: {
        values: ['customer', 'admin'],
        message: 'user_type은 customer 또는 admin만 가능합니다',
      },
      default: 'customer',
    },
  },
  {
    timestamps: true,
  }
);

// sparse 옵션은 필드가 "존재하지 않는" 문서만 제외하는데, provider는 default('local')로 항상
// 값이 채워져 있어 로컬 가입자도 인덱싱 대상이 되어 두 번째 로컬 가입부터 중복키 에러가 발생했다.
// providerId가 실제 문자열(소셜 로그인)인 문서만 유니크 체크 대상으로 삼도록 partial index로 변경.
userSchema.index(
  { provider: 1, providerId: 1 },
  { unique: true, partialFilterExpression: { providerId: { $type: 'string' } } }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) {
    return false;
  }

  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toJSON = function () {
  const user = this.toObject();
  delete user.password;

  if (!user.user_type && user.role) {
    user.user_type = user.role;
  }

  if (!user.user_type) {
    user.user_type = 'customer';
  }

  delete user.role;

  return user;
};

module.exports = mongoose.model('User', userSchema);
