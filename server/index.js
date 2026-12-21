import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import { errorHandler, routeNotFound } from "./middleware/errorMiddleware.js";
import routes from "./routes/index.js";
import dbConnection from "./utils/connectDB.js";

dotenv.config();

dbConnection();

const port = process.env.PORT || 5000;

const app = express();

// Behind nginx or another proxy: trust it for the real client IP / https.
app.set("trust proxy", 1);

// Only needed when the client is hosted on another origin (CLIENT_URL,
// comma-separated). The built-in client is same-origin and needs no CORS.
const origins = ["http://localhost:3000", "http://localhost:3001"];
if (process.env.CLIENT_URL) origins.push(...process.env.CLIENT_URL.split(",").map((s) => s.trim()));

app.use(
  cors({
    origin: origins,
    methods: ["GET", "POST", "DELETE", "PUT"],
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(cookieParser());

//app.use(morgan("dev"));
app.use("/api", routes);

// Serve the built client (client/dist) when it exists, with a fallback to
// index.html so page reloads on /tasks, /projects/... work.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../client/dist");
if (fs.existsSync(path.join(clientDist, "index.html"))) {
  app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
  app.get(/^\/(?!api(\/|$)).*/, (req, res) => res.sendFile(path.join(clientDist, "index.html")));
  console.log("Serving client from", clientDist);
}

app.use(routeNotFound);
app.use(errorHandler);

app.listen(port, () => console.log(`Server listening on ${port}`));
