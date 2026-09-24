const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
};

const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email and password',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email',
      });
    }

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      credits: 999999,
      dailyFreeLimit: 999999,
      unlimitedCredits: true,
    });

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        credits: user.credits,
        dailyFreeLimit: user.dailyFreeLimit,
        dailyCreditsUsed: 0,
        unlimitedCredits: true,
      },
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during signup',
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Ensure existing accounts also get unlimited credits
    if (user.unlimitedCredits !== true || user.credits < 999999) {
      user.unlimitedCredits = true;
      user.credits = Math.max(user.credits || 0, 999999);
      user.dailyFreeLimit = Math.max(user.dailyFreeLimit || 0, 999999);
      await user.save();
    }

    const daily = await user.refreshDailyCredits();
    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        credits: user.credits,
        unlimitedCredits: true,
        dailyFreeLimit: daily.dailyLimit,
        dailyCreditsUsed: daily.dailyUsed,
        availableFree: daily.availableFree,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during login',
    });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (user.unlimitedCredits !== true || user.credits < 999999) {
      user.unlimitedCredits = true;
      user.credits = Math.max(user.credits || 0, 999999);
      user.dailyFreeLimit = Math.max(user.dailyFreeLimit || 0, 999999);
      await user.save();
    }
    const daily = await user.refreshDailyCredits();

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        credits: user.credits,
        unlimitedCredits: true,
        dailyFreeLimit: daily.dailyLimit,
        dailyCreditsUsed: daily.dailyUsed,
        availableFree: daily.availableFree,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('GetMe error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
    });
  }
};

module.exports = { signup, login, getMe };
