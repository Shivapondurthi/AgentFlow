const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userModel = require('../models/userModel');
const { conflict, unauthorized, notFound } = require('../utils/httpError');

const BCRYPT_COST = 12;

const signToken = (user) =>
  jwt.sign({ sub: user.id, id: user.id, email: user.email, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const authService = {
  async register({ name, email, password }) {
    const existing = await userModel.findRawByEmail(email);
    if (existing) {
      throw conflict('Email already registered');
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const user = await userModel.create({ name, email, passwordHash });
    return { token: signToken(user), user };
  },

  async login({ email, password }) {
    const raw = await userModel.findRawByEmail(email);
    if (!raw) {
      // Same error for unknown email and wrong password — do not reveal
      // which accounts exist.
      throw unauthorized('Invalid email or password');
    }
    const valid = await bcrypt.compare(password, raw.password_hash);
    if (!valid) {
      throw unauthorized('Invalid email or password');
    }
    await userModel.updateLastLogin(raw.id);
    const user = await userModel.findById(raw.id);
    return { token: signToken(user), user };
  },

  async me(userId) {
    const user = await userModel.findById(userId);
    if (!user) {
      throw notFound('User not found');
    }
    return user;
  },
};

module.exports = authService;
