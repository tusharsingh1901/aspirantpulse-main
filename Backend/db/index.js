import mongoose from "mongoose";
import { DB_NAME } from "../constants.js";

const getMongoUri = () => {
    const baseUrl = (process.env.MONGODB_URL || process.env.MONGODB_URI || "").trim();

    if (!baseUrl) {
        throw new Error(
            "MONGODB_URL is not set. Create Backend/.env from .env.example and set your MongoDB connection string."
        );
    }

    if (!baseUrl.startsWith("mongodb://") && !baseUrl.startsWith("mongodb+srv://")) {
        throw new Error(
            `Invalid MongoDB URL — must start with "mongodb://" or "mongodb+srv://". Current value: "${baseUrl}"`
        );
    }

    if (/mongodb(\+srv)?:\/\/[^/]+\/[^/?]+/.test(baseUrl)) {
        return baseUrl;
    }

    const queryIndex = baseUrl.indexOf("?");
    if (queryIndex !== -1) {
        const host = baseUrl.slice(0, queryIndex).replace(/\/$/, "");
        const query = baseUrl.slice(queryIndex);
        return `${host}/${DB_NAME}${query}`;
    }

    return `${baseUrl.replace(/\/$/, "")}/${DB_NAME}`;
};

const connectDB = async () => {
    try {
        const uri = getMongoUri();
        const user = process.env.MONGODB_USER;
        const pass = process.env.MONGODB_PASSWORD;
        const options = {};
        if (user) options.user = user;
        if (pass) options.pass = pass;

        await mongoose.connect(uri, options);
        const safeUri = uri.replace(/\/\/([^:]+:[^@]+@)/, "//***:***@");
        console.log(`MongoDB connected: ${safeUri}`);
    } catch (error) {
        console.error("Error connecting to MongoDB\n\n", error.message || error);
        process.exit(1);
    }
};

export default connectDB;
export { getMongoUri };
