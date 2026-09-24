const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    credits: {
      type: Number,
      default: 999999,
      min: 0,
    },
    // When true, deductCredits never fails and balance stays effectively unlimited
    unlimitedCredits: {
      type: Boolean,
      default: true,
    },
    // Daily free credits system (ignored when unlimitedCredits is true)
    dailyCreditsUsed: {
      type: Number,
      default: 0,
    },
    lastDailyReset: {
      type: Date,
      default: Date.now,
    },
    // Free daily allowance (resets every 24h)
    dailyFreeLimit: {
      type: Number,
      default: 999999,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

/**
 * Check & reset daily free credits if 24h passed.
 * Returns { availableFree, totalCredits, dailyUsed, dailyLimit }
 */
userSchema.methods.refreshDailyCredits = async function () {
  const now = new Date();
  const last = this.lastDailyReset || new Date(0);
  const hoursPassed = (now - last) / (1000 * 60 * 60);

  if (hoursPassed >= 24) {
    this.dailyCreditsUsed = 0;
    this.lastDailyReset = now;
    // Optional: give a small top-up every day
    // this.credits = Math.max(this.credits, 10);
    await this.save();
  }

  return {
    availableFree: Math.max(0, this.dailyFreeLimit - this.dailyCreditsUsed),
    totalCredits: this.credits,
    dailyUsed: this.dailyCreditsUsed,
    dailyLimit: this.dailyFreeLimit,
  };
};

/**
 * Deduct credits. Prefer free daily allowance first, then paid credits.
 * When unlimitedCredits is true, never blocks and does not reduce balance.
 */
userSchema.methods.deductCredits = async function (cost = 1) {
  if (this.unlimitedCredits !== false) {
    // Unlimited: no deduction, always succeed
    return {
      credits: this.credits,
      dailyUsed: 0,
      dailyLimit: this.dailyFreeLimit,
      unlimited: true,
    };
  }

  await this.refreshDailyCredits();

  const freeLeft = Math.max(0, this.dailyFreeLimit - this.dailyCreditsUsed);

  if (freeLeft >= cost) {
    this.dailyCreditsUsed += cost;
  } else {
    const fromFree = freeLeft;
    const fromPaid = cost - fromFree;
    if (this.credits < fromPaid) {
      const err = new Error('Insufficient credits');
      err.code = 'INSUFFICIENT_CREDITS';
      err.credits = this.credits;
      err.freeLeft = freeLeft;
      throw err;
    }
    this.dailyCreditsUsed += fromFree;
    this.credits -= fromPaid;
  }

  await this.save();
  return {
    credits: this.credits,
    dailyUsed: this.dailyCreditsUsed,
    dailyLimit: this.dailyFreeLimit,
    unlimited: false,
  };
};

module.exports = mongoose.model('User', userSchema);
