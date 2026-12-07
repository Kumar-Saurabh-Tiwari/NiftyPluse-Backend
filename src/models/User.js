import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    investingExperience: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', null],
      default: null,
    },
    passwordHash: { type: String, required: true },
    emailVerified: { type: Boolean, default: true },
    emailVerificationCodeHash: { type: String, default: null },
    emailVerificationExpiresAt: { type: Date, default: null },
    emailVerificationAttempts: { type: Number, default: 0 },
    loginOtpHash: { type: String, default: null },
    loginOtpExpiresAt: { type: Date, default: null },
    loginOtpAttempts: { type: Number, default: 0 },
    emailPreferences: {
      priceAlerts: { type: Boolean, default: true },
      marketDigest: { type: Boolean, default: true },
      fundUpdates: { type: Boolean, default: true },
    },
    pushNotificationsEnabled: { type: Boolean, default: false },
    lastMarketDigestAt: { type: Date, default: null },
    refreshTokens: { type: [refreshTokenSchema], default: [] },
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    investingExperience: this.investingExperience || null,
    emailVerified: this.emailVerified !== false,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
