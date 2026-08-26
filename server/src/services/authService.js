const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userModel = require('../models/userModel');

const BCRYPT_COST = 12;

const signToken = (user) =>
  jwt.sign({ sub: user.id, id: user.id, email: user.email, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const authService = {
  async register({ name, email, password }) {
    const existing = await userModel.findRawByEmail(email);
    if (existing) {
      const err = new Error('Email already registered');
      err.status = 409;
      throw err;
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const user = await userModel.create({ name, email, passwordHash });
    return { token: signToken(user), user };
  },

  async login({ email, password }) {
    const raw = await userModel.findRawByEmail(email);
    if (!raw) {
      const err = new Error('Invalid email or password');
      err.status = 401;
      throw err;
    }
    const valid = await bcrypt.compare(password, raw.password_hash);
    if (!valid) {
      const err = new Error('Invalid email or password');
      err.status = 401;
      throw err;
    }
    await userModel.updateLastLogin(raw.id);
    const user = await userModel.findById(raw.id);
    return { token: signToken(user), user };
  },

  async me(userId) {
    const user = await userModel.findById(userId);
    if (!user) {
      const err = new Error('User not found');
      err.status = 404;
      throw err;
    }
    return user;
  },
};

module.exports = authService;
