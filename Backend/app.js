import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import apiRoutes from "./routes/index.js"; // Main routes file
import { secureApiMiddleware, setBrowserIdentification } from "./middlewares/securityMiddleware.js";

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

const allowedOrigins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:3002",
    "http://127.0.0.1:3002",
    "http://localhost:3003",
    "http://127.0.0.1:3003",
    "https://aspirantpulse.vercel.app",
    "https://sahaj.vercel.app",
    "https://getsahaj.onrender.com",
    ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
];

const isLocalDevOrigin = (origin) =>
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
    /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin);

const corsOptions = {
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin) || !isProduction || isLocalDevOrigin(origin)) {
            return callback(null, true);
        }
        return callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.json()); // Parse JSON requests

// Set browser identification for all routes - this happens first
app.use(setBrowserIdentification);

// Apply API security for API routes only
app.use("/api", secureApiMiddleware);

// Declare API routes
app.use("/api", apiRoutes); // Attach all API routes

// health check api
app.get("/", (req, res) => {
    res.send("API is runningg");
});

export { app };
