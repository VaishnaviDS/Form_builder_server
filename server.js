import express from "express";
import mongoose from "mongoose";
import { config } from "dotenv";
import cors from 'cors'
import formRoutes from "./routes/formRoutes.js";

config();

const app = express();
app.use(cors());
// Middleware
app.use(express.json());
app.use("/api/forms", formRoutes);

// MongoDB connection
mongoose.connect(process.env.MONGO_URI, {
    dbName: "Form_builder", // optional: change as needed
})
.then(() => console.log("✅ MongoDB Connected"))
.catch((err) => {
    console.error("❌ MongoDB Connection Error:", err);
    process.exit(1); // Exit if DB connection fails
});

// Sample route
app.get("/", (req, res) => {
    res.send("Server is running 🚀");
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
});

