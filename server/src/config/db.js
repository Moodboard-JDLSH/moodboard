import dns from "node:dns";
import mongoose from "mongoose";

const STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

const LOOPBACK_DNS = new Set(["127.0.0.1", "::1"]);

function ensureSrvDns(uri) {
  if (!uri.startsWith("mongodb+srv://")) {
    return;
  }
  const current = dns.getServers();
  if (current.length === 0 || current.every((server) => LOOPBACK_DNS.has(server))) {
    dns.setServers(["1.1.1.1", "8.8.8.8"]);
  }
}

export async function connectDb(uri) {
  ensureSrvDns(uri);
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  return mongoose.connection;
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDbState() {
  return STATES[mongoose.connection.readyState] || "unknown";
}
