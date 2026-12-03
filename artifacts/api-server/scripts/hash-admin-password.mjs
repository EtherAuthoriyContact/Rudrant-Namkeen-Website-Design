import { randomBytes, scryptSync } from "node:crypto";
import { emitKeypressEvents } from "node:readline";

const stdin = process.stdin;
const stdout = process.stdout;
if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
  throw new Error("Run this command in a terminal so the password can be hidden.");
}

emitKeypressEvents(stdin);
stdin.setRawMode(true);
stdin.resume();
process.stderr.write("Admin password (minimum 12 characters): ");

const password = await new Promise((resolve, reject) => {
  let value = "";
  const onKeypress = (character, key = {}) => {
    if (key.ctrl && key.name === "c") {
      cleanup();
      reject(new Error("Cancelled."));
      return;
    }
    if (key.name === "return" || key.name === "enter") {
      cleanup();
      process.stderr.write("\n");
      resolve(value);
      return;
    }
    if (key.name === "backspace") {
      value = value.slice(0, -1);
      return;
    }
    if (character && !key.ctrl && !key.meta) value += character;
  };
  const cleanup = () => {
    stdin.off("keypress", onKeypress);
    stdin.setRawMode(false);
    stdin.pause();
  };
  stdin.on("keypress", onKeypress);
});

if (typeof password !== "string" || password.length < 12) {
  throw new Error("Choose a password with at least 12 characters.");
}

const salt = randomBytes(16);
const derived = scryptSync(password, salt, 64, {
  N: 16_384,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
});
const hash = [
  "scrypt",
  "16384",
  "8",
  "1",
  salt.toString("base64url"),
  derived.toString("base64url"),
].join("$");
stdout.write(`ADMIN_PASSWORD_HASH=${hash}\n`);
