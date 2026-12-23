import { randomUUID } from "node:crypto";
import { Router } from "express";
import { hash, verify, argon2id } from "argon2";
import { MongoServerError } from "mongodb";
import { z } from "zod";
import { HttpError, throttle } from "../core/http";
import type { Database } from "../core/database";
import { signIn, logout } from "./sessions";

const credentials = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address.")),
  password: z.string().min(12, "Use at least 12 characters for your password.").max(128),
});
const registration = credentials.extend({ name: z.string().trim().min(1, "Enter your name.").max(70) });
const options = { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export function authRoutes(db: Database) {
  const router = Router();
  const attempts = throttle(18, 15 * 60 * 1000);
  const dummy = hash(randomUUID(), options);

  router.post("/register", attempts, async (req, res) => {
    const { name, email, password } = registration.parse(req.body);
    const user = { id: randomUUID(), name, email };
    const passwordHash = await hash(password, options);
    try {
      await db.users.insertOne({ _id: user.id, name, email, passwordHash, createdAt: new Date() });
    } catch (err) {
      if (err instanceof MongoServerError && err.code === 11000)
        throw new HttpError(409, "An account already exists for that email. Sign in instead.");
      throw err;
    }
    await signIn(db, req, res, user);
    res.status(201).json({ user });
  });

  router.post("/login", attempts, async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const record = await db.users.findOne({ email });
    const valid = await verify(record?.passwordHash ?? (await dummy), password);
    if (!record || !valid) throw new HttpError(401, "The email or password is incorrect.");
    const user = { id: record._id, name: record.name, email: record.email };
    await signIn(db, req, res, user);
    res.json({ user });
  });

  router.post("/logout", async (req, res) => {
    await logout(db, req, res);
    res.status(204).end();
  });
  return router;
}
