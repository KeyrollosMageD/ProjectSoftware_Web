/**
 * src/domain/User.js
 * ------------------
 * Represents the primary system actor: User (Student / Dev Team).
 * Handles password hashing (bcryptjs), user registration, lookup, and login verification.
 */

import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { db } from '../db/database.js';

export class User {
  constructor({ id, name, email, passwordHash, role = 'Student / Dev Team', createdAt }) {
    this.id = id;
    this.name = name;
    this.email = email.toLowerCase().trim();
    this.passwordHash = passwordHash;
    this.role = role;
    this.createdAt = createdAt || new Date().toISOString();
  }

  /**
   * Maps a raw SQLite database row into a User domain object.
   */
  static fromRow(row) {
    return new User({
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      role: row.role,
      createdAt: row.created_at,
    });
  }

  /**
   * Hashes the plaintext password and inserts a new User into SQLite.
   */
  static async create({ name, email, password }) {
    const normalizedEmail = email.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(password, 10);

    const user = new User({
      id: crypto.randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'Student / Dev Team',
      createdAt: new Date().toISOString(),
    });

    db.prepare(
      `INSERT INTO users (id, name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(user.id, user.name, user.email, user.passwordHash, user.role, user.createdAt);

    return user;
  }

  /**
   * Finds a user by email address (case-insensitive).
   */
  static findByEmail(email) {
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
    return row ? User.fromRow(row) : null;
  }

  /**
   * Finds a user by UUID primary key.
   */
  static findById(id) {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    return row ? User.fromRow(row) : null;
  }

  /**
   * Compares a candidate plaintext password against the stored bcrypt hash.
   */
  async verifyPassword(plainPassword) {
    return bcrypt.compare(plainPassword, this.passwordHash);
  }

  /**
   * Returns safe user data without exposing passwordHash.
   */
  toPublicJSON() {
    return {
      id: this.id,
      name: this.name,
      email: this.email,
      role: this.role,
      createdAt: this.createdAt,
    };
  }
}
