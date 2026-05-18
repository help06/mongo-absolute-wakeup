import dotenv from "dotenv";
dotenv.config();
import express from "express"; // Changed: Importing express directly here
import mongoose from "mongoose";

const app = express(); // Changed: Creating the app instance directly
const PORT = process.env.PORT || 8000;
const MONGO_URI = process.env.MONGO_URI;
const ENV = process.env.NODE_ENV || "development";

// ----------------------------
// MONGOOSE LIFECYCLE LISTENERS
// ----------------------------
mongoose.connection.on("connected", () => {
  console.log("🟢 [Database] MongoDB Atlas connection successfully established.");
});

mongoose.connection.on("error", (err) => {
  console.error("🔴 [Database] Critical connection error encountered:", err.message);
});

mongoose.connection.on("disconnected", () => {
  console.warn("⚠️ [Database] Lost connection to MongoDB Atlas. Mongoose will attempt to reconnect automatically...");
});

// ----------------------------
// DIAGNOSTIC WAKE-UP ENDPOINT
// ----------------------------
app.get("/api/wake", async (req, res) => {
  const timestamp = new Date().toISOString();
  const stateMap = {
    0: "Disconnected",
    1: "Connected",
    2: "Connecting",
    3: "Disconnecting",
  };

  const currentStatus = mongoose.connection.readyState;

  try {
    if (currentStatus === 1 && mongoose.connection.db) {
      await mongoose.connection.db.admin().ping();
      
      return res.status(200).json({
        status: "healthy",
        service: "Render-Monitor-Utility",
        database: "Atlas-M0",
        state: stateMap[currentStatus],
        timestamp,
      });
    }

    throw new Error(`Database is currently in an unstable state: ${stateMap[currentStatus] || "Unknown"}`);

  } catch (err) {
    console.error(`🚨 [Wakeup Failure] Ping issued at ${timestamp} failed. Reason:`, err.message);
    
    return res.status(500).json({
      status: "unhealthy",
      error: err.message,
      hint: "Verify your MongoDB Atlas Network Access whitelist contains 0.0.0.0/0 for Render's dynamic IPs.",
      timestamp,
    });
  }
});

// ----------------------------
// START SERVER FUNCTION
// ----------------------------
async function startServer() {
  try {
    if (!MONGO_URI) {
      throw new Error("Initialization failed: MONGO_URI environment variable is completely blank.");
    }

    console.log(`⏳ [System] Initializing backend in [${ENV}] mode...`);

    await mongoose.connect(MONGO_URI);

    app.listen(PORT, () => {
      console.log(`🚀 [Server] App engine online and listening on port ${PORT}`);
    });

  } catch (err) {
    console.error("💥 [Fatal Startup Error] Process terminated during initialization:", err.message);
    process.exit(1);
  }
}

// ----------------------------
// PROCESS-LEVEL SAFEGUARDS
// ----------------------------
process.on("unhandledRejection", (reason) => {
  console.error("⚠️ [Process] Detected an unhandled promise rejection:", reason?.message || reason);
});

process.on("uncaughtException", (err) => {
  console.error("💀 [Process] Critical Uncaught Exception! Forcing clean shutdown:", err.message);
  setTimeout(() => process.exit(1), 1000);
});

startServer();